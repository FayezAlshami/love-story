import "dotenv/config";
import express from "express";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { migrate } from "./db/migrate.js";
import { seedFromJsFiles } from "./seed/import-from-js.js";
import { attachSession } from "./middleware/auth.js";
import authRoutes from "./routes/auth.js";
import configRoutes from "./routes/config.js";
import memoriesRoutes from "./routes/memories.js";
import uploadRoutes from "./routes/upload.js";
import tusRoutes from "./routes/tus.js";
import notifyRoutes from "./routes/notify.js";
import publicRoutes from "./routes/public.js";
import { rootDir } from "./db/connection.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3001);
const isProd = process.env.NODE_ENV === "production";

migrate();

if (process.env.AUTO_SEED !== "false") {
  try {
    await seedFromJsFiles();
  } catch (error) {
    if (!error.message.includes("ADMIN_PASSWORD")) {
      console.warn("[seed]", error.message);
    } else if (!fs.existsSync(path.join(rootDir, "data", "love-story.db"))) {
      console.warn("[seed] Waiting for ADMIN_PASSWORD to seed database.");
    }
  }
}

const app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "2mb" }));
app.use(attachSession);

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.use("/api/public", publicRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/config", configRoutes);
app.use("/api/memories", memoriesRoutes);
app.use("/api/upload/tus", tusRoutes);
app.use("/api/upload", uploadRoutes);
app.use("/api/notify", notifyRoutes);

app.use("/memories", express.static(path.join(rootDir, "public", "memories")));
app.use("/memory-audio", express.static(path.join(rootDir, "public", "memory-audio")));
app.use("/memory-video", express.static(path.join(rootDir, "public", "memory-video")));
app.use("/audio", express.static(path.join(rootDir, "public", "audio")));
app.use(express.static(path.join(rootDir, "public")));

if (isProd) {
  const distDir = path.join(rootDir, "dist");
  app.use(express.static(distDir));
  app.use((req, res, next) => {
    if (req.path.startsWith("/api")) return next();
    res.sendFile(path.join(distDir, "index.html"), (err) => {
      if (err) next(err);
    });
  });
}

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: err.message || "Server error" });
});

app.listen(PORT, () => {
  console.log(`Love Story server on http://localhost:${PORT}`);
});
