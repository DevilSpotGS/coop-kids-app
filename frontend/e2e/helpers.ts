// ตัวช่วยของ Playwright: เข้าสู่ระบบด้วยบัญชีทดสอบจาก seed และสร้างโปรไฟล์ลูกชั่วคราว
import { expect, type Browser, type Page } from "@playwright/test";

export const API_URL = process.env.E2E_API_URL ?? "http://localhost:4100";
// บัญชีทดสอบที่ npm run db:seed สร้างให้ (ปิดได้ด้วย SEED_TEST_PARENTS=false)
export const PARENT_1 = "parent1@example.com";
export const PARENT_2 = "parent2@example.com";
const PASSWORD = process.env.TEST_PARENT_PASSWORD ?? "password123";

export async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.waitForLoadState("networkidle");
  await page.getByLabel("อีเมล").fill(email);
  await page.getByLabel("รหัสผ่าน").fill(PASSWORD);
  await page.getByRole("button", { name: "เข้าสู่ระบบ" }).click();
  await expect(page).toHaveURL(/\/parent$/);
}

// เปิดหน้าต่างใหม่ที่แยก cookie จากหน้าต่างอื่น เหมือนคนละเครื่อง
export async function newWindow(browser: Browser, size: { width: number; height: number }) {
  const context = await browser.newContext({ viewport: size });
  return context.newPage();
}

// สร้างโปรไฟล์ลูกไว้ใช้ในเทส แล้วลบทิ้งตอนจบ (cookie ของหน้านั้นส่งไปกับ request)
export async function createChild(page: Page, nickname: string) {
  const res = await page.request.post(`${API_URL}/api/children`, {
    data: { nickname, avatar: "rabbit", ageRangeId: await firstAgeRange(page), sessionLimitMin: 20 },
  });
  expect(res.status()).toBe(201);
  return ((await res.json()) as { child: { id: number } }).child.id;
}

export async function deleteChild(page: Page, id: number) {
  await page.request.delete(`${API_URL}/api/children/${id}`);
}

async function firstAgeRange(page: Page) {
  const res = await page.request.get(`${API_URL}/api/age-ranges`);
  return ((await res.json()) as { ageRanges: { id: number }[] }).ageRanges[0].id;
}
