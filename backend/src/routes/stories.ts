// API นิทานสำหรับจอเด็ก (S2-02, S2-03, FR-03) ต้องเข้าสู่ระบบผู้ปกครองบนจอเด็กก่อน
// ส่งเฉพาะนิทานที่เผยแพร่แล้ว ฉบับร่างหรือนิทานของครอบครัวอื่นได้ 404
import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth.js";
import type { StoryRepository } from "../repositories/stories.js";

export function storiesRouter(stories: StoryRepository) {
  const router = Router();
  router.use(requireAuth);

  router.get("/", async (req, res) => {
    res.json({ stories: await stories.listPublished(req.user!.id) });
  });

  router.get("/:id", async (req, res) => {
    const id = Number(req.params.id);
    const story = Number.isInteger(id) && id > 0 ? await stories.getPlayable(id, req.user!.id) : null;
    if (!story) {
      res.status(404).json({ error: "ไม่พบนิทานนี้" });
      return;
    }
    res.json({ story });
  });

  return router;
}
