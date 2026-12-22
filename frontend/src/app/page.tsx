"use client";

// หน้าแรกชั่วคราว: ตรวจว่า frontend เชื่อมกับ backend ได้
import Link from "next/link";
import { useEffect, useState } from "react";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4100";

export default function Home() {
  const [status, setStatus] = useState("กำลังตรวจสอบ...");

  useEffect(() => {
    fetch(`${API_URL}/api/health`)
      .then((res) => res.json())
      .then((data: { status: string }) => setStatus(data.status === "ok" ? "เชื่อมต่อ backend ได้" : "backend ตอบกลับผิดปกติ"))
      .catch(() => setStatus("เชื่อมต่อ backend ไม่ได้"));
  }, []);

  return (
    <main style={{ padding: 32 }}>
      <h1>Coop Kids App</h1>
      <p>สถานะ: {status}</p>
      <p>
        <Link href="/login">เข้าสู่ระบบผู้ปกครอง</Link> · <Link href="/register">สมัครสมาชิก</Link>
      </p>
    </main>
  );
}
