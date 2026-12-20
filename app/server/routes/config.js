import { Router } from "express";
import { requireViewer, requireAdmin } from "../middleware/auth.js";
import {
  getPublicConfig,
  setSettingValue,
} from "../db/repository.js";

const router = Router();
const EDITABLE_KEYS = [
  "names",
  "projectBrand",
  "storyStart",
  "introKicker",
  "introLines",
  "music",
  "passwordHint",
  "passwordPlaceholder",
];

router.get("/", requireViewer, (_req, res) => {
  res.json(getPublicConfig());
});

router.put("/", requireAdmin, (req, res) => {
  const body = req.body || {};
  for (const key of EDITABLE_KEYS) {
    if (body[key] !== undefined) {
      setSettingValue(key, body[key]);
    }
  }
  res.json(getPublicConfig());
});

export default router;
