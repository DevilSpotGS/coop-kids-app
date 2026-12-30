"use client";

// โครงหน้าผู้ดูแลระบบ: เมนูด้านซ้าย และกันไม่ให้ผู้ปกครองเข้า
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import styles from "@/components/admin.module.css";
import { Owl } from "@/components/Owl";
import { useUser } from "@/lib/useUser";

export function AdminShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, logout } = useUser();
  const nav = (href: string) => `${styles.navItem} ${pathname.startsWith(href) ? styles.navActive : ""}`;

  useEffect(() => {
    if (user && user.role !== "admin") router.replace("/parent");
  }, [user, router]);

  if (!user || user.role !== "admin") return <main className={styles.page} />;

  return (
    <div className={styles.page}>
      <aside className={styles.sidebar}>
        <div className={styles.brand}>
          <Owl size={40} />
          <span>
            นิทานหยุดจอ
            <small>พื้นที่ผู้ดูแล</small>
          </span>
        </div>
        <Link href="/admin/stories" className={nav("/admin/stories")}>
          📖 นิทาน
        </Link>
        <Link href="/admin/missions" className={nav("/admin/missions")}>
          📋 คลังภารกิจ
        </Link>
        <div className={styles.sidebarFooter}>
          <span>{user.email}</span>
          <button className={styles.ghost} type="button" onClick={logout}>
            ออกจากระบบ
          </button>
        </div>
      </aside>
      <main className={styles.main}>{children}</main>
    </div>
  );
}
