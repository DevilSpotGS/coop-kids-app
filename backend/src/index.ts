// จุดเริ่มต้นของ backend: เปิดพอร์ตรอรับ HTTP request และ Socket.IO บนพอร์ตเดียวกัน
import { createServer } from "node:http";
import { createApp } from "./app.js";
import { attachSocket } from "./realtime/socket.js";
import { prismaRoomRepository } from "./repositories/rooms.js";
import { prismaSessionRepository } from "./repositories/sessions.js";

const port = Number(process.env.PORT ?? 4000);

const server = createServer(createApp());
attachSocket(server, prismaRoomRepository, undefined, { sessions: prismaSessionRepository });

server.listen(port, () => {
  console.log(`Backend พร้อมใช้งานที่ http://localhost:${port}`);
});
