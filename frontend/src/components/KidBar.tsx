// แถบด้านบนของจอเด็ก: โลโก้ ชื่อหน้า และป้ายด้านขวา
import Link from "next/link";
import type { ReactNode } from "react";
import styles from "@/components/kid.module.css";
import { Owl } from "@/components/Owl";

export function KidBar({ title, right, homeHref = "/play" }: { title: string; right?: ReactNode; homeHref?: string }) {
  return (
    <div className={styles.bar}>
      <Link href={homeHref} className={styles.brand}>
        <Owl size={40} />
        นิทานหยุดจอ
      </Link>
      <h1 className={styles.title}>{title}</h1>
      <div style={{ justifySelf: "end" }}>{right}</div>
    </div>
  );
}
