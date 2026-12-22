// API จัดการโปรไฟล์เด็ก (S1-04, FR-02) ทุกเส้นต้องเข้าสู่ระบบก่อน
// ผู้ปกครองเห็นและแก้ได้เฉพาะโปรไฟล์ลูกของตัวเอง: ของครอบครัวอื่นได้ 403 (TC-07) ไม่มีโปรไฟล์นั้นได้ 404
import { Router, type Request, type Response } from "express";
import { requireAuth } from "../middleware/requireAuth.js";
import type { ChildRecord, ChildRepository } from "../repositories/children.js";
import { childProfileSchema } from "../validation/childProfile.js";

// ข้อมูลที่ส่งกลับไปหน้าเว็บ (ไม่ต้องส่ง parentId)
function publicChild(child: ChildRecord) {
  const { parentId: _parentId, ...rest } = child;
  return rest;
}

function parseId(req: Request) {
  const id = Number(req.params.id);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export function childrenRouter(children: ChildRepository) {
  const router = Router();
  router.use(requireAuth);

  // ตรวจข้อมูลที่ส่งมา และตรวจว่าช่วงอายุมีอยู่จริง คืน null ถ้าตอบ 400 ไปแล้ว
  async function validBody(req: Request, res: Response) {
    const parsed = childProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "ข้อมูลไม่ถูกต้อง", details: parsed.error.issues.map((i) => i.message) });
      return null;
    }
    if (!(await children.ageRangeExists(parsed.data.ageRangeId))) {
      res.status(400).json({ error: "ข้อมูลไม่ถูกต้อง", details: ["ไม่พบช่วงอายุที่เลือก"] });
      return null;
    }
    return parsed.data;
  }

  // หาโปรไฟล์ของผู้ปกครองคนนี้ ถ้าไม่เจอหรือเป็นของคนอื่นจะตอบ error แล้วคืน null
  async function ownedChild(req: Request, res: Response) {
    const id = parseId(req);
    const child = id === null ? null : await children.findById(id);
    if (!child) {
      res.status(404).json({ error: "ไม่พบโปรไฟล์นี้" });
      return null;
    }
    if (child.parentId !== req.user!.id) {
      res.status(403).json({ error: "ไม่มีสิทธิ์เข้าถึงโปรไฟล์นี้" });
      return null;
    }
    return child;
  }

  router.get("/", async (req, res) => {
    const list = await children.listByParent(req.user!.id);
    res.json({ children: list.map(publicChild) });
  });

  router.post("/", async (req, res) => {
    const data = await validBody(req, res);
    if (!data) return;
    const child = await children.create(req.user!.id, data);
    res.status(201).json({ child: publicChild(child) });
  });

  router.get("/:id", async (req, res) => {
    const child = await ownedChild(req, res);
    if (!child) return;
    res.json({ child: publicChild(child) });
  });

  router.put("/:id", async (req, res) => {
    const child = await ownedChild(req, res);
    if (!child) return;
    const data = await validBody(req, res);
    if (!data) return;
    const updated = await children.update(child.id, data);
    res.json({ child: publicChild(updated) });
  });

  router.delete("/:id", async (req, res) => {
    const child = await ownedChild(req, res);
    if (!child) return;
    await children.delete(child.id);
    res.status(204).end();
  });

  return router;
}

// ช่วงอายุ ใช้เป็นตัวเลือกในฟอร์มโปรไฟล์เด็ก (ไม่ต้องเข้าสู่ระบบ)
export function ageRangesRouter(children: ChildRepository) {
  const router = Router();
  router.get("/", async (_req, res) => {
    res.json({ ageRanges: await children.listAgeRanges() });
  });
  return router;
}
