import { Router } from "express";
import { Server } from "@tus/server";
import { FileStore } from "@tus/file-store";
import fs from "node:fs";
import path from "node:path";
import { rootDir } from "../db/connection.js";
import { getSession, readSessionId } from "../middleware/session.js";

const tusStagingDir = path.join(rootDir, "data", "tus-uploads");
const audioDir = path.join(rootDir, "public", "memory-audio");
const videoDir = path.join(rootDir, "public", "memory-video");

for (const dir of [tusStagingDir, audioDir, videoDir]) {
  fs.mkdirSync(dir, { recursive: true, mode: 0o775 });
}

const AUDIO_EXT = new Set([".m4a", ".mp3", ".wav", ".ogg", ".aac", ".webm"]);
const VIDEO_EXT = new Set([".mp4", ".webm", ".mov", ".m4v"]);

function safeBaseName(name) {
  return path
    .basename(name, path.extname(name))
    .replace(/[^\w\-]+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 48);
}

function detectKind(filename, metadataKind) {
  const ext = path.extname(filename || "").toLowerCase();
  if (metadataKind === "audio" || metadataKind === "video") return metadataKind;
  if (AUDIO_EXT.has(ext)) return "audio";
  if (VIDEO_EXT.has(ext)) return "video";
  return metadataKind === "video" ? "video" : "audio";
}

function requireAdminSession(req) {
  const session = getSession(readSessionId(req));
  if (!session || session.role !== "admin") {
    const error = new Error("Admin only");
    error.status = 403;
    throw error;
  }
}

const tusServer = new Server({
  path: "/api/upload/tus",
  respectForwardedHeaders: true,
  datastore: new FileStore({ directory: tusStagingDir }),
  onIncomingRequest: async (req) => {
    requireAdminSession(req);
  },
  onUploadFinish: async (req, res, upload) => {
    const filename = upload.metadata?.filename || upload.metadata?.name || "media";
    const kind = detectKind(filename, upload.metadata?.kind);
    const ext = path.extname(filename).toLowerCase() || (kind === "video" ? ".mp4" : ".m4a");
    const destDir = kind === "video" ? videoDir : audioDir;
    const finalName = `${Date.now()}-${safeBaseName(filename) || "memory"}${ext}`;
    const sourcePath = path.join(tusStagingDir, upload.id);
    const destPath = path.join(destDir, finalName);

    if (!fs.existsSync(sourcePath)) {
      throw new Error("Uploaded file not found on server");
    }

    fs.renameSync(sourcePath, destPath);

    const infoPath = `${sourcePath}.info`;
    const jsonPath = `${sourcePath}.json`;
    if (fs.existsSync(infoPath)) fs.unlinkSync(infoPath);
    if (fs.existsSync(jsonPath)) fs.unlinkSync(jsonPath);

    const publicPath =
      kind === "video" ? `/memory-video/${finalName}` : `/memory-audio/${finalName}`;

    res.setHeader("X-Media-Path", publicPath);
    res.setHeader("X-Media-Kind", kind);
    res.setHeader(
      "Access-Control-Expose-Headers",
      "X-Media-Path, X-Media-Kind, Upload-Offset, Upload-Length, Tus-Resumable, Location",
    );
  },
});

const router = Router();

function handleTus(req, res) {
  tusServer.handle(req, res).catch((error) => {
    const status = error.status || 500;
    if (!res.headersSent) {
      res.status(status).json({ error: error.message || "Upload failed" });
    }
  });
}

router.all("/", handleTus);
router.all("/*path", handleTus);

export default router;
