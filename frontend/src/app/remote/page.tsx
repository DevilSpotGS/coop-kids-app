"use client";

// มือถือผู้ปกครอง: เชื่อมต่อกับจอเด็ก (S3-03, Flow 1 ข้อ 4)
// มี 3 ทาง: เลือกจอที่รอเชื่อมต่อของบัญชีเดียวกัน (แบบจับคู่ YouTube กับทีวี), สแกน QR code หรือพิมพ์รหัส 6 หลัก (แบบ Kahoot!)
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { Avatar } from "@/components/Avatar";
import styles from "@/components/remote.module.css";
import { api } from "@/lib/api";
import { useUser } from "@/lib/useUser";

type WaitingRoom = { roomCode: string; childId: number; nickname: string; avatar: string };

export default function RemotePage() {
  return (
    <Suspense>
      <Remote />
    </Suspense>
  );
}

function Remote() {
  const router = useRouter();
  const codeFromQr = useSearchParams().get("code");
  const { user } = useUser();
  const [rooms, setRooms] = useState<WaitingRoom[] | null>(null);
  const [code, setCode] = useState("");

  // สแกน QR แล้วเปิดหน้านี้พร้อมรหัส ไปหน้าควบคุมทันที
  useEffect(() => {
    if (user && codeFromQr && /^\d{6}$/.test(codeFromQr)) router.replace(`/remote/${codeFromQr}`);
  }, [user, codeFromQr, router]);

  // จอที่รอเชื่อมต่อของบัญชีนี้ โหลดใหม่ทุก 5 วินาที เผื่อเพิ่งเปิดจอเด็ก
  useEffect(() => {
    if (!user) return;
    const load = () => api<{ rooms: WaitingRoom[] }>("/api/rooms").then((d) => setRooms(d.rooms)).catch(() => setRooms([]));
    load();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, [user]);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (/^\d{6}$/.test(code)) router.push(`/remote/${code}`);
  }

  if (!user) return <main className={styles.page} />;

  return (
    <main className={styles.page}>
      <div className={styles.wrap}>
        <h1 className={styles.title}>เชื่อมต่อจอของลูก</h1>
        <p className={styles.muted} style={{ textAlign: "center" }}>
          เปิดหน้าเลือกนิทานบนจอที่ให้ลูกดูก่อน แล้วเลือกจอด้านล่าง
        </p>

        <p className={styles.section}>จอที่รอเชื่อมต่อ</p>
        {rooms?.map((r) => (
          <button key={r.roomCode} type="button" className={styles.option} onClick={() => router.push(`/remote/${r.roomCode}`)}>
            <Avatar id={r.avatar} size={56} />
            <span style={{ flex: 1 }}>
              <strong style={{ fontSize: 18 }}>{r.nickname}</strong>
              <span className={styles.muted} style={{ display: "block" }}>
                รหัส {r.roomCode.slice(0, 3)} {r.roomCode.slice(3)}
              </span>
            </span>
            <span style={{ color: "#4c6650", fontWeight: 600 }}>เชื่อมต่อ ›</span>
          </button>
        ))}
        {rooms?.length === 0 && (
          <div className={styles.card}>
            <p className={styles.muted}>ยังไม่มีจอที่รอเชื่อมต่อ เปิดจอเด็กแล้วเลือกโปรไฟล์ลูกก่อน หน้านี้จะขึ้นเองภายใน 5 วินาที</p>
          </div>
        )}

        <p className={styles.section}>หรือพิมพ์รหัส 6 หลักบนจอเด็ก</p>
        <form className={styles.card} onSubmit={submit}>
          <input
            className={styles.codeInput}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="000000"
            aria-label="รหัสเชื่อมต่อ 6 หลัก"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          />
          <button className={styles.button} type="submit" disabled={code.length !== 6}>
            เชื่อมต่อ
          </button>
        </form>
        <p className={styles.muted} style={{ textAlign: "center" }}>
          📷 หรือใช้กล้องมือถือสแกน QR code บนจอเด็กได้เลย
        </p>
      </div>
    </main>
  );
}
