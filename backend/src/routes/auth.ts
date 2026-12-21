// API สมัครสมาชิก เข้าสู่ระบบ ออกจากระบบ (S1-02, FR-01)
import { Router, type CookieOptions, type Response } from "express";
import { AUTH_COOKIE, TOKEN_TTL_SEC, hashPassword, signToken, verifyPassword } from "../lib/auth.js";
import { requireAuth } from "../middleware/requireAuth.js";
import type { ParentRecord, ParentRepository } from "../repositories/parents.js";
import { loginSchema, registerSchema } from "../validation/auth.js";

function cookieOptions(): CookieOptions {
  return {
    httpOnly: true, // JavaScript ในหน้าเว็บอ่าน cookie นี้ไม่ได้
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.COOKIE_SECURE !== "false",
    path: "/",
  };
}

function setAuthCookie(res: Response, parent: ParentRecord) {
  const token = signToken({ id: parent.id, role: parent.role });
  res.cookie(AUTH_COOKIE, token, { ...cookieOptions(), maxAge: TOKEN_TTL_SEC * 1000 });
}

// ข้อมูลที่ส่งกลับไปหน้าเว็บ (ไม่ส่ง passwordHash)
function publicParent(parent: ParentRecord) {
  return { id: parent.id, email: parent.email, role: parent.role };
}

export function authRouter(parents: ParentRepository) {
  const router = Router();

  router.post("/register", async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "ข้อมูลไม่ถูกต้อง", details: parsed.error.issues.map((i) => i.message) });
      return;
    }
    const { email, password } = parsed.data;

    if (await parents.findByEmail(email)) {
      res.status(409).json({ error: "อีเมลนี้ถูกใช้แล้ว" }); // TC-02
      return;
    }

    const parent = await parents.create({ email, passwordHash: await hashPassword(password) });
    setAuthCookie(res, parent);
    res.status(201).json({ user: publicParent(parent) });
  });

  router.post("/login", async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "ข้อมูลไม่ถูกต้อง", details: parsed.error.issues.map((i) => i.message) });
      return;
    }
    const { email, password } = parsed.data;

    const parent = await parents.findByEmail(email);
    // ไม่บอกว่าผิดที่อีเมลหรือรหัสผ่าน เพื่อไม่ให้เดาได้ว่ามีอีเมลนี้ในระบบ (TC-03)
    if (!parent || !(await verifyPassword(password, parent.passwordHash))) {
      res.status(401).json({ error: "อีเมลหรือรหัสผ่านไม่ถูกต้อง" });
      return;
    }

    setAuthCookie(res, parent);
    res.json({ user: publicParent(parent) });
  });

  router.post("/logout", (_req, res) => {
    res.clearCookie(AUTH_COOKIE, cookieOptions());
    res.status(204).end();
  });

  // หน้าเว็บใช้เช็กว่ายังเข้าสู่ระบบอยู่ไหม
  router.get("/me", requireAuth, async (req, res) => {
    const parent = await parents.findById(req.user!.id);
    if (!parent) {
      res.clearCookie(AUTH_COOKIE, cookieOptions());
      res.status(401).json({ error: "กรุณาเข้าสู่ระบบ" });
      return;
    }
    res.json({ user: publicParent(parent) });
  });

  return router;
}
