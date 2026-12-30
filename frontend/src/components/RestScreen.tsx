// หน้าพักของจอเด็กเมื่อจบรอบการใช้งาน ไม่มีปุ่มให้เด็กเล่นต่อเอง (FR-07, Flow 3 ข้อ 3, Figma ภาพที่ 17)
import styles from "./kid.module.css";
import { Owl } from "./Owl";
import type { SessionEndPayload } from "@/lib/socket";

const MESSAGES: Record<SessionEndPayload["reason"], { title: string; hint: string }> = {
  timeout: { title: "หมดเวลาดูจอแล้ว", hint: "วันนี้ฟังนิทานครบเวลาแล้ว ไปพักสายตา ดื่มน้ำ แล้วเล่นกับครอบครัวกันนะ" },
  parent_end: { title: "พักนิทานกันก่อนนะ", hint: "ผู้ปกครองให้พักแล้ว ไว้มาฟังนิทานกันใหม่นะ" },
  story_end: { title: "เก่งมาก! ฟังนิทานจบแล้ว", hint: "ไปพักสายตา ดื่มน้ำ แล้วเล่นกับครอบครัวกันนะ" },
};

export function RestScreen({ reason }: { reason: SessionEndPayload["reason"] }) {
  const m = MESSAGES[reason];
  return (
    <main className={styles.screen}>
      <div className={styles.frame}>
        <div className={styles.calm} data-testid="rest-screen" data-reason={reason}>
          <Owl size={120} />
          <p className={styles.missionTitle}>{m.title}</p>
          <p className={styles.hint}>{m.hint}</p>
          <p className={styles.hint} style={{ fontSize: 14 }}>
            👋 แล้วพบกันใหม่นะ
          </p>
        </div>
      </div>
    </main>
  );
}
