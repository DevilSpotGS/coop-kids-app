// รอบการใช้งานจอ (S4-04, S4-05, FR-07, FR-08, Flow 2–4)
// - เริ่มรอบเมื่อเริ่มเล่นนิทาน และนับเวลาตามเวลาจริง (รวมช่วงหยุดทำภารกิจและช่วงที่ผู้ปกครองกดหยุด)
// - ครบเวลาต่อรอบที่ตั้งในโปรไฟล์เด็ก ส่ง session:timeout ไปทั้งสองจอ
// - ผู้ปกครองกดจบรอบ (session:end) หรือฟังจบเรื่อง ก็จบรอบเช่นกัน
// - บันทึกตอนที่ฟัง (listen_logs) และภารกิจ (mission_logs) ระหว่างรอบ
// สถานะรอบที่กำลังเล่นเก็บในหน่วยความจำของเซิร์ฟเวอร์ ส่วนผลทุกอย่างบันทึกลงฐานข้อมูล
import type { EndReason, SessionRepository } from "../repositories/sessions.js";

export type SessionStartPayload = { endsAt: string; limitMin: number };
export type SessionEndPayload = { reason: EndReason; minutes: number; missions: string[] };
export type PartInfo = { partId: number; partNo: number; partCount: number };

type Emit = (roomCode: string, event: "session:start" | "session:timeout" | "session:end", payload: SessionStartPayload | SessionEndPayload) => void;
export type Timer = { set: (fn: () => void, ms: number) => unknown; clear: (handle: unknown) => void };

type Active = { id: number; childId: number; startedAt: Date; endsAt: Date; limitMin: number; handle: unknown; lastPart?: PartInfo };

const realTimer: Timer = { set: (fn, ms) => setTimeout(fn, ms), clear: (h) => clearTimeout(h as NodeJS.Timeout) };

export class SessionManager {
  private active = new Map<string, Active>();
  private starting = new Map<string, Promise<Active | null>>();
  // ห้องที่จบรอบไปแล้ว: จอเด็กเริ่มรอบใหม่เองไม่ได้ ต้องให้ผู้ปกครองเริ่มจากมือถือ (กันเด็กรีเฟรชหน้าเพื่อเล่นต่อ)
  private ended = new Map<string, SessionEndPayload>();

  constructor(
    private repo: SessionRepository,
    private now: () => Date,
    private emit: Emit,
    private timer: Timer = realTimer,
  ) {}

  current(roomCode: string): SessionStartPayload | null {
    const a = this.active.get(roomCode);
    return a ? { endsAt: a.endsAt.toISOString(), limitMin: a.limitMin } : null;
  }

  lastEnd(roomCode: string): SessionEndPayload | null {
    return this.active.has(roomCode) ? null : (this.ended.get(roomCode) ?? null);
  }

  // จอเด็กเริ่มรอบใหม่ได้เฉพาะตอนที่ห้องยังไม่เคยจบรอบ ผู้ปกครองเริ่มได้เสมอ
  canStart(roomCode: string, role: "kid" | "parent") {
    return role === "parent" || this.active.has(roomCode) || !this.ended.has(roomCode);
  }

  // เริ่มรอบ (ถ้ายังไม่มีรอบที่กำลังเล่นอยู่) เรียกซ้ำได้ เช่น จอเด็กรีเฟรชแล้วส่ง story:start ซ้ำ
  async start(roomCode: string, childId: number): Promise<void> {
    if (this.active.has(roomCode)) return;
    let pending = this.starting.get(roomCode);
    if (!pending) {
      pending = this.create(roomCode, childId).finally(() => this.starting.delete(roomCode));
      this.starting.set(roomCode, pending);
    }
    await pending;
  }

  private async create(roomCode: string, childId: number): Promise<Active | null> {
    const limitMin = await this.repo.getSessionLimit(childId);
    if (limitMin == null) return null;
    const startedAt = this.now();
    const { id } = await this.repo.startSession(childId, startedAt);
    const endsAt = new Date(startedAt.getTime() + limitMin * 60_000);
    const handle = this.timer.set(() => void this.end(roomCode, "timeout"), limitMin * 60_000);
    const a: Active = { id, childId, startedAt, endsAt, limitMin, handle };
    this.active.set(roomCode, a);
    this.ended.delete(roomCode);
    this.emit(roomCode, "session:start", { endsAt: endsAt.toISOString(), limitMin });
    return a;
  }

  // คำสั่งที่มาติดกับ story:start (เช่น part:start) รอให้สร้างรอบเสร็จก่อน
  private async activeOf(roomCode: string) {
    await this.starting.get(roomCode);
    return this.active.get(roomCode);
  }

  async partStart(roomCode: string, partId: number) {
    const a = await this.activeOf(roomCode);
    if (a) await this.repo.startListen(a.id, partId, this.now());
  }

  async partEnded(roomCode: string, part: PartInfo) {
    const a = await this.activeOf(roomCode);
    if (!a) return;
    a.lastPart = part;
    await this.repo.finishListen(a.id, part.partId, this.now());
    await this.repo.addPendingMission(a.childId, part.partId);
  }

  async missionConfirmed(roomCode: string, partId: number) {
    const a = await this.activeOf(roomCode);
    if (!a) return;
    await this.repo.confirmMission(a.childId, partId, this.now());
    // ยืนยันภารกิจของตอนสุดท้าย = ฟังจบเรื่อง จบรอบ (Flow 2 ข้อ 8)
    if (a.lastPart?.partId === partId && a.lastPart.partNo >= a.lastPart.partCount) await this.end(roomCode, "story_end");
  }

  async end(roomCode: string, reason: EndReason) {
    const a = await this.activeOf(roomCode);
    if (!a) return;
    this.active.delete(roomCode);
    this.timer.clear(a.handle);
    const endedAt = this.now();
    await this.repo.endSession(a.id, endedAt, reason);
    const summary = await this.repo.summary(a.id);
    const payload: SessionEndPayload = {
      reason,
      minutes: Math.max(0, Math.round((endedAt.getTime() - a.startedAt.getTime()) / 60_000)),
      missions: summary?.missions ?? [],
    };
    this.ended.set(roomCode, payload);
    this.emit(roomCode, reason === "timeout" ? "session:timeout" : "session:end", payload);
  }
}
