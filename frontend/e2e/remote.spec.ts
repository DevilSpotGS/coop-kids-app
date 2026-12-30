// ทดสอบ 2 หน้าต่างพร้อมกัน: จอเด็ก (แท็บเล็ต/ทีวี) กับมือถือผู้ปกครอง (S3-02 ถึง S3-05, TC-13, TC-14)
// ต้องรันระบบไว้ก่อน (docker compose up) และ seed ข้อมูลแล้ว (npm run db:seed -w backend)
import { expect, test, type Page } from "@playwright/test";
import { createChild, deleteChild, login, newWindow, PARENT_1, PARENT_2 } from "./helpers";

const TABLET = { width: 1180, height: 820 };
const PHONE = { width: 390, height: 844 };

let kid: Page;
let phone: Page;
let childId: number;
const nickname = `ทดสอบ${Date.now() % 100000}`;

test.beforeEach(async ({ browser }) => {
  kid = await newWindow(browser, TABLET);
  phone = await newWindow(browser, PHONE);
  await login(kid, PARENT_1);
  childId = await createChild(kid, nickname);
});

test.afterEach(async () => {
  if (childId) await deleteChild(kid, childId);
  await kid?.context().close();
  await phone?.context().close();
});

async function openKidScreen() {
  await kid.goto(`/play/${childId}`);
  const code = await kid.getByTestId("room-code").getAttribute("data-code");
  expect(code).toMatch(/^\d{6}$/);
  return code!;
}

test("จอเด็กแสดงรหัส 6 หลักและ QR code", async () => {
  await openKidScreen();
  await expect(kid.getByAltText("QR code สำหรับเชื่อมต่อมือถือผู้ปกครอง")).toBeVisible();
});

test("สแกน QR แล้วเข้าสู่ระบบ มือถือเชื่อมกับจอเด็กได้ และสั่งเล่นนิทานจนปลดล็อกตอนถัดไป", async () => {
  const code = await openKidScreen();

  // ลิงก์ใน QR: มือถือยังไม่ได้เข้าสู่ระบบ ระบบพาไปเข้าสู่ระบบก่อน แล้วกลับมาที่หน้าควบคุม
  await phone.goto(`/remote?code=${code}`);
  await expect(phone).toHaveURL(/\/login\?next=/);
  await phone.waitForLoadState("networkidle");
  await phone.getByLabel("อีเมล").fill(PARENT_1);
  await phone.getByLabel("รหัสผ่าน").fill(process.env.TEST_PARENT_PASSWORD ?? "password123");
  await phone.getByRole("button", { name: "เข้าสู่ระบบ" }).click();
  await expect(phone).toHaveURL(new RegExp(`/remote/${code}$`));
  await expect(phone.getByTestId("remote-status")).toContainText("เชื่อมต่อแล้ว");
  await expect(kid.getByTestId("phone-connected")).toBeVisible();

  // มือถือเลือกนิทานและกดเริ่ม จอเด็กเปิดนิทานเรื่องนั้น
  await phone.getByRole("button", { name: /กระต่ายหาแครอท/ }).click();
  await phone.getByRole("button", { name: "เริ่มเล่นนิทาน" }).click();
  await expect(kid).toHaveURL(/\/stories\/\d+$/);
  await expect(kid.getByText("ตอนที่ 1 / 3")).toBeVisible();
  await expect(phone.getByTestId("playing-title")).toHaveText("กระต่ายหาแครอท");

  // จบตอน: จอเด็กหยุดรอ มือถือได้รับภารกิจ
  await expect(kid.getByTestId("waiting-mission")).toBeVisible({ timeout: 60_000 });
  await expect(phone.getByTestId("mission-card")).toBeVisible();

  // ผู้ปกครองยืนยันภารกิจ จอเด็กเล่นตอนที่ 2
  await phone.getByRole("button", { name: /ปลดล็อกตอนต่อไป/ }).click();
  await expect(kid.getByTestId("waiting-mission")).toBeHidden();
  await expect(kid.getByText("ตอนที่ 2 / 3")).toBeVisible();

  // หยุดนิทานจากมือถือ แล้วเล่นต่อ
  await phone.getByRole("button", { name: "หยุดนิทาน" }).click();
  await expect(phone.getByRole("button", { name: "เล่นต่อ" })).toBeVisible();
  await phone.getByRole("button", { name: "เล่นต่อ" }).click();
  await expect(phone.getByRole("button", { name: "หยุดนิทาน" })).toBeVisible();
});

test("มือถือที่เข้าสู่ระบบบัญชีเดียวกัน เห็นจอที่รอเชื่อมต่อและกดเชื่อมได้", async () => {
  const code = await openKidScreen();
  await login(phone, PARENT_1);
  await phone.goto("/remote");
  const screen = phone.getByRole("button", { name: new RegExp(nickname) });
  await expect(screen).toContainText(`${code.slice(0, 3)} ${code.slice(3)}`);
  await screen.click();
  await expect(phone.getByTestId("remote-status")).toContainText("เชื่อมต่อแล้ว");
});

test("พิมพ์รหัสผิด หรือรหัสของครอบครัวอื่น เชื่อมต่อไม่ได้", async () => {
  const code = await openKidScreen();

  await login(phone, PARENT_1);
  await phone.goto("/remote");
  await phone.getByLabel("รหัสเชื่อมต่อ 6 หลัก").fill("000000");
  await phone.getByRole("button", { name: "เชื่อมต่อ", exact: true }).click();
  await expect(phone.getByText("เชื่อมต่อไม่สำเร็จ")).toBeVisible();

  // ผู้ปกครองอีกบัญชีพิมพ์รหัสจอของครอบครัวนี้ (TC-14)
  const other = await newWindow(phone.context().browser()!, PHONE);
  await login(other, PARENT_2);
  await other.goto(`/remote/${code}`);
  await expect(other.getByText("เชื่อมต่อไม่สำเร็จ")).toBeVisible();
  await expect(kid.getByTestId("phone-connected")).toBeHidden();
  await other.context().close();
});

test("จอเด็กรีเฟรชหน้าหรือมือถือรีเฟรชหน้า นิทานเล่นต่อจากจุดเดิม (S3-06, Flow 4)", async () => {
  const code = await openKidScreen();
  await login(phone, PARENT_1);
  await phone.goto(`/remote/${code}`);
  await expect(phone.getByTestId("remote-status")).toContainText("เชื่อมต่อแล้ว");
  await phone.getByRole("button", { name: /กระต่ายหาแครอท/ }).click();
  await phone.getByRole("button", { name: "เริ่มเล่นนิทาน" }).click();
  await expect(kid.getByTestId("waiting-mission")).toBeVisible({ timeout: 60_000 });
  await expect(phone.getByTestId("mission-card")).toBeVisible();

  // จอเด็กรีเฟรชระหว่างรอภารกิจ: ยังอยู่หน้ารอภารกิจตอนที่ 1 และมือถือยังเห็นภารกิจ
  await kid.reload();
  await expect(kid.getByTestId("waiting-mission")).toBeVisible();
  await expect(kid.getByText("ตอนที่ 1 / 3")).toBeVisible();
  await expect(kid.getByTestId("pairing-card")).toBeHidden();
  await expect(phone.getByTestId("mission-card")).toBeVisible();
  await expect(phone.getByTestId("kid-away")).toBeHidden();

  // มือถือรีเฟรช: ได้ภารกิจที่รออยู่กลับมา แล้วกดยืนยันต่อได้
  await phone.reload();
  await expect(phone.getByTestId("mission-card")).toBeVisible();
  await phone.getByRole("button", { name: /ปลดล็อกตอนต่อไป/ }).click();
  await expect(kid.getByText("ตอนที่ 2 / 3")).toBeVisible();

  // หยุดไว้แล้วจอเด็กรีเฟรช: ยังหยุดอยู่ที่ตอนที่ 2 และมือถือแสดงปุ่มเล่นต่อ
  await phone.getByRole("button", { name: "หยุดนิทาน" }).click();
  await kid.reload();
  await expect(kid.getByText("ตอนที่ 2 / 3")).toBeVisible();
  await expect(kid.getByText("พักนิทานสักครู่")).toBeVisible();
  await expect(phone.getByRole("button", { name: "เล่นต่อ" })).toBeVisible();
});

test("ผู้ปกครองกดจบรอบ จอเด็กไปหน้าพัก มือถือเห็นสรุป และเริ่มรอบใหม่ได้ (S4-04, Flow 4)", async () => {
  const code = await openKidScreen();
  await login(phone, PARENT_1);
  await phone.goto(`/remote/${code}`);
  await phone.getByRole("button", { name: /กระต่ายหาแครอท/ }).click();
  await phone.getByRole("button", { name: "เริ่มเล่นนิทาน" }).click();
  await expect(kid).toHaveURL(/\/stories\/\d+$/);
  await expect(phone.getByTestId("time-left")).toContainText("เหลือเวลาดูจออีก");

  // กด 2 ครั้งเพื่อยืนยันการจบรอบ
  await phone.getByRole("button", { name: "จบรอบนี้" }).click();
  await phone.getByRole("button", { name: "แตะอีกครั้งเพื่อจบรอบ" }).click();
  await expect(kid.getByTestId("rest-screen")).toHaveAttribute("data-reason", "parent_end");
  await expect(phone.getByTestId("session-summary")).toHaveText("จบรอบนี้แล้ว");

  // จอเด็กรีเฟรชหรือกดย้อนกลับ ก็ยังอยู่หน้าพัก
  await kid.reload();
  await expect(kid.getByTestId("rest-screen")).toBeVisible();
  await kid.goto(`/play/${childId}`);
  await expect(kid.getByTestId("rest-screen")).toBeVisible();

  // ผู้ปกครองเริ่มรอบใหม่จากมือถือ
  await phone.getByRole("button", { name: "เริ่มรอบใหม่" }).click();
  await phone.getByRole("button", { name: /กระต่ายหาแครอท/ }).click();
  await phone.getByRole("button", { name: "เริ่มเล่นนิทาน" }).click();
  await expect(kid.getByTestId("rest-screen")).toBeHidden();
  await expect(kid.getByText("ตอนที่ 1 / 3")).toBeVisible();
});
