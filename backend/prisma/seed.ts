// ข้อมูลตั้งต้นของระบบ: ช่วงอายุ หมวดภารกิจ ภารกิจ บัญชีผู้ดูแลระบบ และนิทานตัวอย่าง 1 เรื่อง
// รันได้ซ้ำโดยไม่สร้างข้อมูลซ้ำ (ใช้ upsert)
// คำสั่ง: npm run db:seed -w backend
import "dotenv/config";
import bcrypt from "bcryptjs";
import { prisma } from "../src/db.js";

async function main() {
  // ---------- ช่วงอายุ ----------
  const ages = [
    { label: "3–4 ปี", minAge: 3, maxAge: 4 },
    { label: "4–5 ปี", minAge: 4, maxAge: 5 },
    { label: "5–6 ปี", minAge: 5, maxAge: 6 },
  ];
  for (const a of ages) {
    await prisma.ageRange.upsert({ where: { label: a.label }, update: a, create: a });
  }
  const ageMid = await prisma.ageRange.findUniqueOrThrow({ where: { label: "4–5 ปี" } });

  // ---------- หมวดภารกิจ ----------
  const categoryNames = ["ขยับร่างกาย", "ช่วยงานบ้าน", "เลียนเสียง"];
  for (const name of categoryNames) {
    await prisma.missionCategory.upsert({ where: { name }, update: {}, create: { name } });
  }
  const cat = async (name: string) => (await prisma.missionCategory.findUniqueOrThrow({ where: { name } })).id;

  // ---------- ภารกิจ ----------
  const missionData = [
    { title: "กระโดดเหมือนกระต่าย 5 ครั้ง", category: "ขยับร่างกาย", estMinutes: 1, key: "jump" },
    { title: "เก็บของเล่น 3 ชิ้นเข้ากล่อง", category: "ช่วยงานบ้าน", estMinutes: 2, key: "toys" },
    { title: "ทำเสียงช้างร้อง 3 ครั้ง", category: "เลียนเสียง", estMinutes: 1, key: "elephant" },
  ];
  const missionIds: number[] = [];
  for (const m of missionData) {
    const existing = await prisma.mission.findFirst({ where: { title: m.title } });
    const data = {
      title: m.title,
      categoryId: await cat(m.category),
      voiceUrl: `/media/missions/${m.key}.mp3`,
      iconUrl: `/media/missions/${m.key}.svg`,
      estMinutes: m.estMinutes,
    };
    const saved = existing
      ? await prisma.mission.update({ where: { id: existing.id }, data })
      : await prisma.mission.create({ data });
    missionIds.push(saved.id);
  }

  // ---------- บัญชีผู้ดูแลระบบ ----------
  const adminEmail = process.env.ADMIN_EMAIL ?? "admin@example.com";
  const adminPassword = process.env.ADMIN_PASSWORD ?? "change_me_admin";
  await prisma.parent.upsert({
    where: { email: adminEmail },
    update: { role: "admin" },
    create: { email: adminEmail, passwordHash: await bcrypt.hash(adminPassword, 10), role: "admin" },
  });

  // ---------- บัญชีผู้ปกครองสำหรับทดสอบ 2 บัญชี (ใช้กับ TC-07, TC-26 และ Playwright) ----------
  // ไม่สร้างเมื่อตั้ง SEED_TEST_PARENTS=false (เช่น ตอนติดตั้งใช้งานจริง)
  let testParents = 0;
  if (process.env.SEED_TEST_PARENTS !== "false") {
    const testPassword = process.env.TEST_PARENT_PASSWORD ?? "password123";
    for (const email of ["parent1@example.com", "parent2@example.com"]) {
      await prisma.parent.upsert({
        where: { email },
        update: {},
        create: { email, passwordHash: await bcrypt.hash(testPassword, 10), role: "parent" },
      });
      testParents++;
    }
  }

  // ---------- นิทานตัวอย่าง: กระต่ายหาแครอท 3 ตอน ตอนละ 2 ฉาก ----------
  // ภาพและเสียงอยู่ที่ frontend/public/media (บทนิทานฉบับเต็มอยู่ที่ docs/story-rabbit.md)
  const narrations = [
    ["เช้าวันนี้ แดดอุ่นสดใส เจ้ากระต่ายน้อยตื่นนอน แล้วยืดตัวสูงๆ", "ท้องของกระต่ายร้องจ๊อกๆ หิวจังเลย กระต่ายอยากกินแครอทหวานๆ"],
    ["กระต่ายวิ่งไปที่แปลงผัก แต่แครอทหายไปหมดเลย", "รอบแปลงผักมีของเล่นตกอยู่เต็มไปหมด กระต่ายมองหาแครอทไม่เจอ"],
    ["เพื่อนช้างเดินมา แล้วใช้งวงยาวๆ ชี้ไปที่พุ่มไม้", "หลังพุ่มไม้มีแครอทหัวใหญ่ กระต่ายกับช้างแบ่งกันกินอย่างมีความสุข"],
  ];
  const title = "กระต่ายหาแครอท";
  let story = await prisma.story.findFirst({ where: { title, ownerParentId: null } });
  if (!story) {
    story = await prisma.story.create({
      data: {
        title,
        coverUrl: "/media/stories/rabbit/cover.png",
        ageRangeId: ageMid.id,
        status: "published",
        parts: {
          create: [
            { orderNo: 1, title: "เช้าวันใหม่ของกระต่าย", missionId: missionIds[0] },
            { orderNo: 2, title: "แครอทหายไปไหน", missionId: missionIds[1] },
            { orderNo: 3, title: "เพื่อนช้างมาช่วย", missionId: missionIds[2] },
          ].map((p) => ({
            ...p,
            scenes: {
              create: [1, 2].map((s) => ({
                orderNo: s,
                imageUrl: `/media/stories/rabbit/p${p.orderNo}s${s}.png`,
                audioUrl: `/media/stories/rabbit/p${p.orderNo}s${s}.mp3`,
                narration: narrations[p.orderNo - 1][s - 1],
              })),
            },
          })),
        },
      },
    });
  }

  // ฐานข้อมูลที่ seed ไว้ก่อนหน้า: อัปเดตคำบรรยายของแต่ละฉากให้ตรงกับบทล่าสุด
  const parts = await prisma.storyPart.findMany({ where: { storyId: story.id }, include: { scenes: true } });
  for (const part of parts) {
    for (const scene of part.scenes) {
      const text = narrations[part.orderNo - 1]?.[scene.orderNo - 1];
      if (text && scene.narration !== text) {
        await prisma.storyScene.update({ where: { id: scene.id }, data: { narration: text } });
      }
    }
  }

  console.log(`seed เสร็จแล้ว: ช่วงอายุ 3, หมวดภารกิจ 3, ภารกิจ 3, ผู้ดูแลระบบ 1, ผู้ปกครองทดสอบ ${testParents}, นิทานตัวอย่าง 1 เรื่อง`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
