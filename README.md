# coop-kids-app

โปรเจกต์จบสหกิจศึกษา: **ระบบนิทานหยุดจอสำหรับเด็กอนุบาล** (Pause-to-Act Story)
เว็บแอป 2 หน้าจอ: จอเด็กเล่นนิทานทีละฉาก หยุดจอเมื่อจบตอนให้เด็กทำภารกิจจริง และมือถือผู้ปกครองกดปลดล็อกตอนต่อไป

## Stack
- Frontend: Next.js 16 + React 19 + TypeScript (พอร์ต 3100)
- Backend: Express 5 + TypeScript + Prisma 7 + Zod (พอร์ต 4100)
- Database: MySQL 8.4 (พอร์ต 3307) 12 ตารางตาม ER หลังทำ 3NF ในเอกสาร SA
- Docker Compose, Vitest + Supertest, GitHub Actions

## เริ่มใช้งานครั้งแรก
1. คัดลอก `.env.example` เป็น `.env` แล้วเปลี่ยนรหัสผ่านและ `JWT_SECRET`
2. ติดตั้ง package (จะรัน `prisma generate` ให้อัตโนมัติ)
   ```
   npm install
   ```
3. เปิดเฉพาะฐานข้อมูล แล้วสร้างตารางครั้งแรก
   ```
   docker compose up -d db
   ```
   สร้างไฟล์ `backend/.env` ใส่บรรทัด
   `DATABASE_URL=mysql://root:change_me_root@localhost:3307/kids_db`
   (ถ้าจะรัน backend นอก Docker ให้ใส่ `JWT_SECRET=...` ในไฟล์นี้ด้วย)
   แล้วรัน
   ```
   npm run db:migrate -w backend -- --name init
   npm run db:seed -w backend
   ```
   คำสั่งแรกสร้างโฟลเดอร์ `backend/prisma/migrations` (ต้อง commit ขึ้น Git ด้วย)
4. เปิดทั้งระบบ
   ```
   docker compose up --build
   ```
   backend จะรัน `prisma migrate deploy` ก่อนเปิด API ทุกครั้ง
5. เปิด http://localhost:3100 (ควรขึ้น "เชื่อมต่อ backend ได้") และตรวจ API ที่ http://localhost:4100/api/health

## คำสั่งที่ใช้บ่อย
| คำสั่ง | ทำอะไร |
|---|---|
| `npm run dev` | รัน backend และ frontend บนเครื่อง (ไม่ใช้ Docker) |
| `npm test` | รัน Unit Test ของ backend |
| `npm run db:migrate -w backend -- --name <ชื่อ>` | สร้าง migration ใหม่หลังแก้ `schema.prisma` |
| `npm run db:seed -w backend` | ใส่ข้อมูลตั้งต้น (ช่วงอายุ หมวดภารกิจ ภารกิจ ผู้ดูแลระบบ นิทานตัวอย่าง) |
| `npm run db:studio -w backend` | เปิด Prisma Studio ดูข้อมูลในตาราง |

## โครงสร้าง backend
```
backend/
  prisma/schema.prisma      โครงสร้าง 12 ตาราง
  prisma/seed.ts            ข้อมูลตั้งต้น
  prisma.config.ts          ตั้งค่า Prisma 7
  src/db.ts                 Prisma Client (ต่อ MySQL ผ่าน adapter mariadb)
  src/lib/sessionTime.ts    คำนวณเวลาใช้จอ (นับตามเวลาจริง รวมช่วงหยุด)
  src/lib/avatars.ts        ตัวละครประจำตัวที่ให้เลือกแทนรูปถ่ายเด็ก
  src/lib/auth.ts           เข้ารหัสรหัสผ่าน (bcrypt) และสร้าง/ตรวจ JWT
  src/middleware/           requireAuth, requireAdmin
  src/repositories/         อ่าน/เขียนฐานข้อมูล (test ใช้ตัวจำลองแทนได้)
  src/routes/               เส้นทาง API
  src/validation/           ตรวจข้อมูลที่ส่งเข้า API ด้วย Zod
  tests/                    Unit Test (Vitest)
```

## หน้าเว็บที่มีแล้ว
| หน้า | ใช้ทำอะไร |
|---|---|
| `/login`, `/register` | ผู้ปกครองเข้าสู่ระบบ / สมัครสมาชิก (admin เข้าแล้วไปหน้าจัดการนิทาน) |
| `/parent` | รายการโปรไฟล์ลูก เพิ่ม แก้ไข ลบ |
| `/play` | จอเด็ก: เลือกโปรไฟล์ → เลือกนิทานจากภาพปก → เล่นนิทานทีละฉาก หยุดจอเมื่อจบตอน |
| `/admin/stories` | ผู้ดูแลระบบจัดการนิทาน ตอน ฉาก และอัปโหลดภาพ/เสียง |

ระหว่างที่ยังไม่มีมือถือผู้ปกครอง (Socket.IO ใน Sprint 3) เปิดตัวเล่นด้วย `?dev=1` ต่อท้าย URL จะมีปุ่มจำลอง "ยืนยันภารกิจ" และ "หยุด/เล่นต่อ"

## API ที่มีแล้ว
| Method | Path | ทำอะไร |
|---|---|---|
| GET | `/api/health` | ตรวจว่า API ทำงาน |
| POST | `/api/auth/register` | สมัครสมาชิก `{ email, password }` (รหัสผ่าน 8–72 ตัว) ได้ 201, อีเมลซ้ำได้ 409 |
| POST | `/api/auth/login` | เข้าสู่ระบบ ได้ cookie `token` (httpOnly, อายุ 7 วัน), ผิดได้ 401 |
| POST | `/api/auth/logout` | ออกจากระบบ ล้าง cookie ได้ 204 |
| GET | `/api/auth/me` | ข้อมูลผู้ใช้ที่เข้าสู่ระบบอยู่ ยังไม่เข้าได้ 401 |
| GET | `/api/age-ranges` | ช่วงอายุสำหรับฟอร์มโปรไฟล์เด็ก |
| GET | `/api/children` | โปรไฟล์ลูกของผู้ปกครองที่เข้าสู่ระบบ |
| POST | `/api/children` | สร้างโปรไฟล์ `{ nickname, avatar, ageRangeId, sessionLimitMin }` ได้ 201 |
| GET/PUT/DELETE | `/api/children/:id` | ดู แก้ไข ลบโปรไฟล์ ของครอบครัวอื่นได้ 403 ไม่มีได้ 404 |

| GET | `/api/stories` | นิทานที่เผยแพร่แล้ว สำหรับจอเด็กเลือกจากภาพปก (ต้องเข้าสู่ระบบ) |
| GET | `/api/stories/:id` | นิทานพร้อมตอน ฉาก และภารกิจท้ายตอน สำหรับตัวเล่น (ฉบับร่างได้ 404) |
| GET/POST | `/api/admin/stories` | (admin) รายการนิทาน / สร้างนิทาน `{ title, coverUrl, ageRangeId, status }` |
| GET/PUT/DELETE | `/api/admin/stories/:id` | (admin) ดูพร้อมตอนและฉาก / แก้ไข (เผยแพร่ได้เมื่อทุกตอนมีฉาก) / ลบ |
| POST | `/api/admin/stories/:id/parts` | (admin) เพิ่มตอนต่อท้าย `{ title, missionId }` |
| PUT/DELETE | `/api/admin/parts/:id` | (admin) แก้ไข / ลบตอน |
| POST | `/api/admin/parts/:id/scenes` | (admin) เพิ่มฉากต่อท้าย `{ imageUrl, audioUrl, narration? }` |
| PUT/DELETE | `/api/admin/scenes/:id` | (admin) แก้ไข / ลบฉาก |
| GET | `/api/admin/missions` | (admin) รายการภารกิจสำหรับผูกท้ายตอน |
| POST | `/api/uploads` | (admin) อัปโหลดไฟล์ในช่อง `file` รับ PNG, JPG, WEBP, MP3, M4A, OGG, WAV ไม่เกิน 10 MB ได้ `{ url }` |
| GET | `/uploads/<ชื่อไฟล์>` | เปิดไฟล์ที่อัปโหลดแล้ว |

ใน Docker ไฟล์ที่อัปโหลดเก็บใน volume `uploads_data` จึงยังอยู่หลังรีสตาร์ตคอนเทนเนอร์

API โปรไฟล์เด็กต้องเข้าสู่ระบบก่อน (ไม่มี cookie ได้ 401) ค่า `avatar` ต้องเป็นหนึ่งใน `rabbit, elephant, owl, bear, cat, turtle` และ `sessionLimitMin` อยู่ระหว่าง 10–60

หน้าเว็บต้องเรียก API ด้วย `fetch(url, { credentials: "include" })` เพื่อให้ส่ง cookie ไปด้วย

## ที่จะเพิ่มต่อ
Socket.IO (จอเด็ก + มือถือผู้ปกครอง), Tailwind, Framer Motion, Playwright
