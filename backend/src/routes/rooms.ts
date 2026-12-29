// จอเด็กขอสร้างห้องสำหรับให้มือถือผู้ปกครองเข้ามาเชื่อม (S3-01, Flow 1 ข้อ 2)
import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/requireAuth.js";
import { generateRoomCode, roomExpiry } from "../realtime/rooms.js";
import type { ChildRepository } from "../repositories/children.js";
import type { RoomRepository } from "../repositories/rooms.js";

const createRoomSchema = z.object({ childId: z.number().int().positive() });

export function roomsRouter(rooms: RoomRepository, children: ChildRepository, now: () => Date = () => new Date()) {
  const router = Router();
  router.use(requireAuth);

  // มือถือผู้ปกครองดูจอที่รอเชื่อมต่อของบัญชีตัวเอง (เหมือนการจับคู่ทีวีกับมือถือที่ใช้บัญชีเดียวกัน)
  router.get("/", async (req, res) => {
    res.json({ rooms: await rooms.listWaitingByParent(req.user!.id, now()) });
  });

  router.post("/", async (req, res) => {
    const parsed = createRoomSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "ข้อมูลไม่ถูกต้อง", details: parsed.error.issues.map((i) => i.message) });
      return;
    }
    const child = await children.findById(parsed.data.childId);
    if (!child) {
      res.status(404).json({ error: "ไม่พบโปรไฟล์นี้" });
      return;
    }
    if (child.parentId !== req.user!.id) {
      res.status(403).json({ error: "ไม่มีสิทธิ์เข้าถึงโปรไฟล์นี้" });
      return;
    }

    // สุ่มรหัสใหม่ถ้าชนกับห้องที่มีอยู่ (โอกาสน้อยมาก) ลองได้ 5 ครั้ง
    for (let attempt = 0; attempt < 5; attempt++) {
      const room = await rooms.create({ roomCode: generateRoomCode(), childId: child.id, expiresAt: roomExpiry(now()) });
      if (room) {
        res.status(201).json({ room: { roomCode: room.roomCode, status: room.status, expiresAt: room.expiresAt } });
        return;
      }
    }
    res.status(503).json({ error: "สร้างห้องไม่สำเร็จ ลองใหม่อีกครั้ง" });
  });

  return router;
}
