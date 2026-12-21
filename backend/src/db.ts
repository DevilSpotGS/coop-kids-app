// สร้าง Prisma Client ตัวเดียวใช้ทั้งแอป (Prisma 7 ต่อ MySQL ผ่าน driver adapter ของ mariadb)
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "./generated/prisma/client.js";

export function adapterConfigFromUrl(databaseUrl: string) {
  const url = new URL(databaseUrl);
  return {
    host: url.hostname,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: url.pathname.replace(/^\//, ""),
    connectionLimit: 5,
    // MySQL 8.4 ใช้ caching_sha2_password จึงต้องอนุญาตให้ขอ public key
    allowPublicKeyRetrieval: true,
  };
}

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("ยังไม่ได้ตั้งค่า DATABASE_URL (ดูตัวอย่างใน .env.example)");
}

export const prisma = new PrismaClient({
  adapter: new PrismaMariaDb(adapterConfigFromUrl(databaseUrl)),
});
