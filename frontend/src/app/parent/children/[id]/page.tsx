"use client";

// ตั้งค่าโปรไฟล์ลูก: แก้ไขและลบ (S1-04, TC-06, Figma ภาพที่ 24)
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import styles from "@/components/parent.module.css";
import { ChildForm } from "@/components/ChildForm";
import { api, ApiError, type Child } from "@/lib/api";
import { useUser } from "@/lib/useUser";

export default function EditChildPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const { user } = useUser();
  const [child, setChild] = useState<Child | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    api<{ child: Child }>(`/api/children/${id}`)
      .then((data) => setChild(data.child))
      .catch((err) => setError(err instanceof ApiError ? err.message : "โหลดโปรไฟล์ไม่สำเร็จ"));
  }, [user, id]);

  async function remove() {
    if (!child || !window.confirm(`ลบโปรไฟล์ ${child.nickname}? ประวัติการฟังนิทานของโปรไฟล์นี้จะถูกลบด้วย`)) return;
    try {
      await api(`/api/children/${child.id}`, { method: "DELETE" });
      router.push("/parent");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "ลบไม่สำเร็จ");
    }
  }

  if (!user) return <main className={styles.page} />;

  return (
    <main className={styles.page}>
      <div className={styles.wrap}>
        <div className={styles.topbar}>
          <Link href="/parent" className={styles.iconButton} aria-label="กลับ">
            ‹
          </Link>
          <h1>ตั้งค่าโปรไฟล์</h1>
          <span style={{ width: 40 }} />
        </div>

        {error && <p className={styles.error}>{error}</p>}

        {child && (
          <>
            <ChildForm
              initial={child}
              submitLabel="บันทึกการตั้งค่า"
              onSubmit={async (data) => {
                await api<{ child: Child }>(`/api/children/${child.id}`, { method: "PUT", body: data });
                router.push("/parent");
              }}
            />
            <button className={styles.danger} type="button" onClick={remove}>
              ลบโปรไฟล์นี้
            </button>
          </>
        )}
      </div>
    </main>
  );
}
