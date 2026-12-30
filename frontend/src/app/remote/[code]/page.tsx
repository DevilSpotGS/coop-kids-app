"use client";

// มือถือผู้ปกครอง: ควบคุมนิทานบนจอเด็ก (S3-03, S3-04, S3-05, FR-05, FR-06, Figma ภาพที่ 20–22)
// - เลือกนิทานแล้วกดเริ่ม (story:start)
// - ระหว่างเล่น หยุดหรือเล่นต่อได้ (story:pause)
// - จบตอนแล้วได้รับภารกิจ (part:ended) กดยืนยันเมื่อลูกทำเสร็จ (mission:confirm) จอเด็กจึงเล่นตอนต่อไป
// - เห็นเวลาที่เหลือของรอบ กดจบรอบเองได้ (session:end) และเห็นสรุปเมื่อจบรอบ (S4-04, Flow 3 ข้อ 5)
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Socket } from "socket.io-client";
import { Avatar } from "@/components/Avatar";
import styles from "@/components/remote.module.css";
import { api, fileUrl, type Child, type StoryCard } from "@/lib/api";
import { openSocket, send, type JoinAck, type PartEndedPayload, type SessionEndPayload, type SessionStartPayload } from "@/lib/socket";
import { useUser } from "@/lib/useUser";

export default function RemoteControl() {
  const { code } = useParams<{ code: string }>();
  const { user } = useUser();
  const socketRef = useRef<Socket | null>(null);
  const [joinError, setJoinError] = useState("");
  const [connected, setConnected] = useState(false);
  const [child, setChild] = useState<Child | null>(null);
  const [stories, setStories] = useState<StoryCard[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [playingId, setPlayingId] = useState<number | null>(null);
  const [mission, setMission] = useState<PartEndedPayload | null>(null);
  const [lastPart, setLastPart] = useState<{ no: number; count: number } | null>(null);
  const [paused, setPaused] = useState(false);
  const [finished, setFinished] = useState(false);
  const [error, setError] = useState("");
  // จอเด็กหลุดการเชื่อมต่อ (เช่น รีเฟรชหน้า เน็ตหลุด) รอจอเด็กกลับเข้าห้อง (S3-06)
  const [kidAway, setKidAway] = useState(false);
  // รอบการใช้งาน: เวลาสิ้นสุดของรอบที่กำลังเล่น และสรุปเมื่อจบรอบ
  const [endsAt, setEndsAt] = useState<Date | null>(null);
  const [summary, setSummary] = useState<SessionEndPayload | null>(null);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!user) return;
    const socket = openSocket();
    socketRef.current = socket;

    // เชื่อมต่อ (และเชื่อมใหม่อัตโนมัติถ้าหลุด) แล้วขอเข้าห้อง
    socket.on("connect", async () => {
      const ack = (await socket.timeout(3000).emitWithAck("room:join", { roomCode: code }).catch(() => null)) as JoinAck | null;
      if (!ack) return setJoinError("เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ลองใหม่อีกครั้ง");
      if (!ack.ok) {
        setJoinError(ack.error);
        socket.disconnect();
        return;
      }
      setJoinError("");
      setConnected(true);
      api<{ child: Child }>(`/api/children/${ack.childId}`).then((d) => setChild(d.child)).catch(() => undefined);
    });
    socket.on("disconnect", () => setConnected(false));
    socket.on("room:leave", ({ role }: { role: string }) => {
      if (role === "kid") setKidAway(true);
    });
    socket.on("room:join", () => setKidAway(false));
    socket.on("story:start", ({ storyId, paused: kidPaused }: { storyId: number; paused?: boolean }) => {
      // เริ่มรอบใหม่: ล้างความคืบหน้าของรอบก่อน
      // (ถ้าเป็นการเชื่อมใหม่ระหว่างรอภารกิจ จอเด็กจะส่ง part:ended ตามมาทันที มือถือจึงได้ภารกิจคืน)
      setPlayingId(storyId);
      setLastPart(null);
      setMission(null);
      setSelected(storyId);
      setFinished(false);
      setPaused(Boolean(kidPaused));
      setKidAway(false);
    });
    socket.on("session:start", (p: SessionStartPayload) => {
      setEndsAt(new Date(p.endsAt));
      setSummary(null);
      setNow(Date.now());
    });
    const onOver = (p: SessionEndPayload) => {
      setSummary(p);
      setEndsAt(null);
      setPlayingId(null);
      setMission(null);
      setLastPart(null);
      setPaused(false);
      setFinished(false);
      setConfirmEnd(false);
    };
    socket.on("session:timeout", onOver);
    socket.on("session:end", onOver);
    socket.on("part:ended", (p: PartEndedPayload) => {
      setPlayingId(p.storyId);
      setMission(p);
      setLastPart({ no: p.partNo, count: p.partCount });
    });

    api<{ stories: StoryCard[] }>("/api/stories").then((d) => setStories(d.stories)).catch(() => undefined);
    return () => {
      socket.disconnect();
    };
  }, [user, code]);

  async function command(event: string, payload: unknown) {
    setError("");
    const socket = socketRef.current;
    if (!socket) return false;
    const ack = await send(socket, event, payload);
    if (!ack.ok) setError(ack.error);
    return ack.ok;
  }

  async function confirmMission() {
    if (!mission) return;
    if (await command("mission:confirm", { partId: mission.partId })) {
      if (mission.partNo >= mission.partCount) setFinished(true);
      setMission(null);
    }
  }

  async function endSession() {
    if (!confirmEnd) return setConfirmEnd(true);
    setConfirmEnd(false);
    await command("session:end", {});
  }

  async function togglePause() {
    if (await command("story:pause", { paused: !paused })) setPaused(!paused);
  }

  if (!user) return <main className={styles.page} />;

  if (joinError) {
    return (
      <main className={styles.page}>
        <div className={styles.wrap}>
          <h1 className={styles.title}>เชื่อมต่อไม่สำเร็จ</h1>
          <p className={styles.error} role="alert">
            {joinError}
          </p>
          <Link href="/remote" className={styles.button} style={{ textAlign: "center", textDecoration: "none" }}>
            กลับไปเลือกจอ
          </Link>
        </div>
      </main>
    );
  }

  const story = stories.find((s) => s.id === playingId);
  const spaced = `${code.slice(0, 3)} ${code.slice(3)}`;

  return (
    <main className={styles.page}>
      <div className={styles.wrap}>
        <span className={styles.pill} data-testid="remote-status">
          {connected ? `เชื่อมต่อแล้ว · รหัส ${spaced}` : "กำลังเชื่อมต่อ..."}
        </span>
        {child && (
          <div className={styles.option} style={{ cursor: "default" }}>
            <Avatar id={child.avatar} size={48} />
            <span>
              <span className={styles.muted}>กำลังเล่นกับ</span>
              <strong style={{ display: "block", fontSize: 18 }}>{child.nickname}</strong>
            </span>
          </div>
        )}
        {endsAt && !summary && (
          <p className={styles.muted} style={{ textAlign: "center" }} data-testid="time-left">
            ⏱ เหลือเวลาดูจออีก {Math.max(0, Math.ceil((endsAt.getTime() - now) / 60_000))} นาที
          </p>
        )}
        {error && <p className={styles.error}>{error}</p>}
        {kidAway && (
          <p className={styles.note} data-testid="kid-away">
            📺 จอของลูกหลุดการเชื่อมต่อ กำลังรอให้กลับมา นิทานจะเล่นต่อจากจุดเดิม
          </p>
        )}

        {/* ---------- สรุปเมื่อจบรอบ (Flow 3 ข้อ 5) ---------- */}
        {summary ? (
          <>
            <h1 className={styles.title} data-testid="session-summary" data-reason={summary.reason}>
              {summary.reason === "timeout" ? "ครบเวลาดูจอแล้ว" : summary.reason === "story_end" ? "ฟังนิทานจบแล้ว 🎉" : "จบรอบนี้แล้ว"}
            </h1>
            <div className={styles.card}>
              <p className={styles.muted}>รอบนี้ใช้จอไป</p>
              <strong style={{ fontSize: 28 }}>{summary.minutes} นาที</strong>
              <p className={styles.section}>ภารกิจที่ลูกทำ ({summary.missions.length})</p>
              {summary.missions.length === 0 && <p className={styles.muted}>ยังไม่มีภารกิจที่ยืนยันในรอบนี้</p>}
              {summary.missions.map((m, i) => (
                <p key={i} style={{ margin: 0 }}>
                  ✓ {m}
                </p>
              ))}
            </div>
            <div className={styles.note}>จอของลูกแสดงหน้าพักแล้ว ชวนลูกไปพักสายตาและทำกิจกรรมอื่นกันนะ</div>
            <div className={styles.bottom}>
              <div className={styles.bottomInner}>
                <button className={styles.secondary} type="button" onClick={() => setSummary(null)}>
                  เริ่มรอบใหม่
                </button>
              </div>
            </div>
          </>
        ) : mission ? (
          <>
            <h1 className={styles.title}>ยืนยันภารกิจ</h1>
            <p className={styles.muted} style={{ textAlign: "center" }}>
              นิทานหยุดอยู่ · ตอนที่ {mission.partNo} จาก {mission.partCount}
            </p>
            <div className={styles.mission} data-testid="mission-card">
              <div className={styles.missionIcon}>
                <img src={fileUrl(mission.mission.iconUrl)} alt="" width={72} height={72} />
              </div>
              <p className={styles.muted}>ภารกิจท้ายตอน</p>
              <p className={styles.missionTitle}>{mission.mission.title}</p>
            </div>
            <div className={styles.note}>👀 ชวนทำด้วยกัน แล้วกดยืนยันเมื่อลูกทำภารกิจเสร็จ</div>
            <div className={styles.bottom}>
              <div className={styles.bottomInner}>
                <button className={styles.button} type="button" onClick={confirmMission}>
                  ✓ ลูกทำภารกิจแล้ว {mission.partNo >= mission.partCount ? "จบเรื่อง" : "ปลดล็อกตอนต่อไป"}
                </button>
              </div>
            </div>
          </>
        ) : playingId && !finished ? (
          /* ---------- ระหว่างเล่นนิทาน (Figma ภาพที่ 21) ---------- */
          <>
            <h1 className={styles.title}>ระหว่างเล่นนิทาน</h1>
            <div className={styles.card} style={{ flexDirection: "row", alignItems: "center" }}>
              {story && <img src={fileUrl(story.coverUrl)} alt="" className={styles.thumb} />}
              <span>
                <span className={styles.muted}>นิทานที่กำลังเล่น</span>
                <strong style={{ display: "block", fontSize: 18 }} data-testid="playing-title">
                  {story?.title ?? "นิทาน"}
                </strong>
                {lastPart && <span className={styles.muted}>ผ่านตอนที่ {lastPart.no} จาก {lastPart.count} แล้ว</span>}
              </span>
            </div>
            <div className={styles.upcoming}>
              <span style={{ fontSize: 32 }}>⏳</span>
              <span className={styles.muted} style={{ color: "#6b4f3a" }}>
                {paused ? "หยุดนิทานไว้ชั่วคราว กดเล่นต่อเมื่อพร้อม" : "จบตอนแล้วภารกิจจะขึ้นที่มือถือนี้ทันที"}
              </span>
            </div>
            <div className={styles.bottom}>
              <div className={styles.bottomInner}>
                <button className={paused ? styles.button : styles.secondary} type="button" onClick={togglePause}>
                  {paused ? "▶ เล่นต่อ" : "⏸ หยุดนิทาน"}
                </button>
                <button className={styles.secondary} type="button" onClick={endSession} onBlur={() => setConfirmEnd(false)}>
                  {confirmEnd ? "แตะอีกครั้งเพื่อจบรอบ" : "■ จบรอบนี้"}
                </button>
              </div>
            </div>
          </>
        ) : (
          /* ---------- เลือกนิทาน (Figma ภาพที่ 20) ---------- */
          <>
            <h1 className={styles.title}>{finished ? "จบเรื่องแล้ว 🎉 เลือกเรื่องต่อไป" : "เลือกนิทาน"}</h1>
            <p className={styles.section}>เลือกเรื่องที่จะฟัง</p>
            {stories.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`${styles.option} ${selected === s.id ? styles.selected : ""}`}
                aria-pressed={selected === s.id}
                onClick={() => setSelected(s.id)}
              >
                <img src={fileUrl(s.coverUrl)} alt="" className={styles.thumb} />
                <span style={{ flex: 1 }}>
                  <strong style={{ fontSize: 17 }}>{s.title}</strong>
                  <span className={styles.muted} style={{ display: "block" }}>
                    {s.partCount} ตอน
                  </span>
                </span>
              </button>
            ))}
            <div className={styles.bottom}>
              <div className={styles.bottomInner}>
                <button
                  className={styles.button}
                  type="button"
                  disabled={!connected || !selected}
                  onClick={async () => {
                    if (selected && (await command("story:start", { storyId: selected }))) setFinished(false);
                  }}
                >
                  ▶ เริ่มเล่นนิทาน
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
