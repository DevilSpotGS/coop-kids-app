// การอ่าน/เขียนตาราง stories, story_parts, story_scenes และ missions (S1-05, FR-10, FR-11)
import type { PartInput, SceneInput, StoryInput } from "../validation/story.js";

export type SceneRecord = { id: number; partId: number; orderNo: number; imageUrl: string; audioUrl: string; narration: string | null };
export type PartRecord = { id: number; storyId: number; orderNo: number; title: string; missionId: number };
export type PartWithScenes = PartRecord & { scenes: SceneRecord[] };
export type StoryRecord = {
  id: number;
  ownerParentId: number | null;
  title: string;
  coverUrl: string;
  ageRangeId: number;
  status: "draft" | "published";
};
export type StorySummary = StoryRecord & { partCount: number };
export type StoryDetail = StoryRecord & { parts: PartWithScenes[] };
export type MissionRecord = { id: number; title: string; categoryId: number; categoryName: string; estMinutes: number };

// ข้อมูลสำหรับจอเด็ก (S2-02, S2-03): เฉพาะนิทานที่เผยแพร่แล้ว
export type PlayableMission = { id: number; title: string; voiceUrl: string; iconUrl: string; estMinutes: number };
export type PlayablePart = { id: number; orderNo: number; title: string; mission: PlayableMission; scenes: SceneRecord[] };
export type PlayableStory = Pick<StoryRecord, "id" | "title" | "coverUrl" | "ageRangeId"> & { parts: PlayablePart[] };
export type StoryCard = Pick<StoryRecord, "id" | "title" | "coverUrl" | "ageRangeId"> & { partCount: number };

export interface StoryRepository {
  // นิทานของระบบ (ผู้ดูแลระบบสร้าง ownerParentId เป็น null)
  listSystemStories(): Promise<StorySummary[]>;
  getStory(id: number): Promise<StoryDetail | null>;
  createStory(data: StoryInput): Promise<StoryRecord>;
  updateStory(id: number, data: StoryInput): Promise<StoryRecord>;
  deleteStory(id: number): Promise<void>;

  getPart(id: number): Promise<PartRecord | null>;
  // ต่อท้ายเป็นตอนสุดท้ายของเรื่อง
  addPart(storyId: number, data: PartInput): Promise<PartRecord>;
  updatePart(id: number, data: PartInput): Promise<PartRecord>;
  deletePart(id: number): Promise<void>;

  getScene(id: number): Promise<SceneRecord | null>;
  // ต่อท้ายเป็นฉากสุดท้ายของตอน
  addScene(partId: number, data: SceneInput): Promise<SceneRecord>;
  updateScene(id: number, data: SceneInput): Promise<SceneRecord>;
  deleteScene(id: number): Promise<void>;

  // นิทานที่เผยแพร่แล้วที่ผู้ปกครองคนนี้เห็นได้: นิทานของระบบ และนิทานของครอบครัวตัวเอง (FR-13)
  listPublished(parentId: number): Promise<StoryCard[]>;
  getPlayable(id: number, parentId: number): Promise<PlayableStory | null>;

  listMissions(): Promise<MissionRecord[]>;
  missionExists(id: number): Promise<boolean>;
  ageRangeExists(id: number): Promise<boolean>;
}

async function db() {
  return (await import("../db.js")).prisma;
}

const byOrder = { orderNo: "asc" } as const;

export const prismaStoryRepository: StoryRepository = {
  async listSystemStories() {
    const rows = await (await db()).story.findMany({
      where: { ownerParentId: null },
      orderBy: { id: "asc" },
      include: { _count: { select: { parts: true } } },
    });
    return rows.map(({ _count, ...s }) => ({ ...s, partCount: _count.parts }));
  },
  async getStory(id) {
    return (await db()).story.findUnique({
      where: { id },
      include: { parts: { orderBy: byOrder, include: { scenes: { orderBy: byOrder } } } },
    });
  },
  async createStory(data) {
    return (await db()).story.create({ data });
  },
  async updateStory(id, data) {
    return (await db()).story.update({ where: { id }, data });
  },
  async deleteStory(id) {
    await (await db()).story.delete({ where: { id } });
  },

  async getPart(id) {
    return (await db()).storyPart.findUnique({ where: { id } });
  },
  async addPart(storyId, data) {
    const prisma = await db();
    return prisma.$transaction(async (tx) => {
      const last = await tx.storyPart.aggregate({ where: { storyId }, _max: { orderNo: true } });
      return tx.storyPart.create({ data: { ...data, storyId, orderNo: (last._max.orderNo ?? 0) + 1 } });
    });
  },
  async updatePart(id, data) {
    return (await db()).storyPart.update({ where: { id }, data });
  },
  async deletePart(id) {
    await (await db()).storyPart.delete({ where: { id } });
  },

  async getScene(id) {
    return (await db()).storyScene.findUnique({ where: { id } });
  },
  async addScene(partId, data) {
    const prisma = await db();
    return prisma.$transaction(async (tx) => {
      const last = await tx.storyScene.aggregate({ where: { partId }, _max: { orderNo: true } });
      return tx.storyScene.create({
        data: { ...data, narration: data.narration ?? null, partId, orderNo: (last._max.orderNo ?? 0) + 1 },
      });
    });
  },
  async updateScene(id, data) {
    return (await db()).storyScene.update({ where: { id }, data: { ...data, narration: data.narration ?? null } });
  },
  async deleteScene(id) {
    await (await db()).storyScene.delete({ where: { id } });
  },

  async listPublished(parentId) {
    const rows = await (await db()).story.findMany({
      where: { status: "published", OR: [{ ownerParentId: null }, { ownerParentId: parentId }] },
      orderBy: { id: "asc" },
      select: { id: true, title: true, coverUrl: true, ageRangeId: true, _count: { select: { parts: true } } },
    });
    return rows.map(({ _count, ...s }) => ({ ...s, partCount: _count.parts }));
  },
  async getPlayable(id, parentId) {
    return (await db()).story.findFirst({
      where: { id, status: "published", OR: [{ ownerParentId: null }, { ownerParentId: parentId }] },
      select: {
        id: true,
        title: true,
        coverUrl: true,
        ageRangeId: true,
        parts: {
          orderBy: byOrder,
          select: {
            id: true,
            orderNo: true,
            title: true,
            mission: { select: { id: true, title: true, voiceUrl: true, iconUrl: true, estMinutes: true } },
            scenes: { orderBy: byOrder },
          },
        },
      },
    });
  },

  async listMissions() {
    const rows = await (await db()).mission.findMany({ orderBy: { id: "asc" }, include: { category: true } });
    return rows.map((m) => ({ id: m.id, title: m.title, categoryId: m.categoryId, categoryName: m.category.name, estMinutes: m.estMinutes }));
  },
  async missionExists(id) {
    return (await (await db()).mission.count({ where: { id } })) > 0;
  },
  async ageRangeExists(id) {
    return (await (await db()).ageRange.count({ where: { id } })) > 0;
  },
};
