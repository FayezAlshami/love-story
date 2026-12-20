import { Router } from "express";
import {
  formatLoginNotification,
  sendTelegramMessage,
} from "../telegramNotify.js";

const router = Router();

router.post("/", async (req, res) => {
  try {
    const ip =
      req.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
      req.headers["x-real-ip"] ||
      req.socket?.remoteAddress;

    const text = formatLoginNotification(req.body?.visitor || {}, {
      ip,
      userAgent: req.headers["user-agent"],
    });

    await sendTelegramMessage({
      token: process.env.TELEGRAM_BOT_TOKEN,
      chatId: process.env.TELEGRAM_CHAT_ID,
      text,
    });

    res.json({ ok: true });
  } catch (error) {
    console.error("[telegram-notify]", error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

export default router;
