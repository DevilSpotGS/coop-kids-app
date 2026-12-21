import { describe, expect, it } from "vitest";
import { isTimeUp, minutesUsed, remainingMs } from "../src/lib/sessionTime.js";

const start = new Date("2026-12-16T09:00:00Z");
const at = (min: number) => new Date(start.getTime() + min * 60_000);

describe("minutesUsed", () => {
  it("นับนาทีเต็มระหว่างเวลาเริ่มและเวลาจบ", () => {
    expect(minutesUsed(start, at(12.9))).toBe(12);
  });
  it("ถ้ายังไม่จบรอบ ใช้เวลาปัจจุบันแทน", () => {
    expect(minutesUsed(start, null, at(5))).toBe(5);
  });
  it("เวลาจบก่อนเวลาเริ่มได้ 0", () => {
    expect(minutesUsed(start, at(-1))).toBe(0);
  });
});

describe("remainingMs และ isTimeUp", () => {
  it("ตั้ง 20 นาที ผ่านไป 15 นาที เหลือ 5 นาที", () => {
    expect(remainingMs(start, 20, at(15))).toBe(5 * 60_000);
    expect(isTimeUp(start, 20, at(15))).toBe(false);
  });
  it("ครบเวลาพอดีถือว่าหมดเวลา (TC-17)", () => {
    expect(isTimeUp(start, 10, at(10))).toBe(true);
  });
  it("นับเวลาต่อแม้ช่วงที่กดหยุดชั่วคราว (TC-27)", () => {
    // เล่น 8 นาที กดหยุด 5 นาที แล้วเล่นต่อ: เวลาจริงผ่านไป 13 นาที
    expect(remainingMs(start, 20, at(13))).toBe(7 * 60_000);
  });
});
