// Unit Test ของ frontend (ตรรกะที่ไม่ต้องใช้เบราว์เซอร์ เช่น สถานะตัวเล่นนิทาน)
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
});
