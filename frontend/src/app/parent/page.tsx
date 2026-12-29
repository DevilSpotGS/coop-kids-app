"use client";

// หน้าแรกของผู้ปกครอง: รายการโปรไฟล์ลูก (S1-04, FR-02)
import Link from "next/link";
import { useEffect, useState } from "react";
import styles from "@/components/parent.module.css";
import { Avatar } from "@/components/Avatar";
import { api, type AgeRange, type Child } from "@/lib/api";
import { useUser } from "@/lib/useUser";

export default function ParentHome() {
  const { user, logout } = useUser();
  const [children, setChildren] = useState<Child[] | null>(null);
  const [ageRanges, setAgeRanges] = useState<AgeRange[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    Promise.all([api<{ children: Child[] }>("/api/children"), api<{ ageRanges: AgeRange[] }>("/api/age-ranges")])
      .then(([c, a]) => {
        setChildren(c.children);
        setAgeRanges(a.ageRanges);
      })
      .catch(() => setError("โหลดโปรไฟล์ไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้ง"));
  }, [user]);

  if (!user) return <main className={styles.page} />;

  const ageLabel = (id: number) => ageRanges.find((a) => a.id === id)?.label ?? "";

  return (
    <main className={styles.page}>
      <div className={styles.wrap}>
        <div className={styles.topbar}>
          <span style={{ width: 40 }} />
          <h1>โปรไฟล์ลูก</h1>
          <button className={styles.textButton} type="button" onClick={logout}>
            ออกจากระบบ
          </button>
        </div>
        <p className={styles.muted} style={{ textAlign: "center" }}>
          {user.email}
        </p>

        {error && <p className={styles.error}>{error}</p>}

        {children?.length === 0 && (
          <div className={styles.empty}>
            <p style={{ margin: "0 0 4px", fontWeight: 600 }}>ยังไม่มีโปรไฟล์ลูก</p>
            <p className={styles.muted}>เพิ่มโปรไฟล์ให้ลูกก่อนเริ่มฟังนิทาน</p>
          </div>
        )}

        {children?.map((c) => (
          <Link key={c.id} href={`/parent/children/${c.id}`} className={styles.card}>
            <Avatar id={c.avatar} />
            <div className={styles.cardBody}>
              <p className={styles.cardName}>{c.nickname}</p>
              <p className={styles.muted}>
                {ageLabel(c.ageRangeId)} · ครั้งละ {c.sessionLimitMin} นาที
              </p>
            </div>
            <span className={styles.chevron} aria-hidden="true">
              ›
            </span>
          </Link>
        ))}

        <Link href="/parent/children/new" className={styles.button}>
          + เพิ่มโปรไฟล์ลูก
        </Link>
        {children && children.length > 0 && (
          <Link href="/play" className={styles.textButton} style={{ textAlign: "center", padding: 12 }}>
            เปิดจอเด็ก (เลือกโปรไฟล์และฟังนิทาน)
          </Link>
        )}
        {children && children.length > 0 && (
          <Link href="/remote" className={styles.textButton} style={{ textAlign: "center", padding: 12 }}>
            📱 ใช้มือถือนี้ควบคุมจอเด็ก
          </Link>
        )}
      </div>
    </main>
  );
}
