// ตั้งค่า Prisma 7: บอกว่า schema อยู่ไหน migration เก็บที่ไหน และใช้ฐานข้อมูลจาก DATABASE_URL
import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // ตัวอย่าง: mysql://kids_user:change_me_app@localhost:3307/kids_db
    url: process.env.DATABASE_URL ?? "",
  },
});
