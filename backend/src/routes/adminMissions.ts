// API คลังภารกิจสำหรับผู้ดูแลระบบ (S4-01, FR-11)
// ภารกิจแยกตามหมวด แต่ละภารกิจมีชื่อ ไอคอน เสียงบอกภารกิจ และเวลาโดยประมาณ
// รายการภารกิจแบบย่อสำหรับเลือกผูกท้ายตอนอยู่ที่ GET /api/admin/missions (adminStories)
import { Router, type Request, type Response } from "express";
import type { ZodType } from "zod";
import { requireAdmin } from "../middleware/requireAuth.js";
import type { MissionRepository } from "../repositories/missions.js";
import { categorySchema, missionSchema } from "../validation/mission.js";

function parseBody<T>(schema: ZodType<T>, req: Request, res: Response): T | null {
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "ข้อมูลไม่ถูกต้อง", details: parsed.error.issues.map((i) => i.message) });
    return null;
  }
  return parsed.data;
}

function parseId(value: string | undefined) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export function adminMissionsRouter(missions: MissionRepository) {
  const router = Router();
  router.use(requireAdmin);

  router.get("/mission-categories", async (_req, res) => {
    res.json({ categories: await missions.listCategories() });
  });

  router.post("/mission-categories", async (req, res) => {
    const data = parseBody(categorySchema, req, res);
    if (!data) return;
    const category = await missions.createCategory(data.name);
    if (!category) return void res.status(409).json({ error: "มีหมวดชื่อนี้แล้ว" });
    res.status(201).json({ category });
  });

  // รายการภารกิจแบบเต็ม (ไอคอน เสียง และจำนวนตอนที่ใช้อยู่) สำหรับหน้าคลังภารกิจ
  router.get("/mission-library", async (_req, res) => {
    res.json({ missions: await missions.list() });
  });

  router.post("/missions", async (req, res) => {
    const data = parseBody(missionSchema, req, res);
    if (!data) return;
    if (!(await missions.categoryExists(data.categoryId))) {
      return void res.status(400).json({ error: "ข้อมูลไม่ถูกต้อง", details: ["ไม่พบหมวดภารกิจ"] });
    }
    res.status(201).json({ mission: await missions.create(data) });
  });

  router.put("/missions/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return void res.status(404).json({ error: "ไม่พบภารกิจ" });
    const data = parseBody(missionSchema, req, res);
    if (!data) return;
    if (!(await missions.categoryExists(data.categoryId))) {
      return void res.status(400).json({ error: "ข้อมูลไม่ถูกต้อง", details: ["ไม่พบหมวดภารกิจ"] });
    }
    const mission = await missions.update(id, data);
    if (!mission) return void res.status(404).json({ error: "ไม่พบภารกิจ" });
    res.json({ mission });
  });

  router.delete("/missions/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return void res.status(404).json({ error: "ไม่พบภารกิจ" });
    const result = await missions.remove(id);
    if (result === "not_found") return void res.status(404).json({ error: "ไม่พบภารกิจ" });
    if (result === "in_use") return void res.status(409).json({ error: "ภารกิจนี้ผูกกับตอนนิทานหรือมีประวัติการทำแล้ว จึงลบไม่ได้ เปลี่ยนภารกิจของตอนนั้นก่อน" });
    res.status(204).end();
  });

  return router;
}
