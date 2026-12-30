// สร้างแอป Express แยกจากการเปิดพอร์ต (index.ts) เพื่อให้ test เรียกใช้ได้โดยไม่ต้องเปิดเซิร์ฟเวอร์จริง
import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import { prismaMissionRepository, type MissionRepository } from "./repositories/missions.js";
import { prismaChildRepository, type ChildRepository } from "./repositories/children.js";
import { prismaParentRepository, type ParentRepository } from "./repositories/parents.js";
import { prismaRoomRepository, type RoomRepository } from "./repositories/rooms.js";
import { prismaStoryRepository, type StoryRepository } from "./repositories/stories.js";
import { adminMissionsRouter } from "./routes/adminMissions.js";
import { adminStoriesRouter } from "./routes/adminStories.js";
import { storiesRouter } from "./routes/stories.js";
import { authRouter } from "./routes/auth.js";
import { ageRangesRouter, childrenRouter } from "./routes/children.js";
import { roomsRouter } from "./routes/rooms.js";
import { uploadDir, uploadsRouter } from "./routes/uploads.js";

// ส่วนที่ต่อฐานข้อมูล ส่งเข้ามาได้ (test ส่งตัวจำลองเข้ามา ตอนรันจริงใช้ Prisma)
export type AppDeps = {
  parents?: ParentRepository;
  children?: ChildRepository;
  stories?: StoryRepository;
  rooms?: RoomRepository;
  missions?: MissionRepository;
  now?: () => Date;
};

export function createApp(deps: AppDeps = {}) {
  const app = express();

  // credentials: true ให้เบราว์เซอร์ส่ง cookie เข้าสู่ระบบมากับ request ข้ามพอร์ตได้
  app.use(cors({ origin: process.env.CORS_ORIGIN ?? "http://localhost:3100", credentials: true }));
  app.use(express.json());
  app.use(cookieParser());

  // ใช้ตรวจว่า API ทำงานอยู่ (frontend และ Docker เรียกเส้นนี้ได้)
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", service: "coop-kids-app-backend" });
  });

  app.use("/api/auth", authRouter(deps.parents ?? prismaParentRepository));
  const children = deps.children ?? prismaChildRepository;
  app.use("/api/age-ranges", ageRangesRouter(children));
  app.use("/api/children", childrenRouter(children));
  app.use("/api/rooms", roomsRouter(deps.rooms ?? prismaRoomRepository, children, deps.now));
  const stories = deps.stories ?? prismaStoryRepository;
  app.use("/api/stories", storiesRouter(stories));
  app.use("/api/admin", adminStoriesRouter(stories));
  app.use("/api/admin", adminMissionsRouter(deps.missions ?? prismaMissionRepository));
  app.use("/api/uploads", uploadsRouter());
  // ไฟล์ภาพและเสียงที่อัปโหลดแล้ว เปิดดูได้ที่ /uploads/<ชื่อไฟล์>
  app.use("/uploads", express.static(uploadDir(), { fallthrough: false, maxAge: "7d" }));

  // JSON ที่ส่งมาผิดรูปแบบ ตอบ 400 แทน 500
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof SyntaxError && "body" in err) {
      res.status(400).json({ error: "ข้อมูล JSON ไม่ถูกต้อง" });
      return;
    }
    next(err);
  });

  return app;
}
