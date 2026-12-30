// สถานะของตัวเล่นนิทานบนจอเด็ก (S2-04, FR-03, FR-04)
// เป็นฟังก์ชันล้วน ไม่ยุ่งกับหน้าจอ จึงเขียน Unit Test ได้ง่าย
//
//   playing --(เสียงฉากสุดท้ายของตอนจบ)--> waitingMission --(ผู้ปกครองยืนยันภารกิจ)--> playing ตอนถัดไป
//      |                                                     \--(เป็นตอนสุดท้าย)--> finished
//      \--(ผู้ปกครองกดหยุด)--> paused --(กดเล่นต่อ)--> playing ฉากเดิม

export type PlayerState =
  | { status: "playing"; part: number; scene: number }
  | { status: "paused"; part: number; scene: number }
  | { status: "waitingMission"; part: number }
  | { status: "finished" };

export type PlayerEvent =
  | { type: "SCENE_ENDED" } // เสียงอ่านของฉากปัจจุบันเล่นจบ
  | { type: "UNLOCK" } // ผู้ปกครองยืนยันว่าเด็กทำภารกิจแล้ว (mission:confirm)
  | { type: "PAUSE" } // ผู้ปกครองกดหยุดนิทานชั่วคราว (story:pause)
  | { type: "RESUME" }
  | { type: "RESTART" }; // ผู้ปกครองสั่งเริ่มเรื่องเดิมใหม่หลังจบเรื่อง

// จำนวนฉากในแต่ละตอน เช่น [3, 2, 4] คือ 3 ตอน ตอนแรกมี 3 ฉาก
export type StoryShape = number[];

export function initialState(shape: StoryShape): PlayerState {
  return shape.length === 0 ? { status: "finished" } : { status: "playing", part: 0, scene: 0 };
}

export function playerReducer(shape: StoryShape, state: PlayerState, event: PlayerEvent): PlayerState {
  switch (event.type) {
    case "SCENE_ENDED": {
      if (state.status !== "playing") return state;
      const lastScene = state.scene >= shape[state.part] - 1;
      return lastScene ? { status: "waitingMission", part: state.part } : { ...state, scene: state.scene + 1 };
    }
    case "UNLOCK": {
      // ปลดล็อกได้เฉพาะตอนที่หยุดรอภารกิจ ถ้าสั่งตอนกำลังเล่นจะไม่ข้ามตอน (TC-12)
      if (state.status !== "waitingMission") return state;
      const lastPart = state.part >= shape.length - 1;
      return lastPart ? { status: "finished" } : { status: "playing", part: state.part + 1, scene: 0 };
    }
    case "PAUSE":
      return state.status === "playing" ? { ...state, status: "paused" } : state;
    case "RESUME":
      return state.status === "paused" ? { ...state, status: "playing" } : state;
    case "RESTART":
      return state.status === "finished" ? initialState(shape) : state;
  }
}

// ---------- เล่นต่อจากจุดเดิม (S3-06, Flow 4) ----------
// จอเด็กบันทึกสถานะไว้ในเบราว์เซอร์ เมื่อรีเฟรชหน้าหรือกลับมาเปิดเรื่องเดิมภายในเวลาที่กำหนด จะเล่นต่อจากตอนและฉากเดิม

export const RESUME_WITHIN_MINUTES = 30;

export type SavedProgress = { state: PlayerState; savedAt: number };

// ตรวจข้อมูลที่บันทึกไว้ว่ายังใช้ได้กับนิทานเรื่องนี้ (เผื่อผู้ดูแลแก้ตอนหรือฉากไปแล้ว) คืน null ถ้าใช้ไม่ได้
export function restoreState(shape: StoryShape, saved: unknown, now: number): PlayerState | null {
  if (!saved || typeof saved !== "object") return null;
  const { state, savedAt } = saved as Partial<SavedProgress>;
  if (typeof savedAt !== "number" || now - savedAt > RESUME_WITHIN_MINUTES * 60_000 || now < savedAt) return null;
  if (!state || typeof state !== "object") return null;
  const s = state as Record<string, unknown>;
  const validPart = (p: unknown): p is number => Number.isInteger(p) && (p as number) >= 0 && (p as number) < shape.length;
  switch (s.status) {
    case "playing":
    case "paused": {
      if (!validPart(s.part)) return null;
      const scene = s.scene;
      if (!Number.isInteger(scene) || (scene as number) < 0 || (scene as number) >= shape[s.part]) return null;
      return { status: s.status, part: s.part, scene: scene as number };
    }
    case "waitingMission":
      return validPart(s.part) ? { status: "waitingMission", part: s.part } : null;
    default:
      // จบเรื่องแล้ว หรือข้อมูลผิดรูปแบบ เริ่มเรื่องใหม่
      return null;
  }
}
