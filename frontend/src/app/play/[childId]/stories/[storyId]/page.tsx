"use client";

// จอเด็ก: เล่นนิทานทีละฉากพร้อมเสียงอ่าน และหยุดจอเมื่อจบตอน
// (S2-03, S2-04, S2-05 ส่วนแรก, FR-03, FR-04, Figma ภาพที่ 15–16)
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useReducer, useRef, useState } from "react";
import styles from "@/components/kid.module.css";
import { KidBar } from "@/components/KidBar";
import { Owl } from "@/components/Owl";
import { api, fileUrl, type PlayableStory } from "@/lib/api";
import { initialState, playerReducer, type PlayerEvent, type PlayerState } from "@/lib/player";
import { useUser } from "@/lib/useUser";

export default function PlayStoryPage() {
  return (
    <Suspense>
      <PlayStory />
    </Suspense>
  );
}

function PlayStory() {
  const { childId, storyId } = useParams<{ childId: string; storyId: string }>();
  const { user } = useUser();
  const [story, setStory] = useState<PlayableStory | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    api<{ story: PlayableStory }>(`/api/stories/${storyId}`)
      .then((d) => setStory(d.story))
      .catch(() => setError("ไม่พบนิทานเรื่องนี้"));
  }, [user, storyId]);

  return (
    <main className={styles.screen}>
      <div className={styles.frame}>
        {error && <p className={styles.error}>{error}</p>}
        {story && <Player story={story} backHref={`/play/${childId}`} />}
      </div>
    </main>
  );
}

function Player({ story, backHref }: { story: PlayableStory; backHref: string }) {
  const shape = story.parts.map((p) => p.scenes.length);
  const [state, dispatch] = useReducer((s: PlayerState, e: PlayerEvent) => playerReducer(shape, s, e), shape, initialState);
  const audio = useRef<HTMLAudioElement>(null);
  const [needTap, setNeedTap] = useState(false);
  // ?dev=1 แสดงปุ่มจำลองคำสั่งจากมือถือ ใช้ทดสอบจนกว่าจะเชื่อม Socket.IO ใน Sprint 3
  const dev = useSearchParams().get("dev") === "1";

  const part = state.status === "finished" ? null : story.parts[state.part];
  const sceneIndex = state.status === "playing" || state.status === "paused" ? state.scene : -1;
  const scene = sceneIndex >= 0 ? part?.scenes[sceneIndex] : undefined;

  // เปลี่ยนเสียงตามฉาก หรือเสียงภารกิจตอนหยุดรอ
  const src = scene ? fileUrl(scene.audioUrl) : state.status === "waitingMission" && part ? fileUrl(part.mission.voiceUrl) : "";
  useEffect(() => {
    const el = audio.current;
    if (!el) return;
    if (state.status === "paused") {
      el.pause();
      return;
    }
    if (!src) {
      el.pause();
      return;
    }
    if (el.getAttribute("src") !== src) el.src = src;
    else el.currentTime = 0; // ฉากใหม่ที่ใช้ไฟล์เสียงเดียวกัน ให้เล่นใหม่ตั้งแต่ต้น
    el.play()
      .then(() => setNeedTap(false))
      // เบราว์เซอร์ไม่ให้เล่นเสียงเองจนกว่าจะแตะจอ 1 ครั้ง (ถ้าไฟล์เสียงเสีย onError จัดการแทน)
      .catch((err: DOMException) => setNeedTap(err.name === "NotAllowedError"));
    // เล่นใหม่ทุกครั้งที่เปลี่ยนฉากหรือเปลี่ยนสถานะ แม้ไฟล์เสียงจะเป็นไฟล์เดียวกัน
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene?.id, state.status, src]);

  function onAudioEnded() {
    if (state.status === "playing") dispatch({ type: "SCENE_ENDED" });
  }
  // ถ้าไฟล์เสียงเสีย ให้ไปฉากต่อไปหลังแสดงภาพ 4 วินาที เพื่อไม่ให้ค้าง
  function onAudioError() {
    if (state.status === "playing") setTimeout(() => dispatch({ type: "SCENE_ENDED" }), 4000);
  }

  const partLabel = part ? `ตอนที่ ${part.orderNo} / ${story.parts.length}` : "จบแล้ว";

  return (
    <>
      <KidBar title={story.title} homeHref={backHref} right={<span className={styles.chip}>{partLabel}</span>} />
      <audio ref={audio} onEnded={onAudioEnded} onError={onAudioError} preload="auto" />

      {scene && (
        <>
          <div className={styles.stage} onClick={() => needTap && audio.current?.play().then(() => setNeedTap(false))}>
            <img key={scene.id} src={fileUrl(scene.imageUrl)} alt="" className={styles.sceneImg} onError={(e) => (e.currentTarget.removeAttribute("src"))} />
            {scene.narration && <div className={styles.caption}>{scene.narration}</div>}
            {needTap && (
              <div className={styles.caption} style={{ bottom: "auto", top: 20 }}>
                👆 แตะจอเพื่อเปิดเสียง
              </div>
            )}
            {state.status === "paused" && (
              <div className={styles.caption} style={{ bottom: "auto", top: "45%" }}>
                ⏸ พักนิทานสักครู่
              </div>
            )}
          </div>
          <div className={styles.progress}>
            <div className={styles.track}>
              <div className={styles.fill} style={{ width: `${((sceneIndex + 1) / (part?.scenes.length || 1)) * 100}%` }} />
            </div>
            ฉาก {sceneIndex + 1} / {part?.scenes.length}
          </div>
        </>
      )}

      {state.status === "waitingMission" && part && (
        <div className={styles.calm}>
          <Owl size={96} />
          <div className={styles.missionIcon}>
            ⭐
            <img src={fileUrl(part.mission.iconUrl)} alt="" width={64} height={64} onError={(e) => (e.currentTarget.style.display = "none")} />
          </div>
          <p className={styles.hint}>ภารกิจท้ายตอน</p>
          <p className={styles.missionTitle}>{part.mission.title}</p>
          <p className={styles.hint}>ทำเสร็จแล้วบอกผู้ปกครองนะ ผู้ปกครองจะกดยืนยันให้เล่นตอนต่อไป</p>
        </div>
      )}

      {state.status === "finished" && (
        <div className={styles.calm}>
          <Owl size={120} />
          <p className={styles.missionTitle}>เก่งมาก! ฟังนิทานจบแล้ว</p>
          <p className={styles.hint}>ไปพักสายตา ดื่มน้ำ แล้วเล่นกับครอบครัวกันนะ</p>
          <Link href={backHref} className={styles.bigButton}>
            กลับหน้าเลือกนิทาน
          </Link>
        </div>
      )}

      {dev && (
        <div className={styles.devBox}>
          โหมดทดสอบ (แทนมือถือผู้ปกครอง):
          <button type="button" onClick={() => dispatch({ type: "UNLOCK" })}>
            ยืนยันภารกิจ
          </button>
          <button type="button" onClick={() => dispatch({ type: state.status === "paused" ? "RESUME" : "PAUSE" })}>
            หยุด/เล่นต่อ
          </button>
          <button type="button" onClick={() => dispatch({ type: "SCENE_ENDED" })}>
            ข้ามฉาก
          </button>
          <span>สถานะ: {state.status}</span>
        </div>
      )}
    </>
  );
}
