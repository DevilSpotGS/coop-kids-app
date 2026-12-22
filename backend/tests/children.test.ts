// ทดสอบ API โปรไฟล์เด็ก (S1-04, FR-02) ด้วยข้อมูลจำลองในหน่วยความจำ
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { signToken } from "../src/lib/auth.js";
import type { AgeRangeRecord, ChildRecord, ChildRepository } from "../src/repositories/children.js";

function memoryChildren() {
  const rows: ChildRecord[] = [];
  const ageRanges: AgeRangeRecord[] = [
    { id: 1, label: "3–4 ปี", minAge: 3, maxAge: 4 },
    { id: 2, label: "4–5 ปี", minAge: 4, maxAge: 5 },
  ];
  let nextId = 1;
  const repo: ChildRepository = {
    async listByParent(parentId) {
      return rows.filter((r) => r.parentId === parentId);
    },
    async findById(id) {
      return rows.find((r) => r.id === id) ?? null;
    },
    async create(parentId, data) {
      const row = { id: nextId++, parentId, ...data };
      rows.push(row);
      return row;
    },
    async update(id, data) {
      const row = rows.find((r) => r.id === id)!;
      Object.assign(row, data);
      return row;
    },
    async delete(id) {
      rows.splice(rows.findIndex((r) => r.id === id), 1);
    },
    async listAgeRanges() {
      return ageRanges;
    },
    async ageRangeExists(id) {
      return ageRanges.some((a) => a.id === id);
    },
  };
  return { rows, repo };
}

const cookieOf = (parentId: number) => `token=${signToken({ id: parentId, role: "parent" })}`;
const PARENT_A = cookieOf(1);
const PARENT_B = cookieOf(2);
const valid = { nickname: "น้องมะลิ", avatar: "rabbit", ageRangeId: 2, sessionLimitMin: 20 };

let db: ReturnType<typeof memoryChildren>;
let app: ReturnType<typeof createApp>;

beforeEach(() => {
  db = memoryChildren();
  app = createApp({ children: db.repo });
});

describe("ต้องเข้าสู่ระบบก่อน", () => {
  it("ไม่มี cookie ได้ 401", async () => {
    expect((await request(app).get("/api/children")).status).toBe(401);
    expect((await request(app).post("/api/children").send(valid)).status).toBe(401);
  });
});

describe("POST /api/children", () => {
  it("สร้างโปรไฟล์ได้ และผูกกับผู้ปกครองที่เข้าสู่ระบบ (TC-05)", async () => {
    const res = await request(app).post("/api/children").set("Cookie", PARENT_A).send(valid);

    expect(res.status).toBe(201);
    expect(res.body.child).toEqual({ id: 1, ...valid });
    expect(db.rows[0].parentId).toBe(1);
  });

  it("ไม่สนใจ parentId ที่ส่งมาเอง", async () => {
    await request(app).post("/api/children").set("Cookie", PARENT_A).send({ ...valid, parentId: 2 });
    expect(db.rows[0].parentId).toBe(1);
  });

  it("ตัวละครที่ไม่อยู่ในชุดของระบบได้ 400 (TC-31)", async () => {
    const res = await request(app).post("/api/children").set("Cookie", PARENT_A).send({ ...valid, avatar: "data:image/png;base64,AAAA" });
    expect(res.status).toBe(400);
    expect(db.rows).toHaveLength(0);
  });

  it("ช่วงอายุที่ไม่มีอยู่จริงได้ 400", async () => {
    const res = await request(app).post("/api/children").set("Cookie", PARENT_A).send({ ...valid, ageRangeId: 99 });
    expect(res.status).toBe(400);
    expect(res.body.details).toContain("ไม่พบช่วงอายุที่เลือก");
  });
});

describe("ผู้ปกครองเห็นเฉพาะโปรไฟล์ลูกของตัวเอง", () => {
  beforeEach(async () => {
    await request(app).post("/api/children").set("Cookie", PARENT_A).send(valid); // id 1 ของ A
    await request(app).post("/api/children").set("Cookie", PARENT_B).send({ ...valid, nickname: "น้องข้าวปั้น" }); // id 2 ของ B
  });

  it("GET รายการเห็นแค่ของตัวเอง", async () => {
    const res = await request(app).get("/api/children").set("Cookie", PARENT_A);
    expect(res.status).toBe(200);
    expect(res.body.children.map((c: { nickname: string }) => c.nickname)).toEqual(["น้องมะลิ"]);
  });

  it("เปิด แก้ หรือลบโปรไฟล์ของครอบครัวอื่นได้ 403 ไม่ส่งข้อมูลกลับ และข้อมูลไม่เปลี่ยน (TC-07)", async () => {
    const get = await request(app).get("/api/children/2").set("Cookie", PARENT_A);
    expect(get.status).toBe(403);
    expect(get.body.child).toBeUndefined();
    expect((await request(app).put("/api/children/2").set("Cookie", PARENT_A).send(valid)).status).toBe(403);
    expect((await request(app).delete("/api/children/2").set("Cookie", PARENT_A)).status).toBe(403);
    expect(db.rows.find((r) => r.id === 2)?.nickname).toBe("น้องข้าวปั้น");
  });

  it("โปรไฟล์ที่ไม่มีอยู่ได้ 404", async () => {
    expect((await request(app).get("/api/children/99").set("Cookie", PARENT_A)).status).toBe(404);
  });

  it("แก้ไขโปรไฟล์ของตัวเองได้ (TC-06)", async () => {
    const res = await request(app)
      .put("/api/children/1")
      .set("Cookie", PARENT_A)
      .send({ ...valid, avatar: "owl", sessionLimitMin: 30 });

    expect(res.status).toBe(200);
    expect(res.body.child).toMatchObject({ id: 1, avatar: "owl", sessionLimitMin: 30 });
  });

  it("แก้ไขด้วยข้อมูลผิดได้ 400", async () => {
    const res = await request(app).put("/api/children/1").set("Cookie", PARENT_A).send({ ...valid, sessionLimitMin: 90 });
    expect(res.status).toBe(400);
    expect(db.rows[0].sessionLimitMin).toBe(20);
  });

  it("ลบโปรไฟล์ของตัวเองแล้วหายจากรายการ (TC-06)", async () => {
    const res = await request(app).delete("/api/children/1").set("Cookie", PARENT_A);
    expect(res.status).toBe(204);
    const list = await request(app).get("/api/children").set("Cookie", PARENT_A);
    expect(list.body.children).toEqual([]);
  });

  it("id ที่ไม่ใช่ตัวเลขได้ 404", async () => {
    expect((await request(app).get("/api/children/abc").set("Cookie", PARENT_A)).status).toBe(404);
  });
});

describe("GET /api/age-ranges", () => {
  it("ส่งช่วงอายุสำหรับฟอร์ม", async () => {
    const res = await request(app).get("/api/age-ranges");
    expect(res.status).toBe(200);
    expect(res.body.ageRanges).toHaveLength(2);
  });
});
