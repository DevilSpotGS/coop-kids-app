// การอ่าน/เขียนตาราง rooms (S3-01)
import type { RoomRecord } from "../realtime/rooms.js";

export interface RoomRepository {
  // คืน null ถ้ารหัสห้องซ้ำกับห้องที่มีอยู่ (ให้สุ่มรหัสใหม่)
  create(data: { roomCode: string; childId: number; expiresAt: Date }): Promise<RoomRecord | null>;
  findByCode(roomCode: string): Promise<(RoomRecord & { parentId: number }) | null>;
  setStatus(id: number, status: RoomRecord["status"]): Promise<void>;
  // จอที่ยังรอมือถือเชื่อมต่อของบัญชีนี้ (ยังไม่หมดอายุ) ให้มือถือกดเลือกได้โดยไม่ต้องพิมพ์รหัส
  listWaitingByParent(parentId: number, now: Date): Promise<WaitingRoom[]>;
}

export type WaitingRoom = { roomCode: string; childId: number; nickname: string; avatar: string; expiresAt: Date };

async function db() {
  return (await import("../db.js")).prisma;
}

export const prismaRoomRepository: RoomRepository = {
  async create(data) {
    try {
      return await (await db()).room.create({ data });
    } catch (err) {
      // P2002 = ค่าซ้ำในคอลัมน์ unique (room_code)
      if ((err as { code?: string }).code === "P2002") return null;
      throw err;
    }
  },
  async findByCode(roomCode) {
    const room = await (await db()).room.findUnique({ where: { roomCode }, include: { child: { select: { parentId: true } } } });
    if (!room) return null;
    const { child, ...rest } = room;
    return { ...rest, parentId: child.parentId };
  },
  async setStatus(id, status) {
    await (await db()).room.update({ where: { id }, data: { status } });
  },
  async listWaitingByParent(parentId, now) {
    const rows = await (await db()).room.findMany({
      where: { status: "waiting", expiresAt: { gt: now }, child: { parentId } },
      orderBy: { createdAt: "desc" },
      include: { child: { select: { nickname: true, avatar: true } } },
    });
    return rows.map((r) => ({ roomCode: r.roomCode, childId: r.childId, nickname: r.child.nickname, avatar: r.child.avatar, expiresAt: r.expiresAt }));
  },
};
