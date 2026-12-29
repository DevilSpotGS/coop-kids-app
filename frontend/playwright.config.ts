// Playwright: ทดสอบในเบราว์เซอร์จริง กับระบบที่รันอยู่ (docker compose up หรือ npm run dev)
// รัน: npm run test:e2e -w frontend (ครั้งแรกติดตั้งเบราว์เซอร์ด้วย npx playwright install chromium)
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  timeout: 120_000,
  expect: { timeout: 10_000 },
  // หลายเทสใช้บัญชีทดสอบเดียวกัน รันทีละเทสเพื่อไม่ให้ชนกัน
  workers: 1,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3100",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    ...devices["Desktop Chrome"],
    // จอเด็กเล่นเสียงนิทานเองได้โดยไม่ต้องแตะจอ (เบราว์เซอร์ปกติต้องแตะจอ 1 ครั้งก่อน)
    launchOptions: { args: ["--autoplay-policy=no-user-gesture-required"] },
  },
});
