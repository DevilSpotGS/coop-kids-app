// API จัดการนิทาน ตอน และฉาก สำหรับผู้ดูแลระบบ (S1-05, FR-10, FR-11)
// ทุกเส้นต้องเข้าสู่ระบบด้วยบัญชี admin (ผู้ปกครองได้ 403)
import { Router, type Request, type Response } from "express";
import type { ZodType } from "zod";
import { requireAdmin } from "../middleware/requireAuth.js";
import type { StoryRepository } from "../repositories/stories.js";
import { partSchema, sceneSchema, storySchema } from "../validation/story.js";

function parseId(value: string | undefined) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

// ตรวจ body ด้วย schema ถ้าผิดตอบ 400 แล้วคืน null
function parseBody<T>(schema: ZodType<T>, req: Request, res: Response): T | null {
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "ข้อมูลไม่ถูกต้อง", details: parsed.error.issues.map((i) => i.message) });
    return null;
  }
  return parsed.data;
}

function badRequest(res: Response, detail: string) {
  res.status(400).json({ error: "ข้อมูลไม่ถูกต้อง", details: [detail] });
}

function notFound(res: Response, what: string) {
  res.status(404).json({ error: `ไม่พบ${what}` });
}

export function adminStoriesRouter(stories: StoryRepository) {
  const router = Router();
  router.use(requireAdmin);

  // ---------- นิทาน ----------
  router.get("/stories", async (_req, res) => {
    res.json({ stories: await stories.listSystemStories() });
  });

  router.post("/stories", async (req, res) => {
    const data = parseBody(storySchema, req, res);
    if (!data) return;
    if (!(await stories.ageRangeExists(data.ageRangeId))) return badRequest(res, "ไม่พบช่วงอายุที่เลือก");
    if (data.status === "published") return badRequest(res, "นิทานใหม่ยังไม่มีตอน เผยแพร่ไม่ได้");
    res.status(201).json({ story: await stories.createStory(data) });
  });

  // หานิทานของระบบตาม id ถ้าไม่เจอตอบ 404
  async function systemStory(id: string | undefined, res: Response) {
    const storyId = parseId(id);
    const story = storyId === null ? null : await stories.getStory(storyId);
    if (!story || story.ownerParentId !== null) {
      notFound(res, "นิทานนี้");
      return null;
    }
    return story;
  }

  router.get("/stories/:id", async (req, res) => {
    const story = await systemStory(req.params.id, res);
    if (story) res.json({ story });
  });

  router.put("/stories/:id", async (req, res) => {
    const story = await systemStory(req.params.id, res);
    if (!story) return;
    const data = parseBody(storySchema, req, res);
    if (!data) return;
    if (!(await stories.ageRangeExists(data.ageRangeId))) return badRequest(res, "ไม่พบช่วงอายุที่เลือก");
    // เผยแพร่ได้เมื่อทุกตอนมีอย่างน้อย 1 ฉาก
    if (data.status === "published" && (story.parts.length === 0 || story.parts.some((p) => p.scenes.length === 0))) {
      return badRequest(res, "เผยแพร่ได้เมื่อมีอย่างน้อย 1 ตอน และทุกตอนมีอย่างน้อย 1 ฉาก");
    }
    res.json({ story: await stories.updateStory(story.id, data) });
  });

  router.delete("/stories/:id", async (req, res) => {
    const story = await systemStory(req.params.id, res);
    if (!story) return;
    await stories.deleteStory(story.id);
    res.status(204).end();
  });

  // ---------- ตอน ----------
  router.post("/stories/:id/parts", async (req, res) => {
    const story = await systemStory(req.params.id, res);
    if (!story) return;
    const data = parseBody(partSchema, req, res);
    if (!data) return;
    if (!(await stories.missionExists(data.missionId))) return badRequest(res, "ไม่พบภารกิจที่เลือก");
    res.status(201).json({ part: await stories.addPart(story.id, data) });
  });

  async function findPart(id: string | undefined, res: Response) {
    const partId = parseId(id);
    const part = partId === null ? null : await stories.getPart(partId);
    if (!part) notFound(res, "ตอนนี้");
    return part;
  }

  router.put("/parts/:id", async (req, res) => {
    const part = await findPart(req.params.id, res);
    if (!part) return;
    const data = parseBody(partSchema, req, res);
    if (!data) return;
    if (!(await stories.missionExists(data.missionId))) return badRequest(res, "ไม่พบภารกิจที่เลือก");
    res.json({ part: await stories.updatePart(part.id, data) });
  });

  router.delete("/parts/:id", async (req, res) => {
    const part = await findPart(req.params.id, res);
    if (!part) return;
    await stories.deletePart(part.id);
    res.status(204).end();
  });

  // ---------- ฉาก ----------
  router.post("/parts/:id/scenes", async (req, res) => {
    const part = await findPart(req.params.id, res);
    if (!part) return;
    const data = parseBody(sceneSchema, req, res);
    if (!data) return;
    res.status(201).json({ scene: await stories.addScene(part.id, data) });
  });

  async function findScene(id: string | undefined, res: Response) {
    const sceneId = parseId(id);
    const scene = sceneId === null ? null : await stories.getScene(sceneId);
    if (!scene) notFound(res, "ฉากนี้");
    return scene;
  }

  router.put("/scenes/:id", async (req, res) => {
    const scene = await findScene(req.params.id, res);
    if (!scene) return;
    const data = parseBody(sceneSchema, req, res);
    if (!data) return;
    res.json({ scene: await stories.updateScene(scene.id, data) });
  });

  router.delete("/scenes/:id", async (req, res) => {
    const scene = await findScene(req.params.id, res);
    if (!scene) return;
    await stories.deleteScene(scene.id);
    res.status(204).end();
  });

  // ---------- ภารกิจ (ใช้เลือกผูกกับท้ายตอน) ----------
  router.get("/missions", async (_req, res) => {
    res.json({ missions: await stories.listMissions() });
  });

  return router;
}
