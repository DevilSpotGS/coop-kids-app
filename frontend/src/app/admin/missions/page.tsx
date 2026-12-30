"use client";

// ผู้ดูแลระบบ: คลังภารกิจ เพิ่ม แก้ไข ลบ แยกตามหมวด (S4-01, FR-11)
// ภารกิจที่สร้างที่นี่ เลือกผูกกับท้ายตอนได้ในหน้าแก้ไขนิทาน
import { useEffect, useState, type FormEvent } from "react";
import styles from "@/components/admin.module.css";
import { AdminShell } from "@/components/AdminShell";
import { FilePicker } from "@/components/FilePicker";
import { api, ApiError, fileUrl, type MissionCategory, type MissionItem } from "@/lib/api";

export default function AdminMissionsPage() {
  return (
    <AdminShell>
      <MissionLibrary />
    </AdminShell>
  );
}

type Draft = { id: number | null; title: string; categoryId: number; voiceUrl: string; iconUrl: string; estMinutes: number };

function message(err: unknown, fallback: string) {
  return err instanceof ApiError ? [err.message, ...err.details].join(" · ") : fallback;
}

function MissionLibrary() {
  const [missions, setMissions] = useState<MissionItem[]>([]);
  const [categories, setCategories] = useState<MissionCategory[]>([]);
  const [filter, setFilter] = useState(0); // 0 = ทุกหมวด
  const [draft, setDraft] = useState<Draft | null>(null);
  const [newCategory, setNewCategory] = useState("");
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");

  async function reload() {
    const [m, c] = await Promise.all([
      api<{ missions: MissionItem[] }>("/api/admin/mission-library"),
      api<{ categories: MissionCategory[] }>("/api/admin/mission-categories"),
    ]);
    setMissions(m.missions);
    setCategories(c.categories);
  }

  useEffect(() => {
    reload().catch(() => setError("โหลดคลังภารกิจไม่สำเร็จ"));
  }, []);

  function startAdd() {
    setOk("");
    setDraft({ id: null, title: "", categoryId: filter || categories[0]?.id || 0, voiceUrl: "", iconUrl: "", estMinutes: 1 });
  }

  function startEdit(m: MissionItem) {
    setOk("");
    setDraft({ id: m.id, title: m.title, categoryId: m.categoryId, voiceUrl: m.voiceUrl, iconUrl: m.iconUrl, estMinutes: m.estMinutes });
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setError("");
    const { id, ...body } = draft;
    try {
      await api(id ? `/api/admin/missions/${id}` : "/api/admin/missions", { method: id ? "PUT" : "POST", body });
      setDraft(null);
      setOk(id ? "บันทึกการแก้ไขแล้ว" : "เพิ่มภารกิจแล้ว");
      await reload();
    } catch (err) {
      setError(message(err, "บันทึกภารกิจไม่สำเร็จ"));
    }
  }

  async function remove(m: MissionItem) {
    setError("");
    setOk("");
    try {
      await api(`/api/admin/missions/${m.id}`, { method: "DELETE" });
      setOk(`ลบภารกิจ "${m.title}" แล้ว`);
      await reload();
    } catch (err) {
      setError(message(err, "ลบภารกิจไม่สำเร็จ"));
    }
  }

  async function addCategory() {
    setError("");
    try {
      const { category } = await api<{ category: MissionCategory }>("/api/admin/mission-categories", { method: "POST", body: { name: newCategory } });
      setNewCategory("");
      await reload();
      setFilter(category.id);
    } catch (err) {
      setError(message(err, "เพิ่มหมวดไม่สำเร็จ"));
    }
  }

  const shown = filter ? missions.filter((m) => m.categoryId === filter) : missions;
  const set = (patch: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...patch } : d));

  return (
    <>
      <div className={styles.head}>
        <div>
          <small>จัดการเนื้อหา</small>
          <h1>คลังภารกิจ</h1>
        </div>
        <button className={styles.button} type="button" onClick={startAdd} disabled={categories.length === 0}>
          + เพิ่มภารกิจ
        </button>
      </div>

      {error && <p className={styles.error}>{error}</p>}
      {ok && <p className={styles.ok}>{ok}</p>}

      {draft && (
        <form className={`${styles.panel} ${styles.form}`} onSubmit={save}>
          <p className={styles.sectionTitle}>{draft.id ? "แก้ไขภารกิจ" : "ภารกิจใหม่"}</p>
          <label className={styles.field}>
            ชื่อภารกิจ (สั้น เด็กเข้าใจได้ทันที)
            <input className={styles.input} value={draft.title} maxLength={100} onChange={(e) => set({ title: e.target.value })} placeholder="เช่น กระโดดเหมือนกระต่าย 5 ครั้ง" />
          </label>
          <div className={styles.row}>
            <label className={styles.field} style={{ flex: 1 }}>
              หมวด
              <select className={styles.input} value={draft.categoryId} onChange={(e) => set({ categoryId: Number(e.target.value) })}>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className={styles.field} style={{ width: 160 }}>
              เวลาโดยประมาณ (นาที)
              <input className={styles.input} type="number" min={1} max={30} value={draft.estMinutes} onChange={(e) => set({ estMinutes: Number(e.target.value) })} />
            </label>
          </div>
          <FilePicker kind="image" label="ไอคอนภารกิจ (PNG, JPG, WEBP)" onUploaded={(url) => set({ iconUrl: url })} />
          {draft.iconUrl && <img src={fileUrl(draft.iconUrl)} alt="ไอคอนภารกิจ" width={64} height={64} />}
          <FilePicker kind="audio" label="เสียงบอกภารกิจ (MP3, M4A, OGG, WAV)" onUploaded={(url) => set({ voiceUrl: url })} />
          {draft.voiceUrl && <audio src={fileUrl(draft.voiceUrl)} controls />}
          <div className={styles.row}>
            <button className={styles.button} type="submit" disabled={!draft.title.trim() || !draft.iconUrl || !draft.voiceUrl}>
              {draft.id ? "บันทึก" : "เพิ่มภารกิจ"}
            </button>
            <button className={styles.ghost} type="button" onClick={() => setDraft(null)}>
              ยกเลิก
            </button>
          </div>
        </form>
      )}

      <div className={styles.panel}>
        <div className={styles.row} style={{ flexWrap: "wrap", marginBottom: 12 }}>
          <button type="button" className={filter === 0 ? styles.button : styles.ghost} onClick={() => setFilter(0)}>
            ทั้งหมด ({missions.length})
          </button>
          {categories.map((c) => (
            <button key={c.id} type="button" className={filter === c.id ? styles.button : styles.ghost} onClick={() => setFilter(c.id)}>
              {c.name} ({missions.filter((m) => m.categoryId === c.id).length})
            </button>
          ))}
          <input className={styles.input} style={{ width: 160 }} placeholder="ชื่อหมวดใหม่" value={newCategory} maxLength={50} onChange={(e) => setNewCategory(e.target.value)} />
          <button type="button" className={styles.ghost} onClick={addCategory} disabled={!newCategory.trim()}>
            + เพิ่มหมวด
          </button>
        </div>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>ภารกิจ</th>
              <th>หมวด</th>
              <th>เวลา</th>
              <th>ใช้ในนิทาน</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {shown.map((m) => (
              <tr key={m.id}>
                <td>
                  <span className={styles.rowLink}>
                    <img src={fileUrl(m.iconUrl)} alt="" width={40} height={40} />
                    {m.title}
                  </span>
                </td>
                <td>{m.categoryName}</td>
                <td>{m.estMinutes} นาที</td>
                <td>{m.usedBy > 0 ? `${m.usedBy} ตอน` : <span className={styles.muted}>ยังไม่ใช้</span>}</td>
                <td>
                  <div className={styles.row}>
                    <button type="button" className={styles.ghost} onClick={() => startEdit(m)}>
                      แก้ไข
                    </button>
                    <button
                      type="button"
                      className={styles.danger}
                      onClick={() => remove(m)}
                      disabled={m.usedBy > 0}
                      title={m.usedBy > 0 ? "ผูกกับตอนนิทานอยู่ เปลี่ยนภารกิจของตอนนั้นก่อนจึงจะลบได้" : undefined}
                    >
                      ลบ
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {shown.length === 0 && (
              <tr>
                <td colSpan={5} className={styles.muted}>
                  ยังไม่มีภารกิจในหมวดนี้
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
