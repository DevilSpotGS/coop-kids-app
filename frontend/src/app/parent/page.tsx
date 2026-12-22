"use client";

// หน้าแรกของผู้ปกครองหลังเข้าสู่ระบบ (ชั่วคราว: หน้าโปรไฟล์ลูกจะมาแทนใน S1-04)
// ถ้ายังไม่เข้าสู่ระบบจะพากลับไปหน้าเข้าสู่ระบบ (TC-04)
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import styles from "@/components/auth.module.css";
import { Owl } from "@/components/Owl";
import { api, type User } from "@/lib/api";

export default function ParentHome() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    api<{ user: User }>("/api/auth/me")
      .then((data) => setUser(data.user))
      .catch(() => router.replace("/login"));
  }, [router]);

  async function logout() {
    await api("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    router.replace("/login");
  }

  if (!user) return <main className={styles.page} />;

  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <header className={styles.header}>
          <Owl size={90} />
          <h1 className={styles.title}>สวัสดีครับ</h1>
          <p className={styles.subtitle}>{user.email}</p>
        </header>
        <button className={styles.button} type="button" onClick={logout}>
          ออกจากระบบ
        </button>
      </div>
    </main>
  );
}
