"use client";

// หน้าสมัครสมาชิกของผู้ปกครอง (S1-03, FR-01, ภาพที่ 19)
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import styles from "@/components/auth.module.css";
import { Owl } from "@/components/Owl";
import { api, ApiError, type User } from "@/lib/api";

// ตรวจในหน้าเว็บก่อนส่ง (backend ตรวจซ้ำอีกครั้งด้วย Zod)
function validate(password: string, confirm: string, accepted: boolean) {
  if (password.length < 8) return "รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร";
  if (password !== confirm) return "รหัสผ่านทั้งสองช่องไม่ตรงกัน";
  if (!accepted) return "กรุณายอมรับเงื่อนไขการใช้งานและนโยบายความเป็นส่วนตัว";
  return "";
}

export default function RegisterPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const problem = validate(password, confirm, accepted);
    setError(problem);
    if (problem) return;

    setLoading(true);
    try {
      await api<{ user: User }>("/api/auth/register", { method: "POST", body: { email, password } });
      router.push("/parent");
    } catch (err) {
      setError(err instanceof ApiError ? [err.message, ...err.details].join(" · ") : "เกิดข้อผิดพลาด");
      setLoading(false);
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <header className={styles.header}>
          <Owl size={90} />
          <h1 className={styles.title}>สมัครสมาชิก</h1>
          <p className={styles.subtitle}>เริ่มสร้างช่วงเวลานิทานที่ดีต่อสายตา</p>
        </header>

        <form className={styles.form} onSubmit={onSubmit} noValidate>
          <label className={styles.field}>
            อีเมล
            <input className={styles.input} type="email" autoComplete="email" placeholder="ชื่ออีเมลของคุณ" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          <label className={styles.field}>
            รหัสผ่าน
            <input className={styles.input} type="password" autoComplete="new-password" placeholder="ตั้งรหัสผ่าน (อย่างน้อย 8 ตัวอักษร)" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </label>
          <label className={styles.field}>
            ยืนยันรหัสผ่าน
            <input className={styles.input} type="password" autoComplete="new-password" placeholder="กรอกรหัสผ่านอีกครั้ง" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
          </label>
          <label className={styles.check}>
            <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
            ฉันยอมรับเงื่อนไขการใช้งานและนโยบายความเป็นส่วนตัว
          </label>

          {error && <p className={styles.error} role="alert">{error}</p>}

          <button className={styles.button} type="submit" disabled={loading || !email}>
            {loading ? "กำลังสมัครสมาชิก..." : "สมัครสมาชิก"}
          </button>
          <p className={styles.switch}>
            มีบัญชีแล้ว? <Link href="/login">เข้าสู่ระบบ</Link>
          </p>
        </form>

        <footer className={styles.footer}>ปลอดโฆษณา · ข้อมูลครอบครัวได้รับการดูแล</footer>
      </div>
    </main>
  );
}
