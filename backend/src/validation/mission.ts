// ตรวจข้อมูลภารกิจและหมวดภารกิจ (S4-01)
import { z } from "zod";
import { fileUrl } from "./story.js";

export const missionSchema = z.object({
  title: z.string().trim().min(1, "กรุณากรอกชื่อภารกิจ").max(100, "ชื่อภารกิจยาวเกิน 100 ตัวอักษร"),
  categoryId: z.number().int().positive("กรุณาเลือกหมวดภารกิจ"),
  voiceUrl: fileUrl,
  iconUrl: fileUrl,
  estMinutes: z.number().int().min(1, "เวลาโดยประมาณอย่างน้อย 1 นาที").max(30, "เวลาโดยประมาณไม่เกิน 30 นาที"),
});

export const categorySchema = z.object({
  name: z.string().trim().min(1, "กรุณากรอกชื่อหมวด").max(50, "ชื่อหมวดยาวเกิน 50 ตัวอักษร"),
});
