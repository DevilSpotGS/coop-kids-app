// ตรวจข้อมูลโปรไฟล์เด็กที่ส่งเข้า API ด้วย Zod (S1-04, S1-06)
import { z } from "zod";
import { AVATARS } from "../lib/avatars.js";

export const childProfileSchema = z.object({
  nickname: z.string().trim().min(1, "กรุณากรอกชื่อเล่น").max(50, "ชื่อเล่นยาวเกิน 50 ตัวอักษร"),
  avatar: z.enum(AVATARS, { message: "กรุณาเลือกตัวละครจากชุดที่ระบบเตรียมไว้" }),
  ageRangeId: z.number().int().positive(),
  sessionLimitMin: z.number().int().min(10, "ตั้งได้อย่างน้อย 10 นาที").max(60, "ตั้งได้ไม่เกิน 60 นาที"),
});

export type ChildProfileInput = z.infer<typeof childProfileSchema>;
