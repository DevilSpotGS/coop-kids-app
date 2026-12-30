// คลังภารกิจ: ตาราง missions และ mission_categories (S4-01, FR-11)
export type MissionCategory = { id: number; name: string };
export type MissionItem = {
  id: number;
  title: string;
  categoryId: number;
  categoryName: string;
  voiceUrl: string;
  iconUrl: string;
  estMinutes: number;
  // จำนวนตอนนิทานที่ผูกภารกิจนี้ไว้ (ลบไม่ได้ถ้ามากกว่า 0)
  usedBy: number;
};
export type MissionData = { title: string; categoryId: number; voiceUrl: string; iconUrl: string; estMinutes: number };

export interface MissionRepository {
  listCategories(): Promise<MissionCategory[]>;
  // คืน null ถ้าชื่อหมวดซ้ำ
  createCategory(name: string): Promise<MissionCategory | null>;
  categoryExists(id: number): Promise<boolean>;
  list(): Promise<MissionItem[]>;
  create(data: MissionData): Promise<MissionItem>;
  update(id: number, data: MissionData): Promise<MissionItem | null>;
  remove(id: number): Promise<"ok" | "not_found" | "in_use">;
}

async function db() {
  return (await import("../db.js")).prisma;
}

const include = { category: true, _count: { select: { parts: true } } } as const;
type Row = { id: number; title: string; categoryId: number; voiceUrl: string; iconUrl: string; estMinutes: number; category: { name: string }; _count: { parts: number } };
const toItem = ({ category, _count, ...m }: Row): MissionItem => ({ ...m, categoryName: category.name, usedBy: _count.parts });

export const prismaMissionRepository: MissionRepository = {
  async listCategories() {
    return (await db()).missionCategory.findMany({ orderBy: { id: "asc" } });
  },
  async createCategory(name) {
    try {
      return await (await db()).missionCategory.create({ data: { name } });
    } catch (err) {
      if ((err as { code?: string }).code === "P2002") return null;
      throw err;
    }
  },
  async categoryExists(id) {
    return (await (await db()).missionCategory.count({ where: { id } })) > 0;
  },
  async list() {
    const rows = await (await db()).mission.findMany({ orderBy: [{ categoryId: "asc" }, { id: "asc" }], include });
    return rows.map(toItem);
  },
  async create(data) {
    return toItem(await (await db()).mission.create({ data, include }));
  },
  async update(id, data) {
    const prisma = await db();
    if ((await prisma.mission.count({ where: { id } })) === 0) return null;
    return toItem(await prisma.mission.update({ where: { id }, data, include }));
  },
  async remove(id) {
    const prisma = await db();
    const m = await prisma.mission.findUnique({ where: { id }, include: { _count: { select: { parts: true } } } });
    if (!m) return "not_found";
    // ภารกิจที่ผูกกับตอนนิทานอยู่ ลบไม่ได้ (ตอนต้องมีภารกิจเสมอ) และประวัติใน mission_logs ยังอ้างถึง
    if (m._count.parts > 0) return "in_use";
    if ((await prisma.missionLog.count({ where: { missionId: id } })) > 0) return "in_use";
    await prisma.mission.delete({ where: { id } });
    return "ok";
  },
};
