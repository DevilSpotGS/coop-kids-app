// ตรวจว่าเข้าสู่ระบบแล้ว ถ้ายังให้ตอบ 401 (ใช้กับทุก API ที่ต้องเข้าสู่ระบบก่อน)
import type { NextFunction, Request, Response } from "express";
import { AUTH_COOKIE, verifyToken, type AuthUser } from "../lib/auth.js";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token: unknown = req.cookies?.[AUTH_COOKIE];
  const user = typeof token === "string" ? verifyToken(token) : null;
  if (!user) {
    res.status(401).json({ error: "กรุณาเข้าสู่ระบบ" });
    return;
  }
  req.user = user;
  next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  requireAuth(req, res, () => {
    if (req.user?.role !== "admin") {
      res.status(403).json({ error: "เฉพาะผู้ดูแลระบบ" });
      return;
    }
    next();
  });
}
