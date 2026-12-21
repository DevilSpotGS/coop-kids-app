// ทดสอบ API สมัครสมาชิก เข้าสู่ระบบ ออกจากระบบ (S1-02, TC-01 ถึง TC-03)
// ใช้ข้อมูลจำลองในหน่วยความจำแทนฐานข้อมูลจริง
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { signToken } from "../src/lib/auth.js";
import type { ParentRecord, ParentRepository } from "../src/repositories/parents.js";

function memoryParents() {
  const rows: ParentRecord[] = [];
  const repo: ParentRepository = {
    async findByEmail(email) {
      return rows.find((r) => r.email === email) ?? null;
    },
    async findById(id) {
      return rows.find((r) => r.id === id) ?? null;
    },
    async create(data) {
      const row: ParentRecord = { id: rows.length + 1, role: "parent", createdAt: new Date(), ...data };
      rows.push(row);
      return row;
    },
  };
  return { rows, repo };
}

function tokenCookie(res: request.Response) {
  const cookies = ([] as string[]).concat(res.headers["set-cookie"] ?? []);
  return cookies.find((c) => c.startsWith("token="));
}

let db: ReturnType<typeof memoryParents>;
let app: ReturnType<typeof createApp>;
const account = { email: "parent@example.com", password: "password123" };

beforeEach(() => {
  db = memoryParents();
  app = createApp({ parents: db.repo });
});

describe("POST /api/auth/register", () => {
  it("สมัครสำเร็จ และเก็บรหัสผ่านแบบเข้ารหัส (TC-01)", async () => {
    const res = await request(app).post("/api/auth/register").send(account);

    expect(res.status).toBe(201);
    expect(res.body.user).toEqual({ id: 1, email: account.email, role: "parent" });
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(db.rows[0].passwordHash).not.toBe(account.password);
    expect(db.rows[0].passwordHash).toMatch(/^\$2[aby]\$/);
  });

  it("ตั้ง cookie เข้าสู่ระบบแบบ httpOnly", async () => {
    const res = await request(app).post("/api/auth/register").send(account);
    const cookie = tokenCookie(res);

    expect(cookie).toBeDefined();
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
  });

  it("อีเมลที่มีอยู่แล้วสมัครซ้ำไม่ได้ (TC-02)", async () => {
    await request(app).post("/api/auth/register").send(account);
    const res = await request(app).post("/api/auth/register").send({ ...account, email: " Parent@Example.com " });

    expect(res.status).toBe(409);
    expect(res.body.error).toBe("อีเมลนี้ถูกใช้แล้ว");
    expect(db.rows).toHaveLength(1);
  });

  it("อีเมลผิดรูปแบบหรือรหัสผ่านสั้นเกินได้ 400", async () => {
    const badEmail = await request(app).post("/api/auth/register").send({ ...account, email: "not-an-email" });
    const shortPw = await request(app).post("/api/auth/register").send({ ...account, password: "1234567" });

    expect(badEmail.status).toBe(400);
    expect(shortPw.status).toBe(400);
    expect(db.rows).toHaveLength(0);
  });

  it("JSON ผิดรูปแบบได้ 400", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .set("Content-Type", "application/json")
      .send("{bad json");

    expect(res.status).toBe(400);
  });
});

describe("POST /api/auth/login", () => {
  beforeEach(async () => {
    await request(app).post("/api/auth/register").send(account);
  });

  it("เข้าสู่ระบบสำเร็จได้ cookie", async () => {
    const res = await request(app).post("/api/auth/login").send(account);

    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(account.email);
    expect(tokenCookie(res)).toBeDefined();
  });

  it("รหัสผ่านผิดได้ 401 และไม่ได้ cookie (TC-03)", async () => {
    const res = await request(app).post("/api/auth/login").send({ ...account, password: "wrong-password" });

    expect(res.status).toBe(401);
    expect(res.body.error).toBe("อีเมลหรือรหัสผ่านไม่ถูกต้อง");
    expect(tokenCookie(res)).toBeUndefined();
  });

  it("อีเมลที่ไม่มีในระบบได้ข้อความเดียวกับรหัสผ่านผิด", async () => {
    const res = await request(app).post("/api/auth/login").send({ ...account, email: "nobody@example.com" });

    expect(res.status).toBe(401);
    expect(res.body.error).toBe("อีเมลหรือรหัสผ่านไม่ถูกต้อง");
  });
});

describe("GET /api/auth/me และ POST /api/auth/logout", () => {
  it("ยังไม่เข้าสู่ระบบได้ 401", async () => {
    const res = await request(app).get("/api/auth/me");
    expect(res.status).toBe(401);
  });

  it("token ปลอมได้ 401", async () => {
    const res = await request(app).get("/api/auth/me").set("Cookie", "token=fake.token.value");
    expect(res.status).toBe(401);
  });

  it("เข้าสู่ระบบแล้วดูข้อมูลตัวเองได้ จากนั้นออกจากระบบแล้ว cookie ถูกล้าง", async () => {
    const agent = request.agent(app);
    await agent.post("/api/auth/register").send(account);

    const me = await agent.get("/api/auth/me");
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe(account.email);

    const out = await agent.post("/api/auth/logout");
    expect(out.status).toBe(204);
    expect(tokenCookie(out)).toMatch(/Expires=Thu, 01 Jan 1970/);

    const after = await agent.get("/api/auth/me");
    expect(after.status).toBe(401);
  });

  it("token ของบัญชีที่ถูกลบไปแล้วได้ 401", async () => {
    const token = signToken({ id: 99, role: "parent" });
    const res = await request(app).get("/api/auth/me").set("Cookie", `token=${token}`);
    expect(res.status).toBe(401);
  });
});
