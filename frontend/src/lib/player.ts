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
  | { type: "RESUME" };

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
  }
}
