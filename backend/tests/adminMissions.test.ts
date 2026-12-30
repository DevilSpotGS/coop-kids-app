// ทดสอบ API คลังภารกิจ (S4-01, FR-11, TC-24) ด้วยข้อมูลจำลอง
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import type { Express } from "express";
import { createApp } from "../src/app.js";
import { signToken } from "../src/lib/auth.js";
import type { MissionCategory, MissionData, MissionItem, MissionRepository } from "../src/repositories/missions.js";

function memoryMissions() {
  const categories: MissionCategory[] = [
    { id: 1, name: "ขยับร่างกาย" },
    { id: 2, name: "ช่วยงานบ้าน" },
  ];
  const missions: (MissionData & { id: number })[] = [];
  // ภารกิจ id ที่ผูกกับตอนนิทานอยู่
  const usedIds = new Set<number>();
  const item = (m: MissionData & { id: number }): MissionItem => ({
    ...m,
    categoryName: categories.find((c) => c.id === m.categoryId)!.name,
    usedBy: usedIds.has(m.id) ? 1 : 0,
  });
  const repo: MissionRepository = {
    async listCategories() {
      return categories;
    },
    async createCategory(name) {
      if (categories.some((c) => c.name === name)) return null;
      const c = { id: categories.length + 1, name };
      categories.push(c);
      return c;
    },
    async categoryExists(id) {
      return categories.some((c) => c.id === id);
    },
    async list() {
      return missions.map(item);
    },
    async create(data) {
      const m = { id: missions.length + 1, ...data };
      missions.push(m);
      return item(m);
    },
    async update(id, data) {
      const m = missions.find((x) => x.id === id);
      if (!m) return null;
      Object.assign(m, data);
      return item(m);
    },
    async remove(id) {
      const i = missions.findIndex((x) => x.id === id);
      if (i < 0) return "not_found";
      if (usedIds.has(id)) return "in_use";
      missions.splice(i, 1);
      return "ok";
    },
  };
  return { repo, missions, usedIds };
}

const ADMIN = `token=${signToken({ id: 1, role: "admin" })}`;
const PARENT = `token=${signToken({ id: 2, role: "parent" })}`;
const jump: MissionData = { title: "กระโดด 5 ครั้ง", categoryId: 1, voiceUrl: "/media/missions/jump.mp3", iconUrl: "/media/missions/jump.svg", estMinutes: 1 };

describe("คลังภารกิจ (S4-01)", () => {
  let app: Express;
  let db: ReturnType<typeof memoryMissions>;

  beforeEach(() => {
    db = memoryMissions();
    app = createApp({ missions: db.repo });
  });

  it("เฉพาะผู้ดูแลระบบ: ไม่เข้าสู่ระบบได้ 401 ผู้ปกครองได้ 403", async () => {
    expect((await request(app).get("/api/admin/mission-library")).status).toBe(401);
    expect((await request(app).post("/api/admin/missions").set("Cookie", PARENT).send(jump)).status).toBe(403);
  });

  it("เพิ่ม แก้ไข และดูภารกิจแยกตามหมวดได้ (TC-24)", async () => {
    const created = await request(app).post("/api/admin/missions").set("Cookie", ADMIN).send(jump);
    expect(created.status).toBe(201);
    expect(created.body.mission).toMatchObject({ id: 1, title: "กระโดด 5 ครั้ง", categoryName: "ขยับร่างกาย", usedBy: 0 });

    const updated = await request(app)
      .put("/api/admin/missions/1")
      .set("Cookie", ADMIN)
      .send({ ...jump, title: "เก็บของเล่น", categoryId: 2, estMinutes: 3 });
    expect(updated.status).toBe(200);
    expect(updated.body.mission).toMatchObject({ title: "เก็บของเล่น", categoryName: "ช่วยงานบ้าน", estMinutes: 3 });

    const list = await request(app).get("/api/admin/mission-library").set("Cookie", ADMIN);
    expect(list.body.missions).toHaveLength(1);
    const cats = await request(app).get("/api/admin/mission-categories").set("Cookie", ADMIN);
    expect(cats.body.categories.map((c: MissionCategory) => c.name)).toEqual(["ขยับร่างกาย", "ช่วยงานบ้าน"]);
  });

  it("ข้อมูลผิดได้ 400: ไม่มีชื่อ หมวดไม่มีอยู่ ที่อยู่ไฟล์ผิด เวลาเกินช่วง", async () => {
    const bad = [
      { ...jump, title: " " },
      { ...jump, categoryId: 99 },
      { ...jump, iconUrl: "C:\\\\icon.svg" },
      { ...jump, estMinutes: 0 },
      { ...jump, estMinutes: 31 },
    ];
    for (const body of bad) {
      expect((await request(app).post("/api/admin/missions").set("Cookie", ADMIN).send(body)).status).toBe(400);
    }
    expect(db.missions).toHaveLength(0);
  });

  it("ลบภารกิจที่ไม่ได้ใช้ได้ ภารกิจที่ผูกกับตอนนิทานอยู่ลบไม่ได้ (409) ไม่มีภารกิจได้ 404", async () => {
    await request(app).post("/api/admin/missions").set("Cookie", ADMIN).send(jump);
    await request(app).post("/api/admin/missions").set("Cookie", ADMIN).send({ ...jump, title: "ภารกิจที่ใช้อยู่" });
    db.usedIds.add(2);

    expect((await request(app).delete("/api/admin/missions/2").set("Cookie", ADMIN)).status).toBe(409);
    expect((await request(app).delete("/api/admin/missions/1").set("Cookie", ADMIN)).status).toBe(204);
    expect((await request(app).delete("/api/admin/missions/1").set("Cookie", ADMIN)).status).toBe(404);
    expect((await request(app).put("/api/admin/missions/9").set("Cookie", ADMIN).send(jump)).status).toBe(404);
    expect(db.missions.map((m) => m.id)).toEqual([2]);
  });

  it("เพิ่มหมวดใหม่ได้ ชื่อซ้ำได้ 409", async () => {
    const res = await request(app).post("/api/admin/mission-categories").set("Cookie", ADMIN).send({ name: "เลียนเสียง" });
    expect(res.status).toBe(201);
    expect(res.body.category).toEqual({ id: 3, name: "เลียนเสียง" });
    expect((await request(app).post("/api/admin/mission-categories").set("Cookie", ADMIN).send({ name: "เลียนเสียง" })).status).toBe(409);
    expect((await request(app).post("/api/admin/mission-categories").set("Cookie", ADMIN).send({ name: "" })).status).toBe(400);
  });
});
