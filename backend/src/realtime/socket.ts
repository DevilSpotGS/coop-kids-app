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
//   part:start      จอเด็ก → เซิร์ฟเวอร์           เริ่มฟังตอนนี้ (บันทึก listen_logs)
//   session:end     มือถือ → เซิร์ฟเวอร์ → ทั้งสองจอ ผู้ปกครองกดจบรอบ
//   session:start / session:timeout  เซิร์ฟเวอร์ → ทั้งสองจอ  เริ่มรอบ (เวลาสิ้นสุด) / ครบเวลาใช้จอ (S4-04)
// คำสั่งที่ส่งผิดบทบาท (เช่น จอเด็กส่ง mission:confirm เอง) จะถูกปฏิเสธ
import type { Server as HttpServer } from "node:http";
import { parseCookie } from "cookie";
import { Server, type Socket } from "socket.io";
import { AUTH_COOKIE, verifyToken, type AuthUser } from "../lib/auth.js";
import type { RoomRepository } from "../repositories/rooms.js";
import type { SessionRepository } from "../repositories/sessions.js";
import { checkJoin, isRoomCodeFormat, JOIN_ERRORS } from "./rooms.js";
import { SessionManager, type SessionEndPayload, type SessionStartPayload, type Timer } from "./sessions.js";

export type JoinAck = { ok: true; roomCode: string; childId: number } | { ok: false; error: string };
export type CommandAck = { ok: true } | { ok: false; error: string };

export type MissionInfo = { id: number; title: string; iconUrl: string; voiceUrl: string };
// paused: จอเด็กส่งมาด้วยเมื่อส่งสถานะซ้ำให้มือถือที่เพิ่งเชื่อมใหม่ (S3-06)
export type StoryStartPayload = { storyId: number; paused?: boolean };
export type PartEndedPayload = { storyId: number; partId: number; partNo: number; partCount: number; mission: MissionInfo };
export type MissionConfirmPayload = { partId: number };
export type StoryPausePayload = { paused: boolean };
export type PartStartPayload = { storyId: number; partId: number };

type Role = "kid" | "parent";
export type RoomLeavePayload = { role: Role };
type SocketData = { user: AuthUser; roomCode?: string; role?: Role; childId?: number };

// ชื่อ event และข้อมูลที่ส่ง (ตรงกับตาราง Socket.IO Events ในเอกสารออกแบบ)
export interface ClientToServer {
  "room:join": (payload: { roomCode?: unknown }, ack?: (r: JoinAck) => void) => void;
  "story:start": (payload: StoryStartPayload, ack?: (r: CommandAck) => void) => void;
  "part:ended": (payload: PartEndedPayload, ack?: (r: CommandAck) => void) => void;
  "mission:confirm": (payload: MissionConfirmPayload, ack?: (r: CommandAck) => void) => void;
  "story:pause": (payload: StoryPausePayload, ack?: (r: CommandAck) => void) => void;
  "part:start": (payload: PartStartPayload, ack?: (r: CommandAck) => void) => void;
  "session:end": (payload: unknown, ack?: (r: CommandAck) => void) => void;
}
export interface ServerToClient {
  "room:join": (payload: { roomCode: string; connected: true }) => void;
  "room:error": (message: string) => void;
  // อีกฝั่งหลุดการเชื่อมต่อ (S3-06) เช่น จอเด็กรีเฟรชหน้า หรือมือถือปิดหน้าจอ
  "room:leave": (payload: RoomLeavePayload) => void;
  "story:start": (payload: StoryStartPayload) => void;
  "part:ended": (payload: PartEndedPayload) => void;
  "mission:confirm": (payload: MissionConfirmPayload) => void;
  "story:pause": (payload: StoryPausePayload) => void;
  "session:start": (payload: SessionStartPayload) => void;
  "session:timeout": (payload: SessionEndPayload) => void;
  "session:end": (payload: SessionEndPayload) => void;
}

type AppSocket = Socket<ClientToServer, ServerToClient, Record<string, never>, SocketData>;

const channel = (roomCode: string) => `room:${roomCode}`;
const isPositiveInt = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0;

// ใครส่งคำสั่งไหนได้ และส่งไปให้ใคร ("all" = ทุกจอในห้องรวมผู้ส่ง, "others" = จออื่นในห้อง, "none" = เซิร์ฟเวอร์รับไว้เอง)
const COMMANDS = {
  "story:start": { from: ["kid", "parent"], to: "all", valid: (p: StoryStartPayload) => isPositiveInt(p?.storyId) },
  "part:ended": {
    from: ["kid"],
    to: "others",
    valid: (p: PartEndedPayload) =>
      isPositiveInt(p?.storyId) &&
      isPositiveInt(p?.partId) &&
      isPositiveInt(p?.partNo) &&
      isPositiveInt(p?.partCount) &&
      typeof p?.mission?.title === "string",
  },
  "mission:confirm": { from: ["parent"], to: "others", valid: (p: MissionConfirmPayload) => isPositiveInt(p?.partId) },
  "story:pause": { from: ["parent"], to: "others", valid: (p: StoryPausePayload) => typeof p?.paused === "boolean" },
  "part:start": { from: ["kid"], to: "none", valid: (p: PartStartPayload) => isPositiveInt(p?.storyId) && isPositiveInt(p?.partId) },
  "session:end": { from: ["parent"], to: "none", valid: () => true },
} as const;

export type SocketOptions = {
  // บันทึกรอบการใช้งาน (S4) ถ้าไม่ส่งมา จะไม่นับเวลาและไม่บันทึก (ใช้ใน test ที่ไม่เกี่ยวกับรอบการใช้งาน)
  sessions?: SessionRepository;
  timer?: Timer;
};

const SESSION_OVER = "หมดเวลาดูจอรอบนี้แล้ว ให้ผู้ปกครองเริ่มรอบใหม่จากมือถือ";

export function attachSocket(
  httpServer: HttpServer,
  rooms: RoomRepository,
  now: () => Date = () => new Date(),
  options: SocketOptions = {},
) {
  const io = new Server<ClientToServer, ServerToClient, Record<string, never>, SocketData>(httpServer, {
    cors: { origin: process.env.CORS_ORIGIN ?? "http://localhost:3100", credentials: true },
  });
  const sessions = options.sessions
    ? new SessionManager(options.sessions, now, (roomCode, event, payload) => (io.to(channel(roomCode)).emit as (e: string, p: unknown) => void)(event, payload), options.timer)
    : null;

  // ส่งสถานะรอบปัจจุบันให้จอที่เพิ่งเข้าห้อง (เวลาที่เหลือ หรือหน้าพักถ้าจบรอบไปแล้ว)
  function sendSessionState(socket: AppSocket, roomCode: string) {
    if (!sessions) return;
    const current = sessions.current(roomCode);
    if (current) return socket.emit("session:start", current);
    const ended = sessions.lastEnd(roomCode);
    if (ended) socket.emit(ended.reason === "timeout" ? "session:timeout" : "session:end", ended);
  }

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
    socket.data.childId = room!.childId;
    if (role === "parent" && room!.status === "waiting") await rooms.setStatus(room!.id, "connected");
    return { ok: true, roomCode, childId: room!.childId };
  }

  // บันทึกรอบการใช้งานตามคำสั่งที่ส่งผ่านห้อง (S4-04, S4-05)
  async function recordSession(name: keyof typeof COMMANDS, roomCode: string, childId: number, payload: unknown) {
    if (!sessions) return;
    switch (name) {
      case "story:start":
        return sessions.start(roomCode, childId);
      case "part:start":
        return sessions.partStart(roomCode, (payload as PartStartPayload).partId);
      case "part:ended": {
        const p = payload as PartEndedPayload;
        return sessions.partEnded(roomCode, { partId: p.partId, partNo: p.partNo, partCount: p.partCount });
      }
      case "mission:confirm":
        return sessions.missionConfirmed(roomCode, (payload as MissionConfirmPayload).partId);
      case "session:end":
        return sessions.end(roomCode, "parent_end");
    }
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
      sendSessionState(socket, result.roomCode);
      // จอเด็กกลับเข้าห้อง (เช่น รีเฟรชหน้า) ขณะที่มือถือยังเชื่อมอยู่ แจ้งทั้งสองฝั่งว่าเชื่อมกันอยู่
      // จอเด็กจะส่งสถานะนิทานล่าสุดให้มือถืออีกครั้ง
      const peers = await io.in(channel(result.roomCode)).fetchSockets();
      if (peers.some((s) => s.data.role === "parent")) {
        io.to(channel(result.roomCode)).emit("room:join", { roomCode: result.roomCode, connected: true });
      }
    }

    socket.on("room:join", async (payload, ack) => {
      const result = await enterRoom(socket, payload?.roomCode, "parent");
      if (typeof ack === "function") ack(result);
      if (result.ok) {
        io.to(channel(result.roomCode)).emit("room:join", { roomCode: result.roomCode, connected: true });
        sendSessionState(socket, result.roomCode);
      }
    });

    // ส่งต่อคำสั่งภายในห้อง ตรวจบทบาทผู้ส่งและรูปแบบข้อมูลก่อน
    // หลุดการเชื่อมต่อ: แจ้งอีกฝั่งในห้อง ถ้าไม่มีอุปกรณ์บทบาทเดียวกันเหลืออยู่ในห้องแล้ว (S3-06, Flow 4)
    socket.on("disconnect", async () => {
      const { roomCode, role } = socket.data;
      if (!roomCode || !role) return;
      const left = await io.in(channel(roomCode)).fetchSockets();
      if (!left.some((s) => s.data.role === role)) io.to(channel(roomCode)).emit("room:leave", { role });
    });

    for (const name of Object.keys(COMMANDS) as (keyof typeof COMMANDS)[]) {
      const rule = COMMANDS[name];
      const handler = async (payload: unknown, ack?: (r: CommandAck) => void) => {
        const reply = (r: CommandAck) => {
          if (typeof ack === "function") ack(r);
        };
        const { roomCode, role } = socket.data;
        if (!roomCode || !role) return reply({ ok: false, error: "ยังไม่ได้เชื่อมต่อกับจอ" });
        if (!(rule.from as readonly Role[]).includes(role)) return reply({ ok: false, error: "ไม่มีสิทธิ์ส่งคำสั่งนี้" });
        if (!(rule.valid as (p: unknown) => boolean)(payload)) return reply({ ok: false, error: "ข้อมูลไม่ถูกต้อง" });
        // จบรอบแล้ว จอเด็กเริ่มนิทานเองไม่ได้ (กันรีเฟรชเพื่อดูต่อ) ส่งหน้าพักกลับไปให้อีกครั้ง
        if (name === "story:start" && sessions && !sessions.canStart(roomCode, role)) {
          sendSessionState(socket, roomCode);
          return reply({ ok: false, error: SESSION_OVER });
        }
        if (rule.to !== "none") {
          const target = rule.to === "all" ? io.to(channel(roomCode)) : socket.to(channel(roomCode));
          (target.emit as (ev: string, p: unknown) => void)(name, payload);
        }
        // บันทึกก่อนตอบกลับ ผู้ส่งจึงรู้ว่าบันทึกแล้ว ถ้าบันทึกไม่สำเร็จ คำสั่งยังส่งต่อไปตามปกติ (ไม่ให้นิทานค้าง)
        await recordSession(name, roomCode, socket.data.childId!, payload).catch((err) => console.error("บันทึกรอบการใช้งานไม่สำเร็จ", err));
        reply({ ok: true });
      };
      (socket.on as (ev: string, fn: typeof handler) => void)(name, handler);
    }
  });

  return io;
}
