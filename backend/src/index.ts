// จุดเริ่มต้นของ backend: เปิดพอร์ตรอรับ request
import { createApp } from "./app.js";

const port = Number(process.env.PORT ?? 4000);

createApp().listen(port, () => {
  console.log(`Backend พร้อมใช้งานที่ http://localhost:${port}`);
});
