import { Router } from "express";
import bcrypt from "bcryptjs";
import {
  createSession,
  deleteSession,
  setSessionCookie,
  clearSessionCookie,
  readSessionId,
} from "../middleware/session.js";
import { getAuthHashes } from "../db/repository.js";

const router = Router();

router.get("/me", (req, res) => {
  if (!req.session) {
    return res.json({ viewer: false, admin: false });
  }
  res.json({
    viewer: ["viewer", "admin"].includes(req.session.role),
    admin: req.session.role === "admin",
  });
});

router.post("/viewer", (req, res) => {
  const { password } = req.body || {};
  const { viewerPasswordHash } = getAuthHashes();

  if (!viewerPasswordHash) {
    return res.status(500).json({ error: "Viewer password not configured" });
  }

  const ok = bcrypt.compareSync(String(password ?? "").trim(), viewerPasswordHash);
  if (!ok) {
    return res.status(401).json({ error: "Invalid password" });
  }

  const session = createSession("viewer");
  setSessionCookie(res, session.id);
  res.json({ ok: true, role: "viewer" });
});

router.post("/admin", (req, res) => {
  const { password } = req.body || {};
  const { adminPasswordHash } = getAuthHashes();

  if (!adminPasswordHash) {
    return res.status(500).json({ error: "Admin password not configured" });
  }

  const ok = bcrypt.compareSync(String(password ?? "").trim(), adminPasswordHash);
  if (!ok) {
    return res.status(401).json({ error: "Invalid admin password" });
  }

  const session = createSession("admin");
  setSessionCookie(res, session.id);
  res.json({ ok: true, role: "admin" });
});

router.post("/logout", (req, res) => {
  deleteSession(readSessionId(req));
  clearSessionCookie(res);
  res.json({ ok: true });
});

export default router;
