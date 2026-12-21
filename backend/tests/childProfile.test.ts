import { describe, expect, it } from "vitest";
import { childProfileSchema } from "../src/validation/childProfile.js";

const valid = { nickname: "น้องมะลิ", avatar: "rabbit", ageRangeId: 2, sessionLimitMin: 20 };

describe("childProfileSchema", () => {
  it("รับข้อมูลที่ถูกต้อง", () => {
    expect(childProfileSchema.safeParse(valid).success).toBe(true);
  });
  it("ไม่รับตัวละครที่ไม่อยู่ในชุดของระบบ (TC-31)", () => {
    expect(childProfileSchema.safeParse({ ...valid, avatar: "dragon" }).success).toBe(false);
  });
  it("ไม่รับรูปภาพแทนตัวละคร (TC-31)", () => {
    expect(childProfileSchema.safeParse({ ...valid, avatar: "data:image/png;base64,AAAA" }).success).toBe(false);
  });
  it("เวลาใช้จอต่อรอบต้องอยู่ระหว่าง 10–60 นาที", () => {
    expect(childProfileSchema.safeParse({ ...valid, sessionLimitMin: 5 }).success).toBe(false);
    expect(childProfileSchema.safeParse({ ...valid, sessionLimitMin: 61 }).success).toBe(false);
  });
  it("ชื่อเล่นว่างไม่ได้", () => {
    expect(childProfileSchema.safeParse({ ...valid, nickname: "  " }).success).toBe(false);
  });
});
