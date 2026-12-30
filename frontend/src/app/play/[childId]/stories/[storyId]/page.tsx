"use client";

// จอเด็ก: เล่นนิทานทีละฉากพร้อมเสียงอ่าน และหยุดจอเมื่อจบตอน
// (S2-03, S2-04, S2-05, S3-04, S3-05, FR-03, FR-04, FR-06, Figma ภาพที่ 15–16)
// จบตอนแล้วส่ง part:ended ไปที่มือถือผู้ปกครอง และเล่นตอนต่อไปเมื่อได้รับ mission:confirm เท่านั้น
// จอเด็กไม่มีปุ่มให้เด็กกดเล่นต่อเอง
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useReducer, useRef, useState } from "react";
import styles from "@/components/kid.module.css";
import { KidBar } from "@/components/KidBar";
import { useKidRoom } from "@/components/KidRoom";
import { PairingCard } from "@/components/PairingCard";
import { Owl } from "@/components/Owl";
import { api, fileUrl, type PlayableStory } from "@/lib/api";
import { initialState, playerReducer, restoreState, type PlayerEvent, type PlayerState } from "@/lib/player";
import { send, type PartEndedPayload } from "@/lib/socket";
import { useUser } from "@/lib/useUser";

export default function PlayStoryPage() {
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
        {story && <Player key={story.id} story={story} backHref={`/play/${childId}`} progressKey={`progress:${childId}:${story.id}`} />}
      </div>
    </main>
  );
}

function Player({ story, backHref, progressKey }: { story: PlayableStory; backHref: string; progressKey: string }) {
  const shape = story.parts.map((p) => p.scenes.length);
  // เปิดเรื่องเดิมซ้ำภายใน 30 นาที (เช่น รีเฟรชหน้า หรือหลุดการเชื่อมต่อ) เล่นต่อจากตอนและฉากเดิม (S3-06)
  const [state, dispatch] = useReducer(
    (s: PlayerState, e: PlayerEvent) => playerReducer(shape, s, e),
    shape,
    (sh) => restoreState(sh, readProgress(progressKey), Date.now()) ?? initialState(sh),
  );
  useEffect(() => {
    try {
      if (state.status === "finished") sessionStorage.removeItem(progressKey);
      else sessionStorage.setItem(progressKey, JSON.stringify({ state, savedAt: Date.now() }));
    } catch {
      // เบราว์เซอร์ไม่ให้บันทึก (เช่น โหมดส่วนตัวบางแบบ) ก็แค่เล่นต่อจากจุดเดิมไม่ได้
    }
  }, [state, progressKey]);
  const audio = useRef<HTMLAudioElement>(null);
  const [needTap, setNeedTap] = useState(false);
  const room = useKidRoom();

  const part = state.status === "finished" ? null : story.parts[state.part];
  const sceneIndex = state.status === "playing" || state.status === "paused" ? state.scene : -1;
  const scene = sceneIndex >= 0 ? part?.scenes[sceneIndex] : undefined;

  // เปลี่ยนเสียงตามฉาก หรือเสียงภารกิจตอนหยุดรอ
  const src = scene ? fileUrl(scene.audioUrl) : state.status === "waitingMission" && part ? fileUrl(part.mission.voiceUrl) : "";
  // ฉากหรือหน้าภารกิจที่กำลังแสดง ใช้แยกว่า "เริ่มฉากใหม่" หรือ "เล่นต่อหลังหยุด"
  const audioKey = scene ? `scene-${scene.id}` : state.status === "waitingMission" ? `mission-${part?.id}` : "";
  const lastAudioKey = useRef("");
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
    if (lastAudioKey.current !== audioKey) {
      // ฉากใหม่: เล่นตั้งแต่ต้น (แม้จะใช้ไฟล์เสียงเดียวกับฉากก่อน) ถ้าแค่เล่นต่อหลังหยุด ให้เล่นต่อจากจุดเดิม
      lastAudioKey.current = audioKey;
      // ไฟล์เดิมที่เคยโหลดไม่สำเร็จ ให้โหลดใหม่ จะได้เข้า onError และข้ามฉากได้เหมือนเดิม
      if (el.getAttribute("src") !== src || el.error) el.src = src;
      else el.currentTime = 0;
    }
    el.play()
      .then(() => setNeedTap(false))
      // เบราว์เซอร์ไม่ให้เล่นเสียงเองจนกว่าจะแตะจอ 1 ครั้ง (ถ้าไฟล์เสียงเสีย onError จัดการแทน)
      .catch((err: DOMException) => setNeedTap(err.name === "NotAllowedError"));
    // เล่นใหม่ทุกครั้งที่เปลี่ยนฉากหรือเปลี่ยนสถานะ แม้ไฟล์เสียงจะเป็นไฟล์เดียวกัน
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audioKey, state.status, src]);

  // ---------- เชื่อมกับมือถือผู้ปกครองผ่าน Socket.IO ----------
  const stateRef = useRef(state);
  stateRef.current = state;

  // แจ้งมือถือว่ากำลังเล่นนิทานเรื่องนี้ (ถ้ามือถือเป็นคนเลือกนิทาน ก็แค่ยืนยันซ้ำ)
  // ถ้าเล่นต่อจากจุดเดิมแล้วหยุดค้างไว้ ส่ง paused ไปด้วย มือถือจะได้แสดงปุ่มเล่นต่อ
  const startPayload = () => ({ storyId: story.id, paused: stateRef.current.status === "paused" });
  useEffect(() => {
    if (room.socket) send(room.socket, "story:start", startPayload());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.socket, story.id]);

  // จบตอน: ส่งภารกิจไปให้มือถือ (Flow 3 ข้อ 2)
  function partEndedPayload(index: number): PartEndedPayload {
    const p = story.parts[index];
    return {
      storyId: story.id,
      partId: p.id,
      partNo: p.orderNo,
      partCount: story.parts.length,
      mission: { id: p.mission.id, title: p.mission.title, iconUrl: p.mission.iconUrl, voiceUrl: p.mission.voiceUrl },
    };
  }
  // เริ่มฟังตอนใหม่: แจ้งเซิร์ฟเวอร์ให้บันทึก listen_logs (S4-05) ส่งซ้ำหลังรีเฟรชได้ เซิร์ฟเวอร์ไม่บันทึกซ้ำ
  const listeningPart = state.status === "playing" || state.status === "paused" ? state.part : -1;
  useEffect(() => {
    if (room.socket && listeningPart >= 0) send(room.socket, "part:start", { storyId: story.id, partId: story.parts[listeningPart].id });
  }, [room.socket, listeningPart, story]);

  const waitingPart = state.status === "waitingMission" ? state.part : -1;
  useEffect(() => {
    if (room.socket && waitingPart >= 0) send(room.socket, "part:ended", partEndedPayload(waitingPart));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.socket, waitingPart]);

  // รับคำสั่งจากมือถือ
  useEffect(() => {
    const socket = room.socket;
    if (!socket) return;
    const onConfirm = ({ partId }: { partId: number }) => {
      const s = stateRef.current;
      // ปลดล็อกเฉพาะตอนที่หยุดรอภารกิจของตอนนั้นอยู่จริง (TC-12)
      if (s.status === "waitingMission" && story.parts[s.part]?.id === partId) dispatch({ type: "UNLOCK" });
    };
    const onPause = ({ paused }: { paused: boolean }) => dispatch({ type: paused ? "PAUSE" : "RESUME" });
    // จบเรื่องแล้ว ผู้ปกครองสั่งเริ่มเรื่องเดิมอีกรอบจากมือถือ
    const onStart = ({ storyId }: { storyId: number }) => {
      if (storyId === story.id && stateRef.current.status === "finished") dispatch({ type: "RESTART" });
    };
    // มือถือเพิ่งเชื่อมต่อ (หรือเชื่อมใหม่) ส่งสถานะปัจจุบันให้มือถือรู้
    const onPhoneJoined = () => {
      send(socket, "story:start", startPayload());
      const s = stateRef.current;
      if (s.status === "waitingMission") send(socket, "part:ended", partEndedPayload(s.part));
    };
    socket.on("mission:confirm", onConfirm);
    socket.on("story:pause", onPause);
    socket.on("room:join", onPhoneJoined);
    socket.on("story:start", onStart);
    return () => {
      socket.off("story:start", onStart);
      socket.off("mission:confirm", onConfirm);
      socket.off("story:pause", onPause);
      socket.off("room:join", onPhoneJoined);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.socket, story]);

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
        <div className={styles.calm} data-testid="waiting-mission">
          <Owl size={96} />
          <div className={styles.missionIcon}>
            ⭐
            <img src={fileUrl(part.mission.iconUrl)} alt="" width={64} height={64} onError={(e) => (e.currentTarget.style.display = "none")} />
          </div>
          <p className={styles.hint}>ภารกิจท้ายตอน</p>
          <p className={styles.missionTitle}>{part.mission.title}</p>
          <p className={styles.hint}>ทำเสร็จแล้วบอกผู้ปกครองนะ ผู้ปกครองจะกดยืนยันให้เล่นตอนต่อไป</p>
          {room.roomCode && !room.phoneConnected && <PairingCard roomCode={room.roomCode} compact />}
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

    </>
  );
}

function readProgress(key: string): unknown {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
