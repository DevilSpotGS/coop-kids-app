// เครื่องมือเรื่องรหัสผ่านและ token เข้าสู่ระบบ (S1-02)
// ใช้ JWT เก็บใน cookie แบบ httpOnly: JavaScript ในหน้าเว็บอ่าน token ไม่ได้ และไม่ต้องเพิ่มตารางในฐานข้อมูล
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

export const AUTH_COOKIE = "token";
export const TOKEN_TTL_SEC = 7 * 24 * 60 * 60; // token ใช้ได้ 7 วัน

export type Role = "parent" | "admin";
export type AuthUser = { id: number; role: Role };

const SALT_ROUNDS = 10;

export function hashPassword(password: string) {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export function verifyPassword(password: string, passwordHash: string) {
  return bcrypt.compare(password, passwordHash);
}

function jwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("ยังไม่ได้ตั้งค่า JWT_SECRET (ดูตัวอย่างใน .env.example)");
  }
  return secret;
}

export function signToken(user: AuthUser) {
  return jwt.sign({ role: user.role }, jwtSecret(), {
    subject: String(user.id),
    expiresIn: TOKEN_TTL_SEC,
  });
}

// คืนข้อมูลผู้ใช้ถ้า token ถูกต้องและยังไม่หมดอายุ ไม่งั้นคืน null
export function verifyToken(token: string): AuthUser | null {
  try {
    const payload = jwt.verify(token, jwtSecret());
    if (typeof payload === "string") return null;
    const id = Number(payload.sub);
    const role = payload.role;
    if (!Number.isInteger(id) || (role !== "parent" && role !== "admin")) return null;
    return { id, role };
  } catch {
    return null;
  }
}
