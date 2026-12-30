// ทดสอบห้องเชื่อมจอเด็กกับมือถือ (S3-01, FR-05, TC-13, TC-14)
import { createServer, type Server as HttpServer } from "node:http";
import type { AddressInfo } from "node:net";
import request from "supertest";
import { io as connect, type Socket } from "socket.io-client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { signToken } from "../src/lib/auth.js";
import { checkJoin, generateRoomCode, isRoomCodeFormat, ROOM_JOIN_MINUTES, type RoomRecord } from "../src/realtime/rooms.js";
import { attachSocket, type CommandAck, type JoinAck, type PartEndedPayload } from "../src/realtime/socket.js";
import type { ChildRepository } from "../src/repositories/children.js";
import type { RoomRepository } from "../src/repositories/rooms.js";

const NOW = new Date("2026-12-28T09:00:00Z");
const minutes = (m: number) => new Date(NOW.getTime() + m * 60_000);

// ข้อมูลจำลอง: ผู้ปกครอง 2 (ลูก id 1) และผู้ปกครอง 3 (ลูก id 2)
function memoryRooms() {
  const rows: RoomRecord[] = [];
  const parentOfChild: Record<number, number> = { 1: 2, 2: 3 };
  const repo: RoomRepository = {
    async create(d) {
      if (rows.some((r) => r.roomCode === d.roomCode)) return null;
      const row: RoomRecord = { id: rows.length + 1, status: "waiting", createdAt: NOW, ...d };
      rows.push(row);
      return row;
    },
    async findByCode(code) {
      const r = rows.find((x) => x.roomCode === code);
      return r ? { ...r, parentId: parentOfChild[r.childId] } : null;
    },
    async setStatus(id, status) {
      rows.find((r) => r.id === id)!.status = status;
    },
    async listWaitingByParent(parentId, now) {
      return rows
        .filter((r) => parentOfChild[r.childId] === parentId && r.status === "waiting" && r.expiresAt > now)
        .map((r) => ({ roomCode: r.roomCode, childId: r.childId, nickname: "น้องมะลิ", avatar: "rabbit", expiresAt: r.expiresAt }));
    },
  };
  return { rows, repo };
}

const children = {
  async findById(id: number) {
    const map: Record<number, number> = { 1: 2, 2: 3 };
    return map[id] ? { id, parentId: map[id], nickname: "x", avatar: "rabbit", ageRangeId: 1, sessionLimitMin: 20 } : null;
  },
} as unknown as ChildRepository;

const cookie = (parentId: number) => `token=${signToken({ id: parentId, role: "parent" })}`;

describe("ตรรกะห้อง", () => {
  it("รหัสห้องเป็นตัวเลข 6 หลัก", () => {
    const code = generateRoomCode();
    expect(code).toMatch(/^\d{6}$/);
    expect(generateRoomCode(() => 7)).toBe("777777");
    expect(isRoomCodeFormat("123456")).toBe(true);
    expect(isRoomCodeFormat("12345")).toBe(false);
    expect(isRoomCodeFormat("12a456")).toBe(false);
    expect(isRoomCodeFormat(123456)).toBe(false);
  });

  it("ตรวจว่าเข้าห้องได้ไหม: ไม่มีห้อง หมดอายุ ปิดแล้ว (TC-14)", () => {
    const room: RoomRecord = { id: 1, roomCode: "123456", childId: 1, status: "waiting", createdAt: NOW, expiresAt: minutes(ROOM_JOIN_MINUTES) };
    expect(checkJoin(null, NOW)).toBe("not_found");
    expect(checkJoin(room, minutes(5))).toBe("ok");
    expect(checkJoin(room, minutes(ROOM_JOIN_MINUTES))).toBe("expired");
    expect(checkJoin({ ...room, status: "closed" }, minutes(1))).toBe("closed");
  });

  it("ห้องที่เชื่อมแล้ว มือถือเข้าซ้ำได้แม้เลยเวลารอเข้าห้อง (เชื่อมใหม่หลังหลุด)", () => {
    const room: RoomRecord = { id: 1, roomCode: "123456", childId: 1, status: "connected", createdAt: NOW, expiresAt: minutes(15) };
    expect(checkJoin(room, minutes(60))).toBe("ok");
  });
});

describe("POST /api/rooms", () => {
  let db: ReturnType<typeof memoryRooms>;
  let app: ReturnType<typeof createApp>;
  beforeEach(() => {
    db = memoryRooms();
    app = createApp({ rooms: db.repo, children, now: () => NOW });
  });

  it("จอเด็กสร้างห้องให้ลูกตัวเองได้ บันทึกลงตาราง rooms (Flow 1 ข้อ 2)", async () => {
    const res = await request(app).post("/api/rooms").set("Cookie", cookie(2)).send({ childId: 1 });
    expect(res.status).toBe(201);
    expect(res.body.room.roomCode).toMatch(/^\d{6}$/);
    expect(res.body.room.status).toBe("waiting");
    expect(new Date(res.body.room.expiresAt).getTime()).toBe(minutes(ROOM_JOIN_MINUTES).getTime());
    expect(db.rows).toHaveLength(1);
  });

  it("มือถือเห็นเฉพาะจอที่รอเชื่อมต่อของบัญชีตัวเอง (เลือกจอโดยไม่ต้องพิมพ์รหัส)", async () => {
    await request(app).post("/api/rooms").set("Cookie", cookie(2)).send({ childId: 1 });
    await request(app).post("/api/rooms").set("Cookie", cookie(3)).send({ childId: 2 });

    const mine = await request(app).get("/api/rooms").set("Cookie", cookie(2));
    expect(mine.status).toBe(200);
    expect(mine.body.rooms).toHaveLength(1);
    expect(mine.body.rooms[0]).toMatchObject({ childId: 1, nickname: "น้องมะลิ" });
  });

  it("ไม่เข้าสู่ระบบได้ 401 ลูกของคนอื่นได้ 403 ไม่มีโปรไฟล์ได้ 404 ข้อมูลผิดได้ 400", async () => {
    expect((await request(app).post("/api/rooms").send({ childId: 1 })).status).toBe(401);
    expect((await request(app).post("/api/rooms").set("Cookie", cookie(2)).send({ childId: 2 })).status).toBe(403);
    expect((await request(app).post("/api/rooms").set("Cookie", cookie(2)).send({ childId: 9 })).status).toBe(404);
    expect((await request(app).post("/api/rooms").set("Cookie", cookie(2)).send({ childId: "1" })).status).toBe(400);
    expect(db.rows).toHaveLength(0);
  });
});

describe("Socket.IO room:join", () => {
  let server: HttpServer;
  let url: string;
  let db: ReturnType<typeof memoryRooms>;
  let clock = NOW;
  const sockets: Socket[] = [];

  beforeEach(async () => {
    db = memoryRooms();
    clock = NOW;
    await db.repo.create({ roomCode: "111111", childId: 1, expiresAt: minutes(ROOM_JOIN_MINUTES) });
    server = createServer();
    attachSocket(server, db.repo, () => clock);
    await new Promise<void>((r) => server.listen(0, r));
    url = `http://localhost:${(server.address() as AddressInfo).port}`;
  });

  afterEach(async () => {
    sockets.splice(0).forEach((s) => s.disconnect());
    await new Promise((r) => server.close(r));
  });

  function client(parentId: number | null, auth: Record<string, unknown> = {}) {
    const s = connect(url, {
      auth,
      transports: ["websocket"],
      extraHeaders: parentId ? { cookie: cookie(parentId) } : {},
      reconnection: false,
    });
    sockets.push(s);
    return s;
  }
  const join = (s: Socket, roomCode: string) => s.timeout(2000).emitWithAck("room:join", { roomCode }) as Promise<JoinAck>;
  const connected = (s: Socket) => new Promise<void>((resolve, reject) => {
    s.once("connect", () => resolve());
    s.once("connect_error", reject);
  });

  it("ไม่ได้เข้าสู่ระบบ เชื่อม Socket.IO ไม่ได้", async () => {
    const s = client(null);
    await expect(connected(s)).rejects.toThrow("unauthorized");
  });

  it("มือถือเข้าห้องด้วยรหัสที่ถูกต้อง แล้วจอเด็กได้รับแจ้งว่าเชื่อมต่อแล้ว (TC-13)", async () => {
    const kid = client(2, { role: "kid", roomCode: "111111" });
    await connected(kid);
    const kidNotified = new Promise((resolve) => kid.once("room:join", resolve));

    const phone = client(2);
    await connected(phone);
    const ack = await join(phone, "111111");

    expect(ack).toEqual({ ok: true, roomCode: "111111", childId: 1 });
    expect(await kidNotified).toEqual({ roomCode: "111111", connected: true });
    expect(db.rows[0].status).toBe("connected");
  });

  it("รหัสผิดหรือหมดอายุ เข้าห้องไม่ได้และได้ข้อความให้สแกนใหม่ (TC-14)", async () => {
    const phone = client(2);
    await connected(phone);

    const wrong = await join(phone, "999999");
    expect(wrong).toMatchObject({ ok: false });
    expect((wrong as { error: string }).error).toContain("สแกน QR code ใหม่");

    clock = minutes(ROOM_JOIN_MINUTES + 1);
    const expired = await join(phone, "111111");
    expect((expired as { error: string }).error).toContain("หมดอายุ");
    expect(db.rows[0].status).toBe("waiting");
  });

  it("ผู้ปกครองครอบครัวอื่นเข้าห้องไม่ได้ แม้รู้รหัสห้อง", async () => {
    const other = client(3);
    await connected(other);
    const ack = await join(other, "111111");
    expect(ack.ok).toBe(false);
    expect(db.rows[0].status).toBe("waiting");
  });
});

describe("คำสั่งระหว่างจอเด็กกับมือถือ (S3-04, S3-05)", () => {
  let server: HttpServer;
  let url: string;
  const sockets: Socket[] = [];

  beforeEach(async () => {
    const db = memoryRooms();
    await db.repo.create({ roomCode: "222222", childId: 1, expiresAt: minutes(ROOM_JOIN_MINUTES) });
    server = createServer();
    attachSocket(server, db.repo, () => NOW);
    await new Promise<void>((r) => server.listen(0, r));
    url = `http://localhost:${(server.address() as AddressInfo).port}`;
  });

  afterEach(async () => {
    sockets.splice(0).forEach((s) => s.disconnect());
    await new Promise((r) => server.close(r));
  });

  // เปิดการเชื่อมต่อใหม่ของผู้ปกครอง id 2 (ลูก id 1 เป็นของผู้ปกครองคนนี้)
  function socketOf(auth: Record<string, unknown>) {
    const s = connect(url, { auth, transports: ["websocket"], extraHeaders: { cookie: cookie(2) }, reconnection: false });
    sockets.push(s);
    return s;
  }
  function open(auth: Record<string, unknown>) {
    const s = socketOf(auth);
    return new Promise<Socket>((resolve, reject) => {
      s.once("connect", () => resolve(s));
      s.once("connect_error", reject);
    });
  }

  async function pair() {
    const kid = await open({ role: "kid", roomCode: "222222" });
    const phone = await open({});
    await phone.timeout(2000).emitWithAck("room:join", { roomCode: "222222" });
    return { kid, phone };
  }
  const next = <T>(s: Socket, ev: string) => new Promise<T>((resolve) => s.once(ev, resolve));
  const send = (s: Socket, ev: string, payload: unknown) => s.timeout(2000).emitWithAck(ev, payload) as Promise<CommandAck>;

  const ended: PartEndedPayload = {
    storyId: 1,
    partId: 10,
    partNo: 1,
    partCount: 3,
    mission: { id: 1, title: "กระโดด 5 ครั้ง", iconUrl: "/media/missions/jump.svg", voiceUrl: "/media/missions/jump.mp3" },
  };

  it("มือถือเริ่มนิทาน แล้วทั้งสองจอได้รับ story:start (TC-15)", async () => {
    const { kid, phone } = await pair();
    const kidGot = next(kid, "story:start");
    const phoneGot = next(phone, "story:start");
    expect(await send(phone, "story:start", { storyId: 1 })).toEqual({ ok: true });
    expect(await kidGot).toEqual({ storyId: 1 });
    expect(await phoneGot).toEqual({ storyId: 1 });
  });

  it("จอเด็กแจ้งจบตอน มือถือได้รับภารกิจ แล้วยืนยันภารกิจกลับไปที่จอเด็ก (TC-15)", async () => {
    const { kid, phone } = await pair();
    const phoneGot = next<PartEndedPayload>(phone, "part:ended");
    await send(kid, "part:ended", ended);
    expect((await phoneGot).mission.title).toBe("กระโดด 5 ครั้ง");

    const kidGot = next(kid, "mission:confirm");
    expect(await send(phone, "mission:confirm", { partId: 10 })).toEqual({ ok: true });
    expect(await kidGot).toEqual({ partId: 10 });
  });

  it("มือถือสั่งหยุดและเล่นต่อได้ (TC-27)", async () => {
    const { kid, phone } = await pair();
    const kidGot = next(kid, "story:pause");
    await send(phone, "story:pause", { paused: true });
    expect(await kidGot).toEqual({ paused: true });
  });

  it("จอเด็กส่งคำสั่งยืนยันภารกิจเองไม่ได้ มือถือแจ้งจบตอนแทนจอเด็กไม่ได้", async () => {
    const { kid, phone } = await pair();
    expect(await send(kid, "mission:confirm", { partId: 10 })).toMatchObject({ ok: false, error: "ไม่มีสิทธิ์ส่งคำสั่งนี้" });
    expect(await send(kid, "story:pause", { paused: true })).toMatchObject({ ok: false });
    expect(await send(phone, "part:ended", ended)).toMatchObject({ ok: false });
  });

  it("ข้อมูลผิดรูปแบบหรือยังไม่ได้เข้าห้อง คำสั่งถูกปฏิเสธ", async () => {
    const { phone } = await pair();
    expect(await send(phone, "mission:confirm", { partId: "x" })).toMatchObject({ ok: false, error: "ข้อมูลไม่ถูกต้อง" });

    const stranger = connect(url, { transports: ["websocket"], extraHeaders: { cookie: cookie(2) }, reconnection: false });
    sockets.push(stranger);
    await new Promise((r) => stranger.once("connect", r));
    expect(await send(stranger, "story:start", { storyId: 1 })).toMatchObject({ ok: false, error: "ยังไม่ได้เชื่อมต่อกับจอ" });
  });

  // ---------- S3-06 หลุดการเชื่อมต่อแล้วเชื่อมใหม่ (Flow 4) ----------
  it("จอเด็กหลุด มือถือได้รับแจ้ง และเมื่อจอเด็กกลับเข้าห้อง ทั้งสองฝั่งเชื่อมกันต่อได้", async () => {
    const { kid, phone } = await pair();
    const phoneLeft = next(phone, "room:leave");
    kid.disconnect();
    expect(await phoneLeft).toEqual({ role: "kid" });

    // จอเด็กรีเฟรชหน้า แล้วเชื่อมด้วยรหัสห้องเดิม
    const phoneJoined = next(phone, "room:join");
    const kid2 = socketOf({ role: "kid", roomCode: "222222" });
    const kidJoined = next(kid2, "room:join");
    expect(await kidJoined).toEqual({ roomCode: "222222", connected: true });
    expect(await phoneJoined).toEqual({ roomCode: "222222", connected: true });

    // จอเด็กส่งสถานะล่าสุด (รอภารกิจ) ให้มือถือได้ตามเดิม
    const phoneGot = next<PartEndedPayload>(phone, "part:ended");
    expect(await send(kid2, "part:ended", ended)).toEqual({ ok: true });
    expect((await phoneGot).partId).toBe(10);
  });

  it("มือถือหลุด จอเด็กได้รับแจ้ง และมือถือกลับเข้าห้องเดิมได้", async () => {
    const { kid, phone } = await pair();
    const kidLeft = next(kid, "room:leave");
    phone.disconnect();
    expect(await kidLeft).toEqual({ role: "parent" });

    const kidJoined = next(kid, "room:join");
    const phone2 = await open({});
    expect(await phone2.timeout(2000).emitWithAck("room:join", { roomCode: "222222" })).toMatchObject({ ok: true });
    await kidJoined;
    const kidGot = next(kid, "mission:confirm");
    await send(phone2, "mission:confirm", { partId: 10 });
    expect(await kidGot).toEqual({ partId: 10 });
  });

  it("จอเด็กที่ยังไม่มีมือถือเชื่อมอยู่ กลับเข้าห้องแล้วไม่ได้รับแจ้งว่าเชื่อมต่อแล้ว", async () => {
    const kid = socketOf({ role: "kid", roomCode: "222222" });
    let joined = false;
    kid.on("room:join", () => (joined = true));
    await new Promise((r) => kid.once("connect", r));
    await new Promise((r) => setTimeout(r, 100));
    expect(joined).toBe(false);
  });
});
