// ทดสอบรอบการใช้งานจอ: นับเวลา ครบเวลา ผู้ปกครองจบรอบ และการบันทึก (S4-04, S4-05, FR-07, FR-08, TC-16 ถึง TC-21)
import { createServer, type Server as HttpServer } from "node:http";
import type { AddressInfo } from "node:net";
import { io as connect, type Socket } from "socket.io-client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { signToken } from "../src/lib/auth.js";
import { ROOM_JOIN_MINUTES, type RoomRecord } from "../src/realtime/rooms.js";
import type { SessionEndPayload, SessionStartPayload, Timer } from "../src/realtime/sessions.js";
import { attachSocket, type CommandAck, type PartEndedPayload } from "../src/realtime/socket.js";
import type { RoomRepository } from "../src/repositories/rooms.js";
import type { EndReason, SessionRepository } from "../src/repositories/sessions.js";

const START = new Date("2026-12-30T09:00:00Z");
const LIMIT_MIN = 20;

// ห้องของลูก id 1 (ผู้ปกครอง id 2)
function memoryRooms(): RoomRepository {
  const rows: RoomRecord[] = [{ id: 1, roomCode: "333333", childId: 1, status: "waiting", createdAt: START, expiresAt: new Date(START.getTime() + ROOM_JOIN_MINUTES * 60_000) }];
  return {
    async create() {
      return null;
    },
    async findByCode(code) {
      const r = rows.find((x) => x.roomCode === code);
      return r ? { ...r, parentId: 2 } : null;
    },
    async setStatus(id, status) {
      rows.find((r) => r.id === id)!.status = status;
    },
    async listWaitingByParent() {
      return [];
    },
  };
}

// ตาราง screen_sessions, listen_logs, mission_logs จำลอง (ภารกิจของตอน 10/11 ชื่อ "กระโดด"/"เก็บของเล่น")
function memorySessions() {
  const sessions: { id: number; childId: number; startedAt: Date; endedAt?: Date; endReason?: EndReason }[] = [];
  const listens: { sessionId: number; partId: number; startedAt: Date; finishedAt?: Date }[] = [];
  const missions: { childId: number; partId: number; status: "pending" | "confirmed"; confirmedAt?: Date }[] = [];
  const titles: Record<number, string> = { 10: "กระโดด", 11: "เก็บของเล่น" };
  const repo: SessionRepository = {
    async getSessionLimit(childId) {
      return childId === 1 ? LIMIT_MIN : null;
    },
    async startSession(childId, at) {
      const row = { id: sessions.length + 1, childId, startedAt: at };
      sessions.push(row);
      return { id: row.id };
    },
    async endSession(id, at, reason) {
      const s = sessions.find((x) => x.id === id)!;
      if (!s.endedAt) Object.assign(s, { endedAt: at, endReason: reason });
    },
    async summary(id) {
      const s = sessions.find((x) => x.id === id);
      if (!s?.endedAt) return null;
      const done = missions.filter((m) => m.childId === s.childId && m.status === "confirmed" && m.confirmedAt! >= s.startedAt && m.confirmedAt! <= s.endedAt!);
      return { startedAt: s.startedAt, endedAt: s.endedAt, missions: done.map((m) => titles[m.partId]) };
    },
    async startListen(sessionId, partId, at) {
      if (!listens.some((l) => l.sessionId === sessionId && l.partId === partId && !l.finishedAt)) listens.push({ sessionId, partId, startedAt: at });
    },
    async finishListen(sessionId, partId, at) {
      listens.filter((l) => l.sessionId === sessionId && l.partId === partId && !l.finishedAt).forEach((l) => (l.finishedAt = at));
    },
    async addPendingMission(childId, partId) {
      if (!missions.some((m) => m.childId === childId && m.partId === partId && m.status === "pending")) missions.push({ childId, partId, status: "pending" });
    },
    async confirmMission(childId, partId, at) {
      missions.filter((m) => m.childId === childId && m.partId === partId && m.status === "pending").forEach((m) => Object.assign(m, { status: "confirmed", confirmedAt: at }));
    },
  };
  return { repo, sessions, listens, missions };
}

// ตัวจับเวลาจำลอง: เก็บงานที่ตั้งไว้ แล้วสั่งให้ "ครบเวลา" เองใน test
function fakeTimer() {
  const jobs = new Map<number, { fn: () => void; ms: number }>();
  let next = 1;
  const timer: Timer = {
    set: (fn, ms) => {
      jobs.set(next, { fn, ms });
      return next++;
    },
    clear: (h) => jobs.delete(h as number),
  };
  return { timer, jobs, fireAll: () => [...jobs.values()].forEach((j) => j.fn()) };
}

const cookie = (parentId: number) => `token=${signToken({ id: parentId, role: "parent" })}`;
const part = (partId: number, partNo: number): PartEndedPayload => ({
  storyId: 1,
  partId,
  partNo,
  partCount: 2,
  mission: { id: partId, title: "x", iconUrl: "/i.svg", voiceUrl: "/v.mp3" },
});

describe("รอบการใช้งานจอ (S4-04, S4-05)", () => {
  let server: HttpServer;
  let url: string;
  let clock: Date;
  let db: ReturnType<typeof memorySessions>;
  let timer: ReturnType<typeof fakeTimer>;
  const sockets: Socket[] = [];

  beforeEach(async () => {
    clock = START;
    db = memorySessions();
    timer = fakeTimer();
    server = createServer();
    attachSocket(server, memoryRooms(), () => clock, { sessions: db.repo, timer: timer.timer });
    await new Promise<void>((r) => server.listen(0, r));
    url = `http://localhost:${(server.address() as AddressInfo).port}`;
  });

  afterEach(async () => {
    sockets.splice(0).forEach((s) => s.disconnect());
    await new Promise((r) => server.close(r));
  });

  function open(auth: Record<string, unknown> = {}) {
    const s = connect(url, { auth, transports: ["websocket"], extraHeaders: { cookie: cookie(2) }, reconnection: false });
    sockets.push(s);
    return s;
  }
  const connected = (s: Socket) => new Promise<Socket>((resolve, reject) => {
    s.once("connect", () => resolve(s));
    s.once("connect_error", reject);
  });
  const next = <T>(s: Socket, ev: string) => new Promise<T>((resolve) => s.once(ev, resolve));
  const send = (s: Socket, ev: string, payload: unknown = {}) => s.timeout(2000).emitWithAck(ev, payload) as Promise<CommandAck>;
  const later = (min: number) => (clock = new Date(START.getTime() + min * 60_000));

  async function pair() {
    const kid = await connected(open({ role: "kid", roomCode: "333333" }));
    const phone = await connected(open());
    await phone.timeout(2000).emitWithAck("room:join", { roomCode: "333333" });
    return { kid, phone };
  }

  async function startStory(kid: Socket, phone: Socket) {
    const started = next<SessionStartPayload>(kid, "session:start");
    await send(phone, "story:start", { storyId: 1 });
    return started;
  }

  it("เริ่มนิทานแล้วเริ่มรอบ ทั้งสองจอรู้เวลาสิ้นสุดตามเวลาในโปรไฟล์ (TC-16)", async () => {
    const { kid, phone } = await pair();
    const phoneGot = next<SessionStartPayload>(phone, "session:start");
    const started = await startStory(kid, phone);
    expect(started).toEqual({ endsAt: "2026-12-30T09:20:00.000Z", limitMin: LIMIT_MIN });
    expect(await phoneGot).toEqual(started);
    expect(db.sessions).toHaveLength(1);
    expect([...timer.jobs.values()][0].ms).toBe(LIMIT_MIN * 60_000);

    // เริ่มเรื่องซ้ำในรอบเดียวกัน (เช่น จอเด็กรีเฟรช) ไม่สร้างรอบใหม่
    await send(kid, "story:start", { storyId: 1 });
    expect(db.sessions).toHaveLength(1);
  });

  it("ครบเวลา ทั้งสองจอได้ session:timeout และบันทึกเวลาสิ้นสุดกับสาเหตุ timeout (TC-17)", async () => {
    const { kid, phone } = await pair();
    await startStory(kid, phone);
    const kidGot = next<SessionEndPayload>(kid, "session:timeout");
    const phoneGot = next<SessionEndPayload>(phone, "session:timeout");
    later(LIMIT_MIN);
    timer.fireAll();
    expect(await kidGot).toEqual({ reason: "timeout", minutes: 20, missions: [] });
    expect(await phoneGot).toMatchObject({ reason: "timeout" });
    expect(db.sessions[0]).toMatchObject({ endReason: "timeout", endedAt: clock });
  });

  it("ผู้ปกครองกดจบรอบก่อนครบเวลา บันทึกสาเหตุ parent_end และยกเลิกการนับเวลา (TC-18)", async () => {
    const { kid, phone } = await pair();
    await startStory(kid, phone);
    const kidGot = next<SessionEndPayload>(kid, "session:end");
    later(7);
    expect(await send(phone, "session:end")).toEqual({ ok: true });
    expect(await kidGot).toEqual({ reason: "parent_end", minutes: 7, missions: [] });
    expect(db.sessions[0].endReason).toBe("parent_end");
    expect(timer.jobs.size).toBe(0);
    // จอเด็กกดจบรอบเองไม่ได้
    expect(await send(kid, "session:end")).toMatchObject({ ok: false });
  });

  it("บันทึกตอนที่ฟังและภารกิจ ยืนยันภารกิจตอนสุดท้ายแล้วจบรอบแบบ story_end พร้อมสรุปภารกิจ (TC-19, TC-20)", async () => {
    const { kid, phone } = await pair();
    await startStory(kid, phone);

    await send(kid, "part:start", { storyId: 1, partId: 10 });
    await send(kid, "part:start", { storyId: 1, partId: 10 }); // ส่งซ้ำหลังรีเฟรช ไม่บันทึกซ้ำ
    later(3);
    await send(kid, "part:ended", part(10, 1));
    expect(db.listens).toEqual([{ sessionId: 1, partId: 10, startedAt: START, finishedAt: clock }]);
    expect(db.missions).toEqual([{ childId: 1, partId: 10, status: "pending" }]);

    later(5);
    await send(phone, "mission:confirm", { partId: 10 });
    expect(db.missions[0]).toMatchObject({ status: "confirmed", confirmedAt: clock });
    expect(db.sessions[0].endedAt).toBeUndefined();

    await send(kid, "part:start", { storyId: 1, partId: 11 });
    later(9);
    await send(kid, "part:ended", part(11, 2));
    const ended = next<SessionEndPayload>(phone, "session:end");
    later(10);
    await send(phone, "mission:confirm", { partId: 11 });
    expect(await ended).toEqual({ reason: "story_end", minutes: 10, missions: ["กระโดด", "เก็บของเล่น"] });
    expect(db.sessions[0].endReason).toBe("story_end");
  });

  it("จบรอบแล้ว จอเด็กเริ่มนิทานเองไม่ได้และกลับไปหน้าพัก แต่ผู้ปกครองเริ่มรอบใหม่ได้ (TC-21)", async () => {
    const { kid, phone } = await pair();
    await startStory(kid, phone);
    later(LIMIT_MIN);
    timer.fireAll();
    await next(kid, "session:timeout");

    const again = next<SessionEndPayload>(kid, "session:timeout");
    expect(await send(kid, "story:start", { storyId: 1 })).toMatchObject({ ok: false });
    expect((await again).reason).toBe("timeout");

    // จอเด็กรีเฟรชหน้า: เข้าห้องใหม่แล้วได้หน้าพักทันที
    const kid2 = open({ role: "kid", roomCode: "333333" });
    expect((await next<SessionEndPayload>(kid2, "session:timeout")).reason).toBe("timeout");

    later(60);
    const started = next<SessionStartPayload>(kid2, "session:start");
    expect(await send(phone, "story:start", { storyId: 1 })).toEqual({ ok: true });
    expect((await started).endsAt).toBe("2026-12-30T10:20:00.000Z");
    expect(db.sessions).toHaveLength(2);
  });

  it("มือถือที่เพิ่งเชื่อม (หรือเชื่อมใหม่) ได้เวลาสิ้นสุดของรอบที่กำลังเล่น", async () => {
    const { kid, phone } = await pair();
    await startStory(kid, phone);
    phone.disconnect();
    const phone2 = await connected(open());
    const got = next<SessionStartPayload>(phone2, "session:start");
    await phone2.timeout(2000).emitWithAck("room:join", { roomCode: "333333" });
    expect((await got).endsAt).toBe("2026-12-30T09:20:00.000Z");
  });
});
