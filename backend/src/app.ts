// สร้างแอป Express แยกจากการเปิดพอร์ต (index.ts) เพื่อให้ test เรียกใช้ได้โดยไม่ต้องเปิดเซิร์ฟเวอร์จริง
import express from "express";
import cors from "cors";

export function createApp() {
  const app = express();

  app.use(cors({ origin: process.env.CORS_ORIGIN ?? "http://localhost:3100" }));
  app.use(express.json());

  // ใช้ตรวจว่า API ทำงานอยู่ (frontend และ Docker เรียกเส้นนี้ได้)
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", service: "coop-kids-app-backend" });
  });

  return app;
}
