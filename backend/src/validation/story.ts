// ตรวจข้อมูลนิทาน ตอน และฉาก (S1-05, S1-06)
import { z } from "zod";

// ไฟล์ต้องเป็นไฟล์ที่อัปโหลดเข้าระบบ (/uploads/...), ไฟล์ตัวอย่างของหน้าเว็บ (/media/... ที่ seed ใช้) หรือ URL แบบ http(s)
export const fileUrl = z
  .string()
  .trim()
  .max(255, "ที่อยู่ไฟล์ยาวเกิน 255 ตัวอักษร")
  .refine((v) => /^\/(uploads|media)\/[^.][^\s]*$/.test(v) || /^https?:\/\/\S+$/.test(v), "ที่อยู่ไฟล์ไม่ถูกต้อง");

export const storySchema = z.object({
  title: z.string().trim().min(1, "กรุณากรอกชื่อนิทาน").max(100, "ชื่อนิทานยาวเกิน 100 ตัวอักษร"),
  coverUrl: fileUrl,
  ageRangeId: z.number().int().positive(),
  status: z.enum(["draft", "published"]).default("draft"),
});

export const partSchema = z.object({
  title: z.string().trim().min(1, "กรุณากรอกชื่อตอน").max(100, "ชื่อตอนยาวเกิน 100 ตัวอักษร"),
  missionId: z.number().int().positive("กรุณาเลือกภารกิจท้ายตอน"),
});

export const sceneSchema = z.object({
  imageUrl: fileUrl,
  audioUrl: fileUrl,
  narration: z.string().trim().max(300, "คำบรรยายยาวเกิน 300 ตัวอักษร").optional().nullable(),
});

export type StoryInput = z.infer<typeof storySchema>;
export type PartInput = z.infer<typeof partSchema>;
export type SceneInput = z.infer<typeof sceneSchema>;
