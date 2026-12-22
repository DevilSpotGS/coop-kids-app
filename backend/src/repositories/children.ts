// การอ่าน/เขียนตาราง child_profiles และ age_ranges (S1-04)
import type { ChildProfileInput } from "../validation/childProfile.js";

export type ChildRecord = {
  id: number;
  parentId: number;
  nickname: string;
  avatar: string;
  ageRangeId: number;
  sessionLimitMin: number;
};

export type AgeRangeRecord = { id: number; label: string; minAge: number; maxAge: number };

export interface ChildRepository {
  listByParent(parentId: number): Promise<ChildRecord[]>;
  findById(id: number): Promise<ChildRecord | null>;
  create(parentId: number, data: ChildProfileInput): Promise<ChildRecord>;
  update(id: number, data: ChildProfileInput): Promise<ChildRecord>;
  // ลบโปรไฟล์พร้อมประวัติของเด็กคนนั้น (ห้อง รอบการใช้งาน ภารกิจ) ตาม onDelete: Cascade ใน schema
  delete(id: number): Promise<void>;
  listAgeRanges(): Promise<AgeRangeRecord[]>;
  ageRangeExists(id: number): Promise<boolean>;
}

const childSelect = {
  id: true,
  parentId: true,
  nickname: true,
  avatar: true,
  ageRangeId: true,
  sessionLimitMin: true,
} as const;

// import db ตอนเรียกใช้ครั้งแรก เพื่อให้ test ที่ไม่ใช้ฐานข้อมูลไม่ต้องมี DATABASE_URL
async function db() {
  return (await import("../db.js")).prisma;
}

export const prismaChildRepository: ChildRepository = {
  async listByParent(parentId) {
    return (await db()).childProfile.findMany({ where: { parentId }, select: childSelect, orderBy: { id: "asc" } });
  },
  async findById(id) {
    return (await db()).childProfile.findUnique({ where: { id }, select: childSelect });
  },
  async create(parentId, data) {
    return (await db()).childProfile.create({ data: { ...data, parentId }, select: childSelect });
  },
  async update(id, data) {
    return (await db()).childProfile.update({ where: { id }, data, select: childSelect });
  },
  async delete(id) {
    await (await db()).childProfile.delete({ where: { id } });
  },
  async listAgeRanges() {
    return (await db()).ageRange.findMany({ orderBy: { minAge: "asc" } });
  },
  async ageRangeExists(id) {
    return (await (await db()).ageRange.count({ where: { id } })) > 0;
  },
};
