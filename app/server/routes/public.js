import { Router } from "express";
import { getPublicConfig } from "../db/repository.js";

const router = Router();

router.get("/settings", (_req, res) => {
  const config = getPublicConfig();
  res.json({
    passwordHint: config.passwordHint ?? "",
    passwordPlaceholder: config.passwordPlaceholder ?? "كلمة السر",
  });
});

export default router;
