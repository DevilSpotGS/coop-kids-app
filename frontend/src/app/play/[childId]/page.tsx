"use client";

// จอเด็ก: เลือกนิทานจากภาพปก (S2-02, FR-03, TC-08, Figma ภาพที่ 14)
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import styles from "@/components/kid.module.css";
import { Avatar } from "@/components/Avatar";
import { useKidRoom } from "@/components/KidRoom";
import { PairingCard } from "@/components/PairingCard";
import { KidBar } from "@/components/KidBar";
import { api, fileUrl, type Child, type StoryCard } from "@/lib/api";
import { useUser } from "@/lib/useUser";

export default function ChooseStory() {
  const { childId } = useParams<{ childId: string }>();
  const { user } = useUser();
  const room = useKidRoom();
  const [child, setChild] = useState<Child | null>(null);
  const [stories, setStories] = useState<StoryCard[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    Promise.all([api<{ child: Child }>(`/api/children/${childId}`), api<{ stories: StoryCard[] }>("/api/stories")])
      .then(([c, s]) => {
        setChild(c.child);
        setStories(s.stories);
      })
      .catch(() => setError("โหลดนิทานไม่สำเร็จ"));
  }, [user, childId]);

  return (
    <main className={styles.screen}>
      <div className={styles.frame}>
        <KidBar
          title="เลือกนิทานกันเลย"
          right={
            child && (
              <Link href="/play" className={styles.chip}>
                <Avatar id={child.avatar} size={24} />
                {child.nickname}
              </Link>
            )
          }
        />
        {error && <p className={styles.error}>{error}</p>}
        {room.error && <p className={styles.error}>{room.error}</p>}
        {room.roomCode && !room.phoneConnected && <PairingCard roomCode={room.roomCode} compact />}
        {room.phoneConnected && (
          <p data-testid="phone-connected" style={{ margin: 0, textAlign: "center", color: "#4c6650" }}>
            ● เชื่อมต่อมือถือผู้ปกครองแล้ว เลือกนิทานได้จากจอนี้หรือจากมือถือ
          </p>
        )}
        <div className={styles.covers}>
          {stories?.map((s) => (
            <Link key={s.id} href={`/play/${childId}/stories/${s.id}`} className={styles.cover} aria-label={`ฟังนิทาน ${s.title}`}>
              <img src={fileUrl(s.coverUrl)} alt="" className={styles.coverImg} onError={(e) => (e.currentTarget.removeAttribute("src"))} />
              <p className={styles.coverTitle}>{s.title}</p>
              <p className={styles.coverMeta}>{s.partCount} ตอน</p>
            </Link>
          ))}
        </div>
        {stories?.length === 0 && <p style={{ textAlign: "center" }}>ยังไม่มีนิทานที่เผยแพร่</p>}
      </div>
    </main>
  );
}
