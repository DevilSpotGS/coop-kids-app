// การอ่าน/เขียนตาราง parents แยกเป็น interface เพื่อให้ test ใช้ข้อมูลจำลองแทนฐานข้อมูลจริงได้
import type { Role } from "../lib/auth.js";

export type ParentRecord = {
  id: number;
  email: string;
  passwordHash: string;
  role: Role;
  createdAt: Date;
};

export interface ParentRepository {
  findByEmail(email: string): Promise<ParentRecord | null>;
  findById(id: number): Promise<ParentRecord | null>;
  create(data: { email: string; passwordHash: string }): Promise<ParentRecord>;
}

// ตัวจริงที่ใช้ Prisma: import db ตอนเรียกใช้ครั้งแรก เพื่อให้ test ที่ไม่ใช้ฐานข้อมูลไม่ต้องมี DATABASE_URL
export const prismaParentRepository: ParentRepository = {
  async findByEmail(email) {
    const { prisma } = await import("../db.js");
    return prisma.parent.findUnique({ where: { email } });
  },
  async findById(id) {
    const { prisma } = await import("../db.js");
    return prisma.parent.findUnique({ where: { id } });
  },
  async create(data) {
    const { prisma } = await import("../db.js");
    return prisma.parent.create({ data });
  },
};
