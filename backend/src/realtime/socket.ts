// Socket.IO: ส่งคำสั่งระหว่างจอเด็กกับมือถือผู้ปกครองแบบเรียลไทม์ (S3-01, S3-04, S3-05, FR-05, FR-06)
//
// การเชื่อมต่อต้องเข้าสู่ระบบแล้ว (อ่าน JWT จาก cookie เดียวกับ HTTP API)
// - จอเด็ก: เชื่อมพร้อม auth { role: "kid", roomCode } จะถูกพาเข้าห้องนั้นทันที
// - มือถือ: ส่ง room:join { roomCode } แล้วได้ผลตอบกลับ (ack)
//   เมื่อเข้าได้ เซิร์ฟเวอร์ส่ง room:join ต่อให้ทุกจอในห้อง เพื่อแสดงว่าเชื่อมต่อแล้ว (Flow 1 ข้อ 5)
// ผู้ปกครองเข้าได้เฉพาะห้องของลูกตัวเอง
//
// หลังเชื่อมต่อแล้ว เซิร์ฟเวอร์ส่งต่อคำสั่งภายในห้อง (ตามตาราง Socket.IO Events ในเอกสารออกแบบ)
//   story:start     มือถือหรือจอเด็ก → ทั้งสองจอ    เริ่มนิทานเรื่องที่เลือก
//   part:ended      จอเด็ก → มือถือ               จบตอน แจ้งภารกิจให้ผู้ปกครอง
//   mission:confirm มือถือ → จอเด็ก               ผู้ปกครองยืนยันภารกิจ ปลดล็อกตอนต่อไป
//   story:pause     มือถือ → จอเด็ก               หยุดหรือเล่นนิทานต่อ
// คำสั่งที่ส่งผิดบทบาท (เช่น จอเด็กส่ง mission:confirm เอง) จะถูกปฏิเสธ
import type { Server as HttpServer } from "node:http";
import { parseCookie } from "cookie";
import { Server, type Socket } from "socket.io";
import { AUTH_COOKIE, verifyToken, type AuthUser } from "../lib/auth.js";
import type { RoomRepository } from "../repositories/rooms.js";
import { checkJoin, isRoomCodeFormat, JOIN_ERRORS } from "./rooms.js";

export type JoinAck = { ok: true; roomCode: string; childId: number } | { ok: false; error: string };
export type CommandAck = { ok: true } | { ok: false; error: string };

export type MissionInfo = { id: number; title: string; iconUrl: string; voiceUrl: string };
export type StoryStartPayload = { storyId: number };
export type PartEndedPayload = { storyId: number; partId: number; partNo: number; partCount: number; mission: MissionInfo };
export type MissionConfirmPayload = { partId: number };
export type StoryPausePayload = { paused: boolean };

type Role = "kid" | "parent";
type SocketData = { user: AuthUser; roomCode?: string; role?: Role };

// ชื่อ event และข้อมูลที่ส่ง (ตรงกับตาราง Socket.IO Events ในเอกสารออกแบบ)
export interface ClientToServer {
  "room:join": (payload: { roomCode?: unknown }, ack?: (r: JoinAck) => void) => void;
  "story:start": (payload: StoryStartPayload, ack?: (r: CommandAck) => void) => void;
  "part:ended": (payload: PartEndedPayload, ack?: (r: CommandAck) => void) => void;
  "mission:confirm": (payload: MissionConfirmPayload, ack?: (r: CommandAck) => void) => void;
  "story:pause": (payload: StoryPausePayload, ack?: (r: CommandAck) => void) => void;
}
export interface ServerToClient {
  "room:join": (payload: { roomCode: string; connected: true }) => void;
  "room:error": (message: string) => void;
  "story:start": (payload: StoryStartPayload) => void;
  "part:ended": (payload: PartEndedPayload) => void;
  "mission:confirm": (payload: MissionConfirmPayload) => void;
  "story:pause": (payload: StoryPausePayload) => void;
}

type AppSocket = Socket<ClientToServer, ServerToClient, Record<string, never>, SocketData>;

const channel = (roomCode: string) => `room:${roomCode}`;
const isPositiveInt = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0;

// ใครส่งคำสั่งไหนได้ และส่งไปให้ใคร ("all" = ทุกจอในห้องรวมผู้ส่ง, "others" = จออื่นในห้อง)
const COMMANDS = {
  "story:start": { from: ["kid", "parent"], to: "all", valid: (p: StoryStartPayload) => isPositiveInt(p?.storyId) },
  "part:ended": {
    from: ["kid"],
    to: "others",
    valid: (p: PartEndedPayload) => isPositiveInt(p?.storyId) && isPositiveInt(p?.partId) && typeof p?.mission?.title === "string",
  },
  "mission:confirm": { from: ["parent"], to: "others", valid: (p: MissionConfirmPayload) => isPositiveInt(p?.partId) },
  "story:pause": { from: ["parent"], to: "others", valid: (p: StoryPausePayload) => typeof p?.paused === "boolean" },
} as const;

export function attachSocket(httpServer: HttpServer, rooms: RoomRepository, now: () => Date = () => new Date()) {
  const io = new Server<ClientToServer, ServerToClient, Record<string, never>, SocketData>(httpServer, {
    cors: { origin: process.env.CORS_ORIGIN ?? "http://localhost:3100", credentials: true },
  });

  // ตรวจว่าเข้าสู่ระบบแล้วจาก cookie ก่อนยอมให้เชื่อมต่อ
  io.use((socket, next) => {
    const token = parseCookie(socket.handshake.headers.cookie ?? "")[AUTH_COOKIE];
    const user = token ? verifyToken(token) : null;
    if (!user) return next(new Error("unauthorized"));
    socket.data.user = user;
    next();
  });

  // เข้าห้องถ้าห้องใช้ได้และเป็นของครอบครัวนี้ คืนข้อความ error ถ้าเข้าไม่ได้
  async function enterRoom(socket: AppSocket, roomCode: unknown, role: Role): Promise<JoinAck> {
    if (!isRoomCodeFormat(roomCode)) return { ok: false, error: JOIN_ERRORS.not_found };
    const room = await rooms.findByCode(roomCode);
    // จอเด็กกลับเข้าห้องเดิมได้แม้หมดเวลารอเชื่อมต่อ (เช่น รีเฟรชหน้า) ตราบที่ห้องยังไม่ปิด
    const check = role === "kid" && room && room.status !== "closed" ? "ok" : checkJoin(room, now());
    if (check !== "ok") return { ok: false, error: JOIN_ERRORS[check] };
    // ห้องของครอบครัวอื่น ตอบเหมือนไม่พบห้อง เพื่อไม่ให้เดารหัสห้องของคนอื่นได้
    if (room!.parentId !== socket.data.user.id) return { ok: false, error: JOIN_ERRORS.not_found };

    await socket.join(channel(roomCode));
    socket.data.roomCode = roomCode;
    socket.data.role = role;
    if (role === "parent" && room!.status === "waiting") await rooms.setStatus(room!.id, "connected");
    return { ok: true, roomCode, childId: room!.childId };
  }

  io.on("connection", async (socket) => {
    const auth = socket.handshake.auth as { role?: string; roomCode?: unknown };
    if (auth.role === "kid") {
      const result = await enterRoom(socket, auth.roomCode, "kid");
      if (!result.ok) {
        socket.emit("room:error", result.error);
        socket.disconnect(true);
        return;
      }
    }

    socket.on("room:join", async (payload, ack) => {
      const result = await enterRoom(socket, payload?.roomCode, "parent");
      if (typeof ack === "function") ack(result);
      if (result.ok) io.to(channel(result.roomCode)).emit("room:join", { roomCode: result.roomCode, connected: true });
    });

    // ส่งต่อคำสั่งภายในห้อง ตรวจบทบาทผู้ส่งและรูปแบบข้อมูลก่อน
    for (const name of Object.keys(COMMANDS) as (keyof typeof COMMANDS)[]) {
      const rule = COMMANDS[name];
      const handler = (payload: unknown, ack?: (r: CommandAck) => void) => {
        const reply = (r: CommandAck) => {
          if (typeof ack === "function") ack(r);
        };
        const { roomCode, role } = socket.data;
        if (!roomCode || !role) return reply({ ok: false, error: "ยังไม่ได้เชื่อมต่อกับจอ" });
        if (!(rule.from as readonly Role[]).includes(role)) return reply({ ok: false, error: "ไม่มีสิทธิ์ส่งคำสั่งนี้" });
        if (!(rule.valid as (p: unknown) => boolean)(payload)) return reply({ ok: false, error: "ข้อมูลไม่ถูกต้อง" });
        const target = rule.to === "all" ? io.to(channel(roomCode)) : socket.to(channel(roomCode));
        (target.emit as (ev: string, p: unknown) => void)(name, payload);
        reply({ ok: true });
      };
      (socket.on as (ev: string, fn: typeof handler) => void)(name, handler);
    }
  });

  return io;
}
