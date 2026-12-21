// ตรวจข้อมูลสมัครสมาชิกและเข้าสู่ระบบด้วย Zod (S1-02, S1-06)
import { z } from "zod";

export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("รูปแบบอีเมลไม่ถูกต้อง").max(100, "อีเมลยาวเกิน 100 ตัวอักษร")),
  // bcrypt ใช้ได้ไม่เกิน 72 ไบต์ จึงจำกัดความยาวไว้
  password: z.string().min(8, "รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร").max(72, "รหัสผ่านยาวเกิน 72 ตัวอักษร"),
});

// ตอนเข้าสู่ระบบไม่ต้องบอกเงื่อนไขรหัสผ่าน แค่ต้องกรอกมา
export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, "กรุณากรอกอีเมล"),
  password: z.string().min(1, "กรุณากรอกรหัสผ่าน"),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
