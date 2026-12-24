// ทดสอบ API จัดการนิทาน ตอน ฉาก และอัปโหลดไฟล์ (S1-05, FR-10, FR-11) ด้วยข้อมูลจำลอง
import { rmSync } from "node:fs";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { signToken } from "../src/lib/auth.js";
import type { PartRecord, SceneRecord, StoryRecord, StoryRepository } from "../src/repositories/stories.js";

function memoryStories() {
  const stories: StoryRecord[] = [];
  const parts: PartRecord[] = [];
  const scenes: SceneRecord[] = [];
  const ids = { story: 1, part: 1, scene: 1 };
  const nextOrder = (list: { orderNo: number }[]) => Math.max(0, ...list.map((x) => x.orderNo)) + 1;

  const repo: StoryRepository = {
    async listSystemStories() {
      return stories.filter((s) => s.ownerParentId === null).map((s) => ({ ...s, partCount: parts.filter((p) => p.storyId === s.id).length }));
    },
    async getStory(id) {
      const s = stories.find((x) => x.id === id);
      if (!s) return null;
      const ps = parts
        .filter((p) => p.storyId === id)
        .sort((a, b) => a.orderNo - b.orderNo)
        .map((p) => ({ ...p, scenes: scenes.filter((c) => c.partId === p.id).sort((a, b) => a.orderNo - b.orderNo) }));
      return { ...s, parts: ps };
    },
    async createStory(d) {
      const s = { id: ids.story++, ownerParentId: null, ...d };
      stories.push(s);
      return s;
    },
    async updateStory(id, d) {
      return Object.assign(stories.find((s) => s.id === id)!, d);
    },
    async deleteStory(id) {
      stories.splice(stories.findIndex((s) => s.id === id), 1);
    },
    async getPart(id) {
      return parts.find((p) => p.id === id) ?? null;
    },
    async addPart(storyId, d) {
      const p = { id: ids.part++, storyId, orderNo: nextOrder(parts.filter((x) => x.storyId === storyId)), ...d };
      parts.push(p);
      return p;
    },
    async updatePart(id, d) {
      return Object.assign(parts.find((p) => p.id === id)!, d);
    },
    async deletePart(id) {
      parts.splice(parts.findIndex((p) => p.id === id), 1);
    },
    async getScene(id) {
      return scenes.find((c) => c.id === id) ?? null;
    },
    async addScene(partId, d) {
      const c = { id: ids.scene++, partId, orderNo: nextOrder(scenes.filter((x) => x.partId === partId)), ...d, narration: d.narration ?? null };
      scenes.push(c);
      return c;
    },
    async updateScene(id, d) {
      return Object.assign(scenes.find((c) => c.id === id)!, { ...d, narration: d.narration ?? null });
    },
    async deleteScene(id) {
      scenes.splice(scenes.findIndex((c) => c.id === id), 1);
    },
    async listPublished() {
      return [];
    },
    async getPlayable() {
      return null;
    },
    async listMissions() {
      return [{ id: 1, title: "กระโดดเหมือนกระต่าย 5 ครั้ง", categoryId: 1, categoryName: "ขยับร่างกาย", estMinutes: 1 }];
    },
    async missionExists(id) {
      return id === 1;
    },
    async ageRangeExists(id) {
      return id === 1;
    },
  };
  return { repo, stories, parts, scenes };
}

const ADMIN = `token=${signToken({ id: 1, role: "admin" })}`;
const PARENT = `token=${signToken({ id: 2, role: "parent" })}`;
const story = { title: "กระต่ายหาแครอท", coverUrl: "/uploads/cover.png", ageRangeId: 1 };
const scene = { imageUrl: "/uploads/s1.png", audioUrl: "/uploads/s1.mp3", narration: "กระต่ายตื่นนอน" };

let db: ReturnType<typeof memoryStories>;
let app: ReturnType<typeof createApp>;

beforeEach(() => {
  db = memoryStories();
  app = createApp({ stories: db.repo });
});

afterAll(() => rmSync("uploads-test", { recursive: true, force: true }));

describe("สิทธิ์การเข้าถึง", () => {
  it("ยังไม่เข้าสู่ระบบได้ 401 ผู้ปกครองได้ 403", async () => {
    expect((await request(app).get("/api/admin/stories")).status).toBe(401);
    expect((await request(app).get("/api/admin/stories").set("Cookie", PARENT)).status).toBe(403);
    expect((await request(app).post("/api/uploads").set("Cookie", PARENT)).status).toBe(403);
  });
});

describe("นิทาน ตอน และฉาก (TC-22)", () => {
  it("สร้างนิทาน เพิ่มตอนเรียงลำดับ เพิ่มฉาก แล้วดูรายละเอียดได้ครบ", async () => {
    const s = await request(app).post("/api/admin/stories").set("Cookie", ADMIN).send(story);
    expect(s.status).toBe(201);
    expect(s.body.story.status).toBe("draft");
    const id = s.body.story.id;

    const p1 = await request(app).post(`/api/admin/stories/${id}/parts`).set("Cookie", ADMIN).send({ title: "ตอนที่ 1", missionId: 1 });
    const p2 = await request(app).post(`/api/admin/stories/${id}/parts`).set("Cookie", ADMIN).send({ title: "ตอนที่ 2", missionId: 1 });
    expect(p1.status).toBe(201);
    expect([p1.body.part.orderNo, p2.body.part.orderNo]).toEqual([1, 2]);

    const c = await request(app).post(`/api/admin/parts/${p1.body.part.id}/scenes`).set("Cookie", ADMIN).send(scene);
    expect(c.status).toBe(201);
    expect(c.body.scene.orderNo).toBe(1);

    const detail = await request(app).get(`/api/admin/stories/${id}`).set("Cookie", ADMIN);
    expect(detail.body.story.parts).toHaveLength(2);
    expect(detail.body.story.parts[0].scenes[0].narration).toBe("กระต่ายตื่นนอน");

    const list = await request(app).get("/api/admin/stories").set("Cookie", ADMIN);
    expect(list.body.stories[0].partCount).toBe(2);
  });

  it("ข้อมูลผิดได้ 400: ไม่มีชื่อ ที่อยู่ไฟล์แปลก ช่วงอายุหรือภารกิจไม่มีจริง", async () => {
    expect((await request(app).post("/api/admin/stories").set("Cookie", ADMIN).send({ ...story, title: "" })).status).toBe(400);
    expect((await request(app).post("/api/admin/stories").set("Cookie", ADMIN).send({ ...story, coverUrl: "javascript:alert(1)" })).status).toBe(400);
    expect((await request(app).post("/api/admin/stories").set("Cookie", ADMIN).send({ ...story, ageRangeId: 9 })).status).toBe(400);

    const s = await request(app).post("/api/admin/stories").set("Cookie", ADMIN).send(story);
    const bad = await request(app).post(`/api/admin/stories/${s.body.story.id}/parts`).set("Cookie", ADMIN).send({ title: "ตอนที่ 1", missionId: 99 });
    expect(bad.status).toBe(400);
    expect(bad.body.details).toContain("ไม่พบภารกิจที่เลือก");
  });

  it("เผยแพร่ได้เมื่อทุกตอนมีฉากแล้วเท่านั้น", async () => {
    const s = await request(app).post("/api/admin/stories").set("Cookie", ADMIN).send(story);
    const id = s.body.story.id;
    const publish = () => request(app).put(`/api/admin/stories/${id}`).set("Cookie", ADMIN).send({ ...story, status: "published" });

    expect((await publish()).status).toBe(400); // ยังไม่มีตอน
    const p = await request(app).post(`/api/admin/stories/${id}/parts`).set("Cookie", ADMIN).send({ title: "ตอนที่ 1", missionId: 1 });
    expect((await publish()).status).toBe(400); // ตอนยังไม่มีฉาก
    await request(app).post(`/api/admin/parts/${p.body.part.id}/scenes`).set("Cookie", ADMIN).send(scene);
    const ok = await publish();
    expect(ok.status).toBe(200);
    expect(ok.body.story.status).toBe("published");
  });

  it("แก้ไขและลบตอนกับฉากได้ ไม่มีอยู่ได้ 404", async () => {
    const s = await request(app).post("/api/admin/stories").set("Cookie", ADMIN).send(story);
    const p = await request(app).post(`/api/admin/stories/${s.body.story.id}/parts`).set("Cookie", ADMIN).send({ title: "ตอนที่ 1", missionId: 1 });
    const c = await request(app).post(`/api/admin/parts/${p.body.part.id}/scenes`).set("Cookie", ADMIN).send(scene);

    const ep = await request(app).put(`/api/admin/parts/${p.body.part.id}`).set("Cookie", ADMIN).send({ title: "ตอนแรก", missionId: 1 });
    expect(ep.body.part.title).toBe("ตอนแรก");
    const ec = await request(app).put(`/api/admin/scenes/${c.body.scene.id}`).set("Cookie", ADMIN).send({ ...scene, narration: null });
    expect(ec.body.scene.narration).toBeNull();

    expect((await request(app).delete(`/api/admin/scenes/${c.body.scene.id}`).set("Cookie", ADMIN)).status).toBe(204);
    expect((await request(app).delete(`/api/admin/parts/${p.body.part.id}`).set("Cookie", ADMIN)).status).toBe(204);
    expect((await request(app).delete(`/api/admin/stories/${s.body.story.id}`).set("Cookie", ADMIN)).status).toBe(204);
    expect(db.stories).toHaveLength(0);

    expect((await request(app).get("/api/admin/stories/99").set("Cookie", ADMIN)).status).toBe(404);
    expect((await request(app).put("/api/admin/parts/99").set("Cookie", ADMIN).send({ title: "x", missionId: 1 })).status).toBe(404);
    expect((await request(app).delete("/api/admin/scenes/99").set("Cookie", ADMIN)).status).toBe(404);
  });

  it("ส่งรายการภารกิจให้เลือกผูกท้ายตอน (FR-11)", async () => {
    const res = await request(app).get("/api/admin/missions").set("Cookie", ADMIN);
    expect(res.body.missions[0].categoryName).toBe("ขยับร่างกาย");
  });
});

describe("อัปโหลดไฟล์", () => {
  const png = Buffer.from("89504e470d0a1a0a", "hex");

  it("อัปโหลดภาพได้ และเปิดไฟล์ที่ได้ผ่าน /uploads ได้", async () => {
    const res = await request(app).post("/api/uploads").set("Cookie", ADMIN).attach("file", png, { filename: "cover.png", contentType: "image/png" });
    expect(res.status).toBe(201);
    expect(res.body.type).toBe("image");
    expect(res.body.url).toMatch(/^\/uploads\/[0-9a-f-]{36}\.png$/);

    const file = await request(app).get(res.body.url);
    expect(file.status).toBe(200);
  });

  it("ไฟล์ที่ไม่ใช่ภาพหรือเสียงได้ 400 พร้อมบอกชนิดที่รับได้ (TC-23)", async () => {
    const res = await request(app)
      .post("/api/uploads")
      .set("Cookie", ADMIN)
      .attach("file", Buffer.from("MZ"), { filename: "virus.exe", contentType: "application/x-msdownload" });
    expect(res.status).toBe(400);
    expect(res.body.error).toContain("PNG");
    expect(res.body.error).toContain("MP3");
  });

  it("ไม่แนบไฟล์ได้ 400", async () => {
    const res = await request(app).post("/api/uploads").set("Cookie", ADMIN);
    expect(res.status).toBe(400);
  });
});
