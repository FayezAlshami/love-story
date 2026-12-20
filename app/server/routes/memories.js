import { Router } from "express";
import bcrypt from "bcryptjs";
import { db } from "../db/connection.js";
import { requireViewer, requireAdmin } from "../middleware/auth.js";
import {
  getAllMemories,
  getMemoryById,
  replaceMemoryBlocks,
  reorderMemories,
} from "../db/repository.js";
import { setSettingValue } from "../db/repository.js";

const router = Router();

router.get("/", requireViewer, (_req, res) => {
  res.json(getAllMemories());
});

router.get("/:id", requireViewer, (req, res) => {
  const memory = getMemoryById(Number(req.params.id));
  if (!memory) return res.status(404).json({ error: "Not found" });
  res.json(memory);
});

router.post("/", requireAdmin, (req, res) => {
  const { date, title, image = null, featured = false, content = [] } =
    req.body || {};

  const maxSort = db
    .prepare("SELECT COALESCE(MAX(sort_order), 0) AS m FROM memories")
    .get().m;
  const nextId =
    db.prepare("SELECT COALESCE(MAX(id), 0) AS m FROM memories").get().m + 1;

  db.prepare(`
    INSERT INTO memories (id, date, title, image, featured, sort_order)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(nextId, date, title, image, featured ? 1 : 0, maxSort + 1);

  replaceMemoryBlocks(nextId, content);
  res.status(201).json(getMemoryById(nextId));
});

router.put("/reorder", requireAdmin, (req, res) => {
  const { ids } = req.body || {};
  if (!Array.isArray(ids) || !ids.length) {
    return res.status(400).json({ error: "ids array required" });
  }
  reorderMemories(ids.map(Number));
  res.json(getAllMemories());
});

router.put("/:id", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = getMemoryById(id);
  if (!existing) return res.status(404).json({ error: "Not found" });

  const { date, title, image, featured, content } = req.body || {};

  db.prepare(`
    UPDATE memories
    SET date = ?, title = ?, image = ?, featured = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(
    date ?? existing.date,
    title ?? existing.title,
    image === undefined ? existing.image : image,
    featured === undefined ? (existing.featured ? 1 : 0) : featured ? 1 : 0,
    id,
  );

  if (Array.isArray(content)) {
    replaceMemoryBlocks(id, content);
  }

  res.json(getMemoryById(id));
});

router.delete("/:id", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const result = db.prepare("DELETE FROM memories WHERE id = ?").run(id);
  if (!result.changes) return res.status(404).json({ error: "Not found" });
  res.json({ ok: true });
});

router.put("/settings/viewer-password", requireAdmin, (req, res) => {
  const { password } = req.body || {};
  if (!password || String(password).trim().length < 1) {
    return res.status(400).json({ error: "Password required" });
  }
  setSettingValue("viewerPasswordHash", bcrypt.hashSync(String(password).trim(), 10));
  res.json({ ok: true });
});

export default router;
