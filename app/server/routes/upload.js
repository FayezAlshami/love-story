import { Router } from "express";
import multer from "multer";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { requireAdmin } from "../middleware/auth.js";
import { rootDir } from "../db/connection.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const memoriesDir = path.join(rootDir, "public", "memories");
fs.mkdirSync(memoriesDir, { recursive: true, mode: 0o775 });

function ensureWritableUploadDir() {
  try {
    fs.accessSync(memoriesDir, fs.constants.W_OK);
  } catch {
    console.error(`[upload] Directory not writable: ${memoriesDir}`);
  }
}

ensureWritableUploadDir();

function uploadErrorMessage(err) {
  if (err.code === "LIMIT_FILE_SIZE") {
    return "الصورة كبيرة جداً (حد أقصى 8MB)";
  }
  if (err.code === "EACCES" || err.code === "EPERM") {
    return "تعذّر حفظ الصورة على السيرفر. جرّب بعد دقيقة أو تواصل مع فايز.";
  }
  return err.message || "فشل رفع الصورة";
}

const ALLOWED_MIMES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/pjpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
  "image/heif",
]);
const ALLOWED_EXT = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif", ".heic", ".heif"]);

function isAllowedImage(file) {
  const ext = path.extname(file.originalname).toLowerCase();
  return ALLOWED_MIMES.has(file.mimetype) || ALLOWED_EXT.has(ext) || file.mimetype.startsWith("image/");
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, memoriesDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || ".webp";
    const safeBase = path
      .basename(file.originalname, ext)
      .replace(/[^\w\-]+/g, "-")
      .replace(/-+/g, "-")
      .slice(0, 48);
    cb(null, `${Date.now()}-${safeBase || "memory"}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    cb(null, isAllowedImage(file));
  },
});

const router = Router();

router.post("/", requireAdmin, (req, res, next) => {
  upload.single("image")(req, res, (err) => {
    if (err) {
      console.error("[upload]", err);
      return res.status(err.code === "EACCES" ? 500 : 400).json({
        error: uploadErrorMessage(err),
      });
    }

    if (!req.file) {
      return res.status(400).json({ error: "نوع الصورة غير مدعوم" });
    }

    res.json({ path: `/memories/${req.file.filename}` });
  });
});

export default router;
