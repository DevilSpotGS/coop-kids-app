"use client";

// จอเด็ก: เลือกโปรไฟล์ (Flow 1, Figma ภาพที่ 13) ผู้ปกครองต้องเข้าสู่ระบบบนจอนี้ก่อน
// ส่วนจับคู่กับมือถือด้วย QR code จะเพิ่มใน Sprint 3 (S3-02)
import Link from "next/link";
import { useEffect, useState } from "react";
import styles from "@/components/kid.module.css";
import { Avatar } from "@/components/Avatar";
import { KidBar } from "@/components/KidBar";
import { api, type Child } from "@/lib/api";
import { useUser } from "@/lib/useUser";

export default function PlayHome() {
  const { user } = useUser();
  const [children, setChildren] = useState<Child[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    api<{ children: Child[] }>("/api/children")
      .then((d) => setChildren(d.children))
      .catch(() => setError("โหลดโปรไฟล์ไม่สำเร็จ"));
  }, [user]);

  return (
    <main className={styles.screen}>
      <div className={styles.frame}>
        <KidBar title="ใครจะฟังนิทานวันนี้" />
        {error && <p className={styles.error}>{error}</p>}
        <div className={styles.profiles}>
          {children?.map((c) => (
            <Link key={c.id} href={`/play/${c.id}`} className={styles.profile}>
              <Avatar id={c.avatar} size={110} />
              {c.nickname}
            </Link>
          ))}
          {children?.length === 0 && (
            <div style={{ textAlign: "center" }}>
              <p>ยังไม่มีโปรไฟล์ลูก</p>
              <Link href="/parent/children/new" className={styles.bigButton}>
                ให้ผู้ปกครองเพิ่มโปรไฟล์
              </Link>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
