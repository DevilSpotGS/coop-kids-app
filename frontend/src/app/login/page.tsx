"use client";

// หน้าเข้าสู่ระบบของผู้ปกครอง (S1-03, FR-01, ภาพที่ 18)
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import styles from "@/components/auth.module.css";
import { Owl } from "@/components/Owl";
import { api, ApiError, type User } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { user } = await api<{ user: User }>("/api/auth/login", { method: "POST", body: { email, password } });
      // กลับไปหน้าที่ต้องการก่อนเข้าสู่ระบบ (ถ้ามี) ไม่งั้นผู้ดูแลระบบไปหน้าจัดการนิทาน ผู้ปกครองไปหน้าโปรไฟล์ลูก
      const next = new URLSearchParams(window.location.search).get("next");
      const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : null;
      router.push(safeNext ?? (user.role === "admin" ? "/admin/stories" : "/parent"));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "เกิดข้อผิดพลาด");
      setLoading(false);
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <header className={styles.header}>
          <Owl />
          <h1 className={styles.title}>นิทานหยุดจอ</h1>
          <p className={styles.subtitle}>นิทานที่ชวนลูกลุกไปเล่น</p>
        </header>

        <form className={styles.form} onSubmit={onSubmit} noValidate>
          <label className={styles.field}>
            อีเมล
            <input className={styles.input} type="email" autoComplete="email" placeholder="ชื่ออีเมลของคุณ" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          <label className={styles.field}>
            รหัสผ่าน
            <input className={styles.input} type="password" autoComplete="current-password" placeholder="กรอกรหัสผ่าน" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </label>

          {error && <p className={styles.error} role="alert">{error}</p>}

          <button className={styles.button} type="submit" disabled={loading || !email || !password}>
            {loading ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ"}
          </button>
          <p className={styles.switch}>
            ยังไม่มีบัญชี? <Link href="/register">สมัครสมาชิก</Link>
          </p>
        </form>

        <footer className={styles.footer}>ปลอดโฆษณา · ออกแบบเพื่อเวลาครอบครัว</footer>
      </div>
    </main>
  );
}
