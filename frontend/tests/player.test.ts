// ทดสอบสถานะตัวเล่นนิทาน (S2-04, TC-10, TC-12, TC-27, TC-29)
import { describe, expect, it } from "vitest";
import {
  initialState,
  playerReducer,
  restoreState,
  RESUME_WITHIN_MINUTES,
  type PlayerEvent,
  type PlayerState,
  type StoryShape,
} from "../src/lib/player";

// นิทาน 2 ตอน: ตอนแรก 3 ฉาก ตอนที่สอง 1 ฉาก
const shape: StoryShape = [3, 1];
const run = (events: PlayerEvent["type"][], from: PlayerState = initialState(shape)) =>
  events.reduce((s, type) => playerReducer(shape, s, { type } as PlayerEvent), from);

describe("ตัวเล่นนิทาน", () => {
  it("เริ่มที่ตอนแรก ฉากแรก", () => {
    expect(initialState(shape)).toEqual({ status: "playing", part: 0, scene: 0 });
  });

  it("เสียงฉากจบแล้วไปฉากถัดไปตามลำดับ (TC-29)", () => {
    expect(run(["SCENE_ENDED"])).toEqual({ status: "playing", part: 0, scene: 1 });
    expect(run(["SCENE_ENDED", "SCENE_ENDED"])).toEqual({ status: "playing", part: 0, scene: 2 });
  });

  it("จบฉากสุดท้ายของตอนแล้วเปลี่ยนเป็นหยุดรอภารกิจ (TC-10)", () => {
    expect(run(["SCENE_ENDED", "SCENE_ENDED", "SCENE_ENDED"])).toEqual({ status: "waitingMission", part: 0 });
  });

  it("ระหว่างรอภารกิจ เสียงจบซ้ำไม่ทำให้เล่นต่อเอง", () => {
    const waiting: PlayerState = { status: "waitingMission", part: 0 };
    expect(playerReducer(shape, waiting, { type: "SCENE_ENDED" })).toBe(waiting);
  });

  it("ยืนยันภารกิจแล้วเล่นตอนถัดไปตั้งแต่ฉากแรก", () => {
    expect(run(["UNLOCK"], { status: "waitingMission", part: 0 })).toEqual({ status: "playing", part: 1, scene: 0 });
  });

  it("สั่งปลดล็อกขณะนิทานยังเล่นอยู่ สถานะไม่เปลี่ยนและไม่ข้ามตอน (TC-12)", () => {
    const playing: PlayerState = { status: "playing", part: 0, scene: 1 };
    expect(playerReducer(shape, playing, { type: "UNLOCK" })).toBe(playing);
  });

  it("ยืนยันภารกิจของตอนสุดท้ายแล้วจบเรื่อง", () => {
    expect(run(["SCENE_ENDED", "SCENE_ENDED", "SCENE_ENDED", "UNLOCK", "SCENE_ENDED", "UNLOCK"])).toEqual({ status: "finished" });
  });

  it("หยุดชั่วคราวแล้วค้างที่ฉากเดิม เล่นต่อจากฉากเดิม (TC-27)", () => {
    const paused = run(["SCENE_ENDED", "PAUSE"]);
    expect(paused).toEqual({ status: "paused", part: 0, scene: 1 });
    expect(playerReducer(shape, paused, { type: "SCENE_ENDED" })).toBe(paused);
    expect(playerReducer(shape, paused, { type: "UNLOCK" })).toBe(paused);
    expect(playerReducer(shape, paused, { type: "RESUME" })).toEqual({ status: "playing", part: 0, scene: 1 });
  });

  it("กดหยุดตอนรอภารกิจหรือจบแล้วไม่มีผล", () => {
    const waiting: PlayerState = { status: "waitingMission", part: 0 };
    expect(playerReducer(shape, waiting, { type: "PAUSE" })).toBe(waiting);
    expect(playerReducer(shape, { status: "finished" }, { type: "RESUME" })).toEqual({ status: "finished" });
  });

  it("นิทานที่ไม่มีตอนถือว่าจบทันที", () => {
    expect(initialState([])).toEqual({ status: "finished" });
  });
});

describe("เริ่มเรื่องเดิมใหม่ และเล่นต่อจากจุดเดิม (S3-06)", () => {
  const NOW = 1_000_000_000;
  const saved = (state: unknown, minutesAgo = 1) => ({ state, savedAt: NOW - minutesAgo * 60_000 });

  it("จบเรื่องแล้ว ผู้ปกครองสั่งเริ่มใหม่ได้ ระหว่างเล่นสั่งไม่มีผล", () => {
    expect(playerReducer(shape, { status: "finished" }, { type: "RESTART" })).toEqual(initialState(shape));
    const playing: PlayerState = { status: "playing", part: 1, scene: 0 };
    expect(playerReducer(shape, playing, { type: "RESTART" })).toBe(playing);
  });

  it("รีเฟรชหน้าแล้วกลับไปตอนและฉากเดิม รวมถึงหน้ารอภารกิจและสถานะหยุด", () => {
    expect(restoreState(shape, saved({ status: "playing", part: 0, scene: 2 }), NOW)).toEqual({ status: "playing", part: 0, scene: 2 });
    expect(restoreState(shape, saved({ status: "waitingMission", part: 1 }), NOW)).toEqual({ status: "waitingMission", part: 1 });
    expect(restoreState(shape, saved({ status: "paused", part: 0, scene: 1 }), NOW)).toEqual({ status: "paused", part: 0, scene: 1 });
  });

  it("บันทึกไว้นานเกินกำหนด หรือจบเรื่องไปแล้ว เริ่มเรื่องใหม่", () => {
    expect(restoreState(shape, saved({ status: "playing", part: 0, scene: 1 }, RESUME_WITHIN_MINUTES + 1), NOW)).toBeNull();
    expect(restoreState(shape, saved({ status: "finished" }), NOW)).toBeNull();
  });

  it("ข้อมูลไม่ตรงกับนิทาน (ตอนหรือฉากเกิน) หรือผิดรูปแบบ ไม่นำมาใช้", () => {
    expect(restoreState(shape, saved({ status: "playing", part: 2, scene: 0 }), NOW)).toBeNull();
    expect(restoreState(shape, saved({ status: "playing", part: 1, scene: 1 }), NOW)).toBeNull();
    expect(restoreState(shape, saved({ status: "waitingMission", part: -1 }), NOW)).toBeNull();
    expect(restoreState(shape, null, NOW)).toBeNull();
    expect(restoreState(shape, { state: { status: "playing", part: 0, scene: 0 } }, NOW)).toBeNull();
  });
});
