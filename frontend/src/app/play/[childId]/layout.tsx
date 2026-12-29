// ทุกหน้าของจอเด็กหลังเลือกโปรไฟล์ ใช้ห้องเชื่อมต่อเดียวกัน
import type { ReactNode } from "react";
import { KidRoomProvider } from "@/components/KidRoom";

export default function KidLayout({ children }: { children: ReactNode }) {
  return <KidRoomProvider>{children}</KidRoomProvider>;
}
