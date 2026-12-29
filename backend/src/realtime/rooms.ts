// ตรรกะของห้องที่เชื่อมจอเด็กกับมือถือผู้ปกครอง (S3-01, FR-05)
// เป็นฟังก์ชันล้วน แยกจาก Socket.IO และฐานข้อมูล เพื่อเขียน Unit Test ได้ง่าย
import { randomInt } from "node:crypto";

// รหัสห้องเป็นตัวเลข 6 หลัก ผู้ปกครองพิมพ์บนแป้นตัวเลขของมือถือได้ง่าย
export const ROOM_CODE_LENGTH = 6;
// ห้องรอให้มือถือเข้าได้ 15 นาทีนับจากสร้าง ถ้าเกินต้องสร้างห้องใหม่ (สแกน QR ใหม่)
export const ROOM_JOIN_MINUTES = 15;

export type RoomStatus = "waiting" | "connected" | "closed";
export type RoomRecord = {
  id: number;
  roomCode: string;
  childId: number;
  status: RoomStatus;
  createdAt: Date;
  expiresAt: Date;
};

export function generateRoomCode(random: (max: number) => number = randomInt): string {
  let code = "";
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) code += String(random(10));
  return code;
}

export function roomExpiry(now: Date): Date {
  return new Date(now.getTime() + ROOM_JOIN_MINUTES * 60_000);
}

// รูปแบบรหัสห้องถูกไหม (ตรวจก่อนค้นฐานข้อมูล)
export function isRoomCodeFormat(code: unknown): code is string {
  return typeof code === "string" && new RegExp(`^\\d{${ROOM_CODE_LENGTH}}$`).test(code);
}

export type JoinCheck = "ok" | "not_found" | "expired" | "closed";

// มือถือเข้าห้องนี้ได้ไหม (TC-13, TC-14)
// ห้องที่เชื่อมแล้ว (connected) เข้าซ้ำได้ เพื่อให้มือถือที่หลุดกลับเข้าห้องเดิมได้ (Flow 4)
export function checkJoin(room: RoomRecord | null, now: Date): JoinCheck {
  if (!room) return "not_found";
  if (room.status === "closed") return "closed";
  if (room.status === "waiting" && room.expiresAt.getTime() <= now.getTime()) return "expired";
  return "ok";
}

export const JOIN_ERRORS: Record<Exclude<JoinCheck, "ok">, string> = {
  not_found: "ไม่พบห้องนี้ ตรวจรหัสห้องแล้วลองใหม่ หรือสแกน QR code ใหม่",
  expired: "รหัสห้องหมดอายุแล้ว กรุณาสแกน QR code ใหม่",
  closed: "ห้องนี้ปิดไปแล้ว กรุณาสแกน QR code ใหม่",
};
