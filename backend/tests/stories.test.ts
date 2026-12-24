// ทดสอบ API นิทานสำหรับจอเด็ก (S2-02, S2-03, TC-08)
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { signToken } from "../src/lib/auth.js";
import type { PlayableStory, StoryRepository } from "../src/repositories/stories.js";

const rabbit: PlayableStory = {
  id: 1,
  title: "กระต่ายหาแครอท",
  coverUrl: "/uploads/cover.png",
  ageRangeId: 1,
  parts: [
    {
      id: 10,
      orderNo: 1,
      title: "เช้าวันใหม่",
      mission: { id: 1, title: "กระโดด 5 ครั้ง", voiceUrl: "/media/m1.mp3", iconUrl: "/media/m1.svg", estMinutes: 1 },
      scenes: [{ id: 100, partId: 10, orderNo: 1, imageUrl: "/uploads/s1.png", audioUrl: "/uploads/s1.mp3", narration: "กระต่ายตื่นนอน" }],
    },
  ],
};

// จำลอง: เรื่องที่ 1 เผยแพร่แล้วและเป็นของระบบ เรื่องอื่นถือว่าไม่เห็น (ฉบับร่างหรือของครอบครัวอื่น)
const repo = {
  async listPublished() {
    return [{ id: 1, title: rabbit.title, coverUrl: rabbit.coverUrl, ageRangeId: 1, partCount: 1 }];
  },
  async getPlayable(id: number) {
    return id === 1 ? rabbit : null;
  },
} as unknown as StoryRepository;

const app = createApp({ stories: repo });
const PARENT = `token=${signToken({ id: 2, role: "parent" })}`;

describe("GET /api/stories", () => {
  it("ต้องเข้าสู่ระบบก่อน", async () => {
    expect((await request(app).get("/api/stories")).status).toBe(401);
  });

  it("ส่งรายการนิทานที่เผยแพร่แล้วพร้อมภาพปก", async () => {
    const res = await request(app).get("/api/stories").set("Cookie", PARENT);
    expect(res.status).toBe(200);
    expect(res.body.stories[0]).toMatchObject({ title: "กระต่ายหาแครอท", coverUrl: "/uploads/cover.png", partCount: 1 });
  });
});

describe("GET /api/stories/:id", () => {
  it("ส่งนิทานพร้อมตอน ฉาก และภารกิจท้ายตอน", async () => {
    const res = await request(app).get("/api/stories/1").set("Cookie", PARENT);
    expect(res.status).toBe(200);
    expect(res.body.story.parts[0].scenes[0].audioUrl).toBe("/uploads/s1.mp3");
    expect(res.body.story.parts[0].mission.title).toBe("กระโดด 5 ครั้ง");
  });

  it("นิทานที่ยังไม่เผยแพร่หรือไม่มีอยู่ได้ 404", async () => {
    expect((await request(app).get("/api/stories/2").set("Cookie", PARENT)).status).toBe(404);
    expect((await request(app).get("/api/stories/abc").set("Cookie", PARENT)).status).toBe(404);
  });
});
