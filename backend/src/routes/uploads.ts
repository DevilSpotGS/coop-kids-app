// อัปโหลดไฟล์ภาพและเสียงของนิทาน (S1-05, S2-01, TC-22, TC-23)
// เก็บไฟล์ในโฟลเดอร์ UPLOAD_DIR (ใน Docker เป็น volume ไฟล์จึงยังอยู่หลังรีสตาร์ตคอนเทนเนอร์)
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { Router, type NextFunction, type Request, type Response } from "express";
import multer from "multer";
import { requireAdmin } from "../middleware/requireAuth.js";

export const MAX_UPLOAD_MB = 10;

// ชนิดไฟล์ที่รับ และนามสกุลที่ใช้ตั้งชื่อไฟล์
const ALLOWED: Record<string, string> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/webp": ".webp",
  "audio/mpeg": ".mp3",
  "audio/mp4": ".m4a",
  "audio/x-m4a": ".m4a",
  "audio/ogg": ".ogg",
  "audio/wav": ".wav",
  "audio/x-wav": ".wav",
};

const ALLOWED_TEXT = "ภาพ PNG, JPG, WEBP หรือเสียง MP3, M4A, OGG, WAV";

export function uploadDir() {
  return process.env.UPLOAD_DIR ?? "uploads";
}

class FileTypeError extends Error {}

export function uploadsRouter() {
  const dir = uploadDir();
  mkdirSync(dir, { recursive: true });

  const upload = multer({
    storage: multer.diskStorage({
      destination: dir,
      // ตั้งชื่อใหม่แบบสุ่ม ไม่ใช้ชื่อไฟล์เดิมจากผู้ใช้
      filename: (_req, file, cb) => cb(null, `${randomUUID()}${ALLOWED[file.mimetype]}`),
    }),
    limits: { fileSize: MAX_UPLOAD_MB * 1024 * 1024, files: 1 },
    fileFilter: (_req, file, cb) => {
      if (ALLOWED[file.mimetype]) cb(null, true);
      else cb(new FileTypeError());
    },
  });

  const router = Router();

  router.post("/", requireAdmin, (req: Request, res: Response, next: NextFunction) => {
    upload.single("file")(req, res, (err: unknown) => {
      if (err instanceof FileTypeError) {
        res.status(400).json({ error: `ชนิดไฟล์ไม่รองรับ รับเฉพาะ${ALLOWED_TEXT}` });
        return;
      }
      if (err instanceof multer.MulterError) {
        const msg = err.code === "LIMIT_FILE_SIZE" ? `ไฟล์ใหญ่เกิน ${MAX_UPLOAD_MB} MB` : "อัปโหลดไม่สำเร็จ";
        res.status(400).json({ error: msg });
        return;
      }
      if (err) return next(err);
      if (!req.file) {
        res.status(400).json({ error: "กรุณาเลือกไฟล์ (ส่งในช่องชื่อ file)" });
        return;
      }
      res.status(201).json({
        url: `/uploads/${req.file.filename}`,
        type: req.file.mimetype.startsWith("image/") ? "image" : "audio",
        size: req.file.size,
      });
    });
  });

  return router;
}
