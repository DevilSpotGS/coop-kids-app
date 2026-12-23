// ตั้งค่า Vitest (เครื่องมือรัน Unit Test)
// รัน: npm test (รันครั้งเดียว) หรือ npm run test:watch (รันใหม่ทุกครั้งที่แก้ไฟล์)
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
    // ค่าที่ใช้เฉพาะตอนรัน test (ไม่ใช่ค่าจริง)
    env: { JWT_SECRET: "test-only-secret", UPLOAD_DIR: "uploads-test" },
  },
});
