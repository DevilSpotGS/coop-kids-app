// เชื่อม Socket.IO กับ backend (S3) ใช้ cookie เข้าสู่ระบบเดียวกับ API
import { io, type Socket } from "socket.io-client";
import { API_URL } from "./api";

export type MissionInfo = { id: number; title: string; iconUrl: string; voiceUrl: string };
export type PartEndedPayload = { storyId: number; partId: number; partNo: number; partCount: number; mission: MissionInfo };
export type SessionStartPayload = { endsAt: string; limitMin: number };
export type SessionEndPayload = { reason: "timeout" | "parent_end" | "story_end"; minutes: number; missions: string[] };
export type CommandAck = { ok: true } | { ok: false; error: string };
export type JoinAck = { ok: true; roomCode: string; childId: number } | { ok: false; error: string };

export function openSocket(auth: Record<string, unknown> = {}): Socket {
  return io(API_URL, { withCredentials: true, auth, transports: ["websocket", "polling"] });
}

// ส่งคำสั่งแล้วรอผลตอบกลับ ไม่เกิน 3 วินาที
export async function send(socket: Socket, event: string, payload: unknown): Promise<CommandAck> {
  try {
    return (await socket.timeout(3000).emitWithAck(event, payload)) as CommandAck;
  } catch {
    return { ok: false, error: "ส่งคำสั่งไม่สำเร็จ ตรวจการเชื่อมต่อแล้วลองใหม่" };
  }
}

// ลิงก์ที่ฝังใน QR code ให้มือถือสแกนแล้วเปิดหน้าเชื่อมต่อพร้อมรหัส
export function remoteUrl(roomCode: string) {
  return `${window.location.origin}/remote?code=${roomCode}`;
}
