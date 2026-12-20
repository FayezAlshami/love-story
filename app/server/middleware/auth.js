import {
  readSessionId,
  getSession,
} from "./session.js";

export function attachSession(req, _res, next) {
  const sessionId = readSessionId(req);
  req.session = getSession(sessionId);
  req.sessionId = sessionId;
  next();
}

export function requireViewer(req, res, next) {
  if (!req.session || !["viewer", "admin"].includes(req.session.role)) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  next();
}

export function requireAdmin(req, res, next) {
  if (!req.session || req.session.role !== "admin") {
    return res.status(403).json({ error: "Admin only" });
  }
  next();
}
