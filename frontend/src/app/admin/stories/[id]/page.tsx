"use client";

// ผู้ดูแลระบบ: แก้ไขนิทาน ตอน และฉาก (S1-05, FR-10, FR-11, Figma ภาพที่ 25)
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import styles from "@/components/admin.module.css";
import { AdminShell } from "@/components/AdminShell";
import { FilePicker } from "@/components/FilePicker";
import { api, ApiError, fileUrl, type AgeRange, type Mission, type Part, type StoryDetail, type StoryStatus } from "@/lib/api";

function message(err: unknown, fallback: string) {
  return err instanceof ApiError ? [err.message, ...err.details].join(" · ") : fallback;
}

export default function AdminStoryPage() {
  return (
    <AdminShell>
      <StoryEditor />
    </AdminShell>
  );
}

function StoryEditor() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const [story, setStory] = useState<StoryDetail | null>(null);
  const [ageRanges, setAgeRanges] = useState<AgeRange[]>([]);
  const [missions, setMissions] = useState<Mission[]>([]);
  const [selectedPartId, setSelectedPartId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // ฟอร์มข้อมูลนิทาน
  const [title, setTitle] = useState("");
  const [coverUrl, setCoverUrl] = useState("");
  const [ageRangeId, setAgeRangeId] = useState(0);
  const [status, setStatus] = useState<StoryStatus>("draft");

  const reload = useCallback(async () => {
    const { story } = await api<{ story: StoryDetail }>(`/api/admin/stories/${id}`);
    setStory(story);
    return story;
  }, [id]);

  useEffect(() => {
    Promise.all([reload(), api<{ ageRanges: AgeRange[] }>("/api/age-ranges"), api<{ missions: Mission[] }>("/api/admin/missions")])
      .then(([s, a, m]) => {
        setTitle(s.title);
        setCoverUrl(s.coverUrl);
        setAgeRangeId(s.ageRangeId);
        setStatus(s.status);
        setAgeRanges(a.ageRanges);
        setMissions(m.missions);
        setSelectedPartId(s.parts[0]?.id ?? null);
      })
      .catch((err) => setError(message(err, "โหลดนิทานไม่สำเร็จ")));
  }, [reload]);

  // ทำงานแล้วโหลดข้อมูลใหม่ แสดงผลสำเร็จหรือ error
  async function run(action: () => Promise<unknown>, done: string) {
    setError("");
    setNotice("");
    try {
      await action();
      await reload();
      setNotice(done);
    } catch (err) {
      setError(message(err, "บันทึกไม่สำเร็จ"));
    }
  }

  if (!story) return error ? <p className={styles.error}>{error}</p> : null;

  const part = story.parts.find((p) => p.id === selectedPartId) ?? null;

  return (
    <>
      <div className={styles.head}>
        <div>
          <small>
            <Link href="/admin/stories">นิทานทั้งหมด</Link> / แก้ไข
          </small>
          <h1>{story.title}</h1>
        </div>
        <button
          className={styles.danger}
          type="button"
          onClick={async () => {
            if (!window.confirm(`ลบนิทาน "${story.title}" พร้อมทุกตอนและทุกฉาก?`)) return;
            try {
              await api(`/api/admin/stories/${story.id}`, { method: "DELETE" });
              router.push("/admin/stories");
            } catch (err) {
              setError(message(err, "ลบไม่สำเร็จ"));
            }
          }}
        >
          ลบนิทาน
        </button>
      </div>

      {error && <p className={styles.error}>{error}</p>}
      {notice && <p className={styles.ok}>{notice}</p>}

      <div className={styles.columns}>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          {/* ข้อมูลนิทาน */}
          <section className={`${styles.panel} ${styles.form}`}>
            <p className={styles.sectionTitle}>ข้อมูลนิทาน</p>
            <div className={styles.row} style={{ alignItems: "flex-start" }}>
              <img src={fileUrl(coverUrl)} alt="ภาพปก" className={styles.thumb} style={{ width: 120, height: 90 }} />
              <div style={{ flex: 1 }}>
                <FilePicker kind="image" label="เปลี่ยนภาพปก" onUploaded={setCoverUrl} />
              </div>
            </div>
            <label className={styles.field}>
              ชื่อนิทาน
              <input className={styles.input} value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} />
            </label>
            <div className={styles.row}>
              <label className={styles.field} style={{ flex: 1 }}>
                ช่วงอายุ
                <select className={styles.input} value={ageRangeId} onChange={(e) => setAgeRangeId(Number(e.target.value))}>
                  {ageRanges.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className={styles.field} style={{ flex: 1 }}>
                สถานะ
                <select className={styles.input} value={status} onChange={(e) => setStatus(e.target.value as StoryStatus)}>
                  <option value="draft">ฉบับร่าง</option>
                  <option value="published">เผยแพร่แล้ว</option>
                </select>
              </label>
            </div>
            <button
              className={styles.button}
              type="button"
              onClick={() => run(() => api(`/api/admin/stories/${story.id}`, { method: "PUT", body: { title, coverUrl, ageRangeId, status } }), "บันทึกข้อมูลนิทานแล้ว")}
            >
              บันทึกข้อมูลนิทาน
            </button>
          </section>

          {/* รายการตอน */}
          <section className={`${styles.panel} ${styles.form}`}>
            <p className={styles.sectionTitle}>ตอนทั้งหมด ({story.parts.length})</p>
            {story.parts.map((p) => (
              <button key={p.id} type="button" className={`${styles.partItem} ${p.id === selectedPartId ? styles.partActive : ""}`} onClick={() => setSelectedPartId(p.id)}>
                <span className={styles.partNo}>{p.orderNo}</span>
                <span style={{ flex: 1 }}>
                  <strong>{p.title}</strong>
                  <span className={styles.muted} style={{ display: "block" }}>
                    {p.scenes.length} ฉาก · ภารกิจ: {missions.find((m) => m.id === p.missionId)?.title ?? "-"}
                  </span>
                </span>
              </button>
            ))}
            <NewPart
              missions={missions}
              onAdd={(data) =>
                run(async () => {
                  const { part } = await api<{ part: Part }>(`/api/admin/stories/${story.id}/parts`, { method: "POST", body: data });
                  setSelectedPartId(part.id);
                }, "เพิ่มตอนแล้ว")
              }
            />
          </section>
        </div>

        {/* แก้ไขตอนที่เลือก */}
        {part ? (
          <PartEditor
            key={part.id}
            part={part}
            missions={missions}
            onSave={(data) => run(() => api(`/api/admin/parts/${part.id}`, { method: "PUT", body: data }), "บันทึกตอนแล้ว")}
            onDelete={() => {
              if (!window.confirm(`ลบตอนที่ ${part.orderNo} "${part.title}" พร้อมทุกฉาก?`)) return;
              run(async () => {
                await api(`/api/admin/parts/${part.id}`, { method: "DELETE" });
                setSelectedPartId(null);
              }, "ลบตอนแล้ว");
            }}
            onAddScene={(data) => run(() => api(`/api/admin/parts/${part.id}/scenes`, { method: "POST", body: data }), "เพิ่มฉากแล้ว")}
            onSaveScene={(sceneId, data) => run(() => api(`/api/admin/scenes/${sceneId}`, { method: "PUT", body: data }), "บันทึกฉากแล้ว")}
            onDeleteScene={(sceneId) => {
              if (!window.confirm("ลบฉากนี้?")) return;
              run(() => api(`/api/admin/scenes/${sceneId}`, { method: "DELETE" }), "ลบฉากแล้ว");
            }}
          />
        ) : (
          <section className={styles.panel}>
            <p className={styles.muted}>เลือกตอนทางซ้ายเพื่อแก้ไข หรือเพิ่มตอนใหม่</p>
          </section>
        )}
      </div>
    </>
  );
}

function NewPart({ missions, onAdd }: { missions: Mission[]; onAdd: (data: { title: string; missionId: number }) => Promise<void> }) {
  const [title, setTitle] = useState("");
  const [missionId, setMissionId] = useState(0);
  return (
    <div className={styles.row}>
      <input className={styles.input} style={{ flex: 2 }} placeholder="ชื่อตอนใหม่" value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} />
      <select className={styles.input} style={{ flex: 2 }} value={missionId} onChange={(e) => setMissionId(Number(e.target.value))}>
        <option value={0}>เลือกภารกิจท้ายตอน</option>
        {missions.map((m) => (
          <option key={m.id} value={m.id}>
            {m.title}
          </option>
        ))}
      </select>
      <button
        className={styles.button}
        type="button"
        disabled={!title.trim() || !missionId}
        onClick={async () => {
          await onAdd({ title, missionId });
          setTitle("");
        }}
      >
        เพิ่มตอน
      </button>
    </div>
  );
}

type SceneInput = { imageUrl: string; audioUrl: string; narration: string | null };

function PartEditor(props: {
  part: Part;
  missions: Mission[];
  onSave: (data: { title: string; missionId: number }) => void;
  onDelete: () => void;
  onAddScene: (data: SceneInput) => Promise<void>;
  onSaveScene: (id: number, data: SceneInput) => void;
  onDeleteScene: (id: number) => void;
}) {
  const { part, missions } = props;
  const [title, setTitle] = useState(part.title);
  const [missionId, setMissionId] = useState(part.missionId);
  const [newImage, setNewImage] = useState("");
  const [newAudio, setNewAudio] = useState("");
  const [newNarration, setNewNarration] = useState("");
  const [pickerKey, setPickerKey] = useState(0);

  return (
    <section className={`${styles.panel} ${styles.form}`}>
      <small className={styles.muted}>ตอนที่ {part.orderNo}</small>
      <p className={styles.sectionTitle}>แก้ไขตอนที่ {part.orderNo}</p>
      <label className={styles.field}>
        ชื่อตอน
        <input className={styles.input} value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} />
      </label>
      <label className={styles.field}>
        ภารกิจท้ายตอน
        <select className={styles.input} value={missionId} onChange={(e) => setMissionId(Number(e.target.value))}>
          {missions.map((m) => (
            <option key={m.id} value={m.id}>
              {m.categoryName}: {m.title}
            </option>
          ))}
        </select>
      </label>
      <div className={styles.row}>
        <button className={styles.button} type="button" onClick={() => props.onSave({ title, missionId })}>
          บันทึกตอนนี้
        </button>
        <button className={styles.danger} type="button" onClick={props.onDelete}>
          ลบตอน
        </button>
      </div>

      <p className={styles.sectionTitle} style={{ marginTop: 8 }}>
        ฉาก ({part.scenes.length})
      </p>
      {part.scenes.map((s) => (
        <SceneRow key={s.id} scene={s} onSave={(d) => props.onSaveScene(s.id, d)} onDelete={() => props.onDeleteScene(s.id)} />
      ))}

      <div className={styles.form} style={{ borderTop: "1px solid #eee8da", paddingTop: 14 }}>
        <strong style={{ fontSize: 14 }}>เพิ่มฉากใหม่</strong>
        <FilePicker key={`img${pickerKey}`} kind="image" label="ภาพประกอบฉาก" onUploaded={setNewImage} />
        <FilePicker key={`aud${pickerKey}`} kind="audio" label="เสียงเล่านิทานของฉากนี้" onUploaded={setNewAudio} />
        <label className={styles.field}>
          คำบรรยาย (ไม่บังคับ)
          <textarea className={styles.input} rows={2} maxLength={300} value={newNarration} onChange={(e) => setNewNarration(e.target.value)} />
        </label>
        <button
          className={styles.button}
          type="button"
          disabled={!newImage || !newAudio}
          onClick={async () => {
            await props.onAddScene({ imageUrl: newImage, audioUrl: newAudio, narration: newNarration.trim() || null });
            setNewImage("");
            setNewAudio("");
            setNewNarration("");
            setPickerKey((k) => k + 1);
          }}
        >
          เพิ่มฉาก
        </button>
      </div>
    </section>
  );
}

function SceneRow({ scene, onSave, onDelete }: { scene: Part["scenes"][number]; onSave: (d: SceneInput) => void; onDelete: () => void }) {
  const [narration, setNarration] = useState(scene.narration ?? "");
  return (
    <div className={styles.scene}>
      <img src={fileUrl(scene.imageUrl)} alt={`ฉากที่ ${scene.orderNo}`} className={styles.sceneImg} />
      <div className={styles.form} style={{ gap: 8 }}>
        <strong style={{ fontSize: 14 }}>ฉากที่ {scene.orderNo}</strong>
        <audio controls src={fileUrl(scene.audioUrl)} style={{ width: "100%", height: 32 }} />
        <textarea className={styles.input} rows={2} maxLength={300} placeholder="คำบรรยาย" value={narration} onChange={(e) => setNarration(e.target.value)} />
        <div className={styles.row}>
          <button className={styles.ghost} type="button" onClick={() => onSave({ imageUrl: scene.imageUrl, audioUrl: scene.audioUrl, narration: narration.trim() || null })}>
            บันทึกคำบรรยาย
          </button>
          <button className={styles.danger} type="button" onClick={onDelete}>
            ลบฉาก
          </button>
        </div>
      </div>
    </div>
  );
}
