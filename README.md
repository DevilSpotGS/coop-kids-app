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
| `npm test` | รัน Unit Test ของ backend และ frontend (Vitest) |
| `npm run test:e2e -w frontend` | รันทดสอบในเบราว์เซอร์ด้วย Playwright (ต้องเปิดระบบไว้ก่อน ดูหัวข้อ Playwright) |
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
| `/play` | จอเด็ก: เลือกโปรไฟล์ → แสดงรหัส 6 หลักและ QR code ให้มือถือเชื่อมต่อ → เลือกนิทาน → เล่นทีละฉาก หยุดจอเมื่อจบตอน |
| `/remote` | มือถือผู้ปกครอง: เลือกจอที่รอเชื่อมต่อของบัญชีเดียวกัน หรือพิมพ์รหัส 6 หลัก (สแกน QR จะเปิด `/remote?code=...`) |
| `/remote/[code]` | มือถือผู้ปกครอง: เลือกนิทานและสั่งเริ่ม หยุด/เล่นต่อ รับภารกิจเมื่อจบตอน และกดยืนยันเพื่อปลดล็อกตอนถัดไป |
| `/admin/stories` | ผู้ดูแลระบบจัดการนิทาน ตอน ฉาก และอัปโหลดภาพ/เสียง |
| `/admin/missions` | ผู้ดูแลระบบจัดการคลังภารกิจ แยกหมวด (ไอคอน เสียงบอกภารกิจ เวลาโดยประมาณ) |

ทดลองบนคอมเครื่องเดียว: เปิดจอเด็กในหน้าต่างหนึ่ง และเปิด `/remote` ในหน้าต่างแบบไม่ระบุตัวตน (Incognito) อีกหน้าต่าง เข้าสู่ระบบบัญชีเดียวกันทั้งสองหน้าต่าง
ทดลองกับมือถือจริงในวง Wi-Fi เดียวกัน: ต้องตั้ง `NEXT_PUBLIC_API_URL` และ `CORS_ORIGIN` เป็น IP ของคอม (เช่น `http://192.168.1.10:4100`) แล้ว build frontend ใหม่ เพราะค่าเริ่มต้นเป็น `localhost` ซึ่งมือถือเข้าไม่ถึง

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
| GET | `/api/admin/mission-library` | (admin) ภารกิจแบบเต็ม พร้อมไอคอน เสียง และจำนวนตอนที่ใช้อยู่ |
| POST | `/api/admin/missions` | (admin) เพิ่มภารกิจ `{ title, categoryId, iconUrl, voiceUrl, estMinutes }` (1–30 นาที) |
| PUT/DELETE | `/api/admin/missions/:id` | (admin) แก้ไข / ลบภารกิจ (ผูกกับตอนนิทานอยู่ได้ 409) |
| GET/POST | `/api/admin/mission-categories` | (admin) หมวดภารกิจ / เพิ่มหมวด `{ name }` (ชื่อซ้ำได้ 409) |
| POST | `/api/uploads` | (admin) อัปโหลดไฟล์ในช่อง `file` รับ PNG, JPG, WEBP, MP3, M4A, OGG, WAV ไม่เกิน 10 MB ได้ `{ url }` |
| GET | `/uploads/<ชื่อไฟล์>` | เปิดไฟล์ที่อัปโหลดแล้ว |
| POST | `/api/rooms` | จอเด็กสร้างห้อง `{ childId }` ได้รหัสห้อง 6 หลัก ใช้ได้ 15 นาที (ลูกของคนอื่นได้ 403) |
| GET | `/api/rooms` | จอเด็กที่รอเชื่อมต่อของบัญชีที่เข้าสู่ระบบอยู่ (ให้มือถือเลือก) |

ใน Docker ไฟล์ที่อัปโหลดเก็บใน volume `uploads_data` จึงยังอยู่หลังรีสตาร์ตคอนเทนเนอร์

### Socket.IO (พอร์ตเดียวกับ API)
ต้องเข้าสู่ระบบก่อน (ใช้ cookie เดียวกับ API) ผู้ปกครองเข้าได้เฉพาะห้องของลูกตัวเอง
| Event | ทิศทาง | ข้อมูล |
|---|---|---|
| (เชื่อมต่อ) | จอเด็ก → เซิร์ฟเวอร์ | เชื่อมด้วย `auth: { role: "kid", roomCode }` จะเข้าห้องทันที |
| `room:join` | มือถือ → เซิร์ฟเวอร์ | `{ roomCode }` ได้ ack `{ ok, roomCode, childId }` หรือ `{ ok: false, error }` |
| `room:join` | เซิร์ฟเวอร์ → ทุกจอในห้อง | `{ roomCode, connected: true }` เมื่อมือถือเข้าห้องสำเร็จ |
| `room:error` | เซิร์ฟเวอร์ → จอเด็ก | ข้อความ error ถ้ารหัสห้องใช้ไม่ได้ แล้วตัดการเชื่อมต่อ |
| `story:start` | จอเด็กหรือมือถือ → ทุกจอในห้อง | `{ storyId, paused? }` เริ่มเล่นนิทาน (จอเด็กเปิดเรื่องนั้น) จอเด็กส่งซ้ำพร้อม `paused` เมื่อเชื่อมใหม่ |
| `part:ended` | จอเด็ก → มือถือ | `{ storyId, partId, partNo, partCount, mission }` จบตอนแล้ว รอภารกิจ |
| `mission:confirm` | มือถือ → จอเด็ก | `{ partId }` ผู้ปกครองยืนยันภารกิจ จอเด็กเล่นตอนถัดไป |
| `story:pause` | มือถือ → จอเด็ก | `{ paused }` หยุด / เล่นต่อ |
| `room:leave` | เซิร์ฟเวอร์ → อีกฝั่งในห้อง | `{ role }` จอเด็กหรือมือถือหลุดการเชื่อมต่อ |
| `part:start` | จอเด็ก → เซิร์ฟเวอร์ | `{ storyId, partId }` เริ่มฟังตอนนี้ (บันทึก listen_logs) |
| `session:start` | เซิร์ฟเวอร์ → ทุกจอในห้อง | `{ endsAt, limitMin }` เริ่มรอบการใช้งาน (เริ่มเมื่อ `story:start` ครั้งแรกของรอบ) |
| `session:end` | มือถือ → เซิร์ฟเวอร์ → ทุกจอ | ผู้ปกครองกดจบรอบ หรือฟังจบเรื่อง ได้ `{ reason, minutes, missions }` |
| `session:timeout` | เซิร์ฟเวอร์ → ทุกจอในห้อง | ครบเวลาใช้จอตามโปรไฟล์เด็ก `{ reason: "timeout", minutes, missions }` |

หลุดการเชื่อมต่อ (Flow 4): จอเด็กเก็บตอนและฉากล่าสุดไว้ในเบราว์เซอร์ (sessionStorage) 30 นาที รีเฟรชหน้าแล้วกลับเข้าห้องเดิมและเล่นต่อจากจุดเดิม ถ้ามือถือยังเชื่อมอยู่ เซิร์ฟเวอร์แจ้ง `room:join` ให้ทั้งสองฝั่ง แล้วจอเด็กส่งสถานะล่าสุด (`story:start`, `part:ended`) ให้มือถือ มือถือที่หลุดจะเชื่อมใหม่และเข้าห้องเดิมเอง

รอบการใช้งาน (S4): นับเวลาตามเวลาจริงตั้งแต่เริ่มเล่น (รวมช่วงทำภารกิจและช่วงหยุด) บันทึกลง `screen_sessions` พร้อมสาเหตุที่จบ (`timeout`, `parent_end`, `story_end`) ตอนที่ฟังลง `listen_logs` และภารกิจลง `mission_logs` (pending เมื่อจบตอน, confirmed เมื่อผู้ปกครองยืนยัน) จบรอบแล้วจอเด็กแสดงหน้าพักที่ไม่มีปุ่มเล่นต่อ จอเด็กเริ่มนิทานเองไม่ได้จนกว่าผู้ปกครองจะเริ่มรอบใหม่จากมือถือ ตัวนับเวลาอยู่ในหน่วยความจำของ backend ถ้ารีสตาร์ต backend ระหว่างเล่น รอบนั้นจะไม่ถูกปิดอัตโนมัติ

คำสั่งที่ส่งผิดบทบาท (เช่น จอเด็กส่ง `mission:confirm`) หรือข้อมูลไม่ครบ ได้ ack `{ ok: false, error }` และไม่ถูกส่งต่อ

API โปรไฟล์เด็กต้องเข้าสู่ระบบก่อน (ไม่มี cookie ได้ 401) ค่า `avatar` ต้องเป็นหนึ่งใน `rabbit, elephant, owl, bear, cat, turtle` และ `sessionLimitMin` อยู่ระหว่าง 10–60

หน้าเว็บต้องเรียก API ด้วย `fetch(url, { credentials: "include" })` เพื่อให้ส่ง cookie ไปด้วย

## Playwright (ทดสอบในเบราว์เซอร์จริง)
เทสอยู่ใน `frontend/e2e` เปิด 2 หน้าต่างพร้อมกัน (จอเด็กขนาดแท็บเล็ต + มือถือผู้ปกครอง) แล้วทดสอบการเชื่อมต่อ สั่งเล่นนิทาน ยืนยันภารกิจ และหยุด/เล่นต่อ
1. เปิดระบบ: `docker compose up --build` และ seed แล้ว (`npm run db:seed -w backend` ใช้บัญชีทดสอบ `parent1@example.com`, `parent2@example.com`)
2. ติดตั้งเบราว์เซอร์ครั้งแรก: `cd frontend` แล้ว `npx playwright install chromium`
3. รัน: `npm run test:e2e -w frontend` ดูรายงาน: `npx playwright show-report` ในโฟลเดอร์ frontend

เทสสร้างโปรไฟล์ลูกชั่วคราวแล้วลบทิ้งตอนจบ เปลี่ยนที่อยู่ระบบได้ด้วย `E2E_BASE_URL` และ `E2E_API_URL`

## ที่จะเพิ่มต่อ
หน้าสรุปเวลาใช้จอและภารกิจรายวัน/รายสัปดาห์ (Sprint 5)
