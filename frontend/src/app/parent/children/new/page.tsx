"use client";

// เพิ่มโปรไฟล์ลูก (S1-04, TC-05)
import Link from "next/link";
import { useRouter } from "next/navigation";
import styles from "@/components/parent.module.css";
import { ChildForm } from "@/components/ChildForm";
import { api, type Child } from "@/lib/api";
import { useUser } from "@/lib/useUser";

export default function NewChildPage() {
  const router = useRouter();
  const { user } = useUser();
  if (!user) return <main className={styles.page} />;

  return (
    <main className={styles.page}>
      <div className={styles.wrap}>
        <div className={styles.topbar}>
          <Link href="/parent" className={styles.iconButton} aria-label="กลับ">
            ‹
          </Link>
          <h1>เพิ่มโปรไฟล์ลูก</h1>
          <span style={{ width: 40 }} />
        </div>
        <ChildForm
          submitLabel="บันทึกโปรไฟล์"
          onSubmit={async (data) => {
            await api<{ child: Child }>("/api/children", { method: "POST", body: data });
            router.push("/parent");
          }}
        />
      </div>
    </main>
  );
}
