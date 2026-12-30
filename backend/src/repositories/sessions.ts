// การอ่าน/เขียนตาราง screen_sessions, listen_logs, mission_logs (S4-04, S4-05, FR-07, FR-08)
export type EndReason = "timeout" | "parent_end" | "story_end";

export type SessionSummary = {
  startedAt: Date;
  endedAt: Date;
  // ภารกิจที่ผู้ปกครองกดยืนยันในรอบนี้
  missions: string[];
};

export interface SessionRepository {
  // เวลาใช้จอต่อรอบ (นาที) ที่ผู้ปกครองตั้งไว้ในโปรไฟล์เด็ก
  getSessionLimit(childId: number): Promise<number | null>;
  startSession(childId: number, at: Date): Promise<{ id: number }>;
  endSession(id: number, at: Date, reason: EndReason): Promise<void>;
  summary(id: number): Promise<SessionSummary | null>;
  // บันทึกว่าเริ่มฟังตอนนี้ ถ้ามีบันทึกที่ยังฟังไม่จบของตอนเดียวกันในรอบนี้อยู่แล้ว ไม่สร้างซ้ำ (เช่น จอเด็กรีเฟรชหน้า)
  startListen(sessionId: number, partId: number, at: Date): Promise<void>;
  finishListen(sessionId: number, partId: number, at: Date): Promise<void>;
  // ภารกิจท้ายตอน: สร้างแบบรอยืนยัน (pending) ตอนจบตอน แล้วเปลี่ยนเป็น confirmed เมื่อผู้ปกครองกดยืนยัน
  addPendingMission(childId: number, partId: number): Promise<void>;
  confirmMission(childId: number, partId: number, at: Date): Promise<void>;
}

async function db() {
  return (await import("../db.js")).prisma;
}

export const prismaSessionRepository: SessionRepository = {
  async getSessionLimit(childId) {
    const child = await (await db()).childProfile.findUnique({ where: { id: childId }, select: { sessionLimitMin: true } });
    return child?.sessionLimitMin ?? null;
  },
  async startSession(childId, at) {
    return (await db()).screenSession.create({ data: { childId, startedAt: at }, select: { id: true } });
  },
  async endSession(id, at, reason) {
    // จบได้ครั้งเดียว ถ้าจบไปแล้ว (เช่น ครบเวลาพร้อมกับผู้ปกครองกดจบ) ไม่เขียนทับ
    await (await db()).screenSession.updateMany({ where: { id, endedAt: null }, data: { endedAt: at, endReason: reason } });
  },
  async summary(id) {
    const prisma = await db();
    const session = await prisma.screenSession.findUnique({ where: { id } });
    if (!session?.endedAt) return null;
    const logs = await prisma.missionLog.findMany({
      where: { childId: session.childId, status: "confirmed", confirmedAt: { gte: session.startedAt, lte: session.endedAt } },
      orderBy: { confirmedAt: "asc" },
      include: { mission: { select: { title: true } } },
    });
    return { startedAt: session.startedAt, endedAt: session.endedAt, missions: logs.map((l) => l.mission.title) };
  },
  async startListen(sessionId, partId, at) {
    const prisma = await db();
    const open = await prisma.listenLog.findFirst({ where: { sessionId, partId, finishedAt: null } });
    if (!open) await prisma.listenLog.create({ data: { sessionId, partId, startedAt: at } });
  },
  async finishListen(sessionId, partId, at) {
    await (await db()).listenLog.updateMany({ where: { sessionId, partId, finishedAt: null }, data: { finishedAt: at } });
  },
  async addPendingMission(childId, partId) {
    const prisma = await db();
    const part = await prisma.storyPart.findUnique({ where: { id: partId }, select: { missionId: true } });
    if (!part) return;
    const pending = await prisma.missionLog.findFirst({ where: { childId, partId, status: "pending" } });
    if (!pending) await prisma.missionLog.create({ data: { childId, partId, missionId: part.missionId } });
  },
  async confirmMission(childId, partId, at) {
    await (await db()).missionLog.updateMany({
      where: { childId, partId, status: "pending" },
      data: { status: "confirmed", confirmedAt: at },
    });
  },
};
