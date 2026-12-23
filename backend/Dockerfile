# Dockerfile ของ backend แบบ 2 ขั้น (multi-stage)
# ขั้นที่ 1 build TypeScript → JavaScript, ขั้นที่ 2 เก็บเฉพาะสิ่งที่ต้องใช้รัน (image เล็กลง)

# ---------- ขั้นที่ 1: build ----------
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json* ./
# ต้องมี schema ก่อน npm install เพราะ postinstall จะรัน prisma generate
COPY prisma ./prisma
COPY prisma.config.ts ./
RUN npm install
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

# ---------- ขั้นที่ 2: run ----------
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json* ./
COPY prisma ./prisma
COPY prisma.config.ts ./
RUN npm install --omit=dev
COPY --from=build /app/dist ./dist
# โฟลเดอร์เก็บไฟล์ที่อัปโหลด ให้ผู้ใช้ node เขียนได้
RUN mkdir -p /app/uploads && chown node:node /app/uploads
USER node
EXPOSE 4000
# อัปเดตโครงสร้างตารางตาม migration ล่าสุดก่อนเปิด API
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/index.js"]
