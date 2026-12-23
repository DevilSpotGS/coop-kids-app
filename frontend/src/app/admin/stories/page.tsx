"use client";

// ผู้ดูแลระบบ: รายการนิทานทั้งหมด และเพิ่มนิทานใหม่ (S1-05, FR-10, Figma ภาพที่ 25)
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import styles from "@/components/admin.module.css";
import { AdminShell } from "@/components/AdminShell";
import { FilePicker } from "@/components/FilePicker";
import { api, ApiError, fileUrl, type AgeRange, type Story, type StorySummary } from "@/lib/api";

export default function AdminStoriesPage() {
  return (
    <AdminShell>
      <StoryList />
    </AdminShell>
  );
}

function StoryList() {
  const router = useRouter();
  const [stories, setStories] = useState<StorySummary[]>([]);
  const [ageRanges, setAgeRanges] = useState<AgeRange[]>([]);
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [coverUrl, setCoverUrl] = useState("");
  const [ageRangeId, setAgeRangeId] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([api<{ stories: StorySummary[] }>("/api/admin/stories"), api<{ ageRanges: AgeRange[] }>("/api/age-ranges")])
      .then(([s, a]) => {
        setStories(s.stories);
        setAgeRanges(a.ageRanges);
        setAgeRangeId(a.ageRanges[0]?.id ?? 0);
      })
      .catch(() => setError("โหลดรายการนิทานไม่สำเร็จ"));
  }, []);

  async function create(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      const { story } = await api<{ story: Story }>("/api/admin/stories", { method: "POST", body: { title, coverUrl, ageRangeId } });
      router.push(`/admin/stories/${story.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? [err.message, ...err.details].join(" · ") : "สร้างนิทานไม่สำเร็จ");
    }
  }

  const ageLabel = (id: number) => ageRanges.find((a) => a.id === id)?.label ?? "";
  const shown = stories.filter((s) => s.title.includes(query.trim()));

  return (
    <>
      <div className={styles.head}>
        <div>
          <small>จัดการเนื้อหา</small>
          <h1>นิทานทั้งหมด</h1>
        </div>
        <button className={styles.button} type="button" onClick={() => setAdding((v) => !v)}>
          + เพิ่มนิทาน
        </button>
      </div>

      {error && <p className={styles.error}>{error}</p>}

      {adding && (
        <form className={`${styles.panel} ${styles.form}`} onSubmit={create}>
          <p className={styles.sectionTitle}>นิทานเรื่องใหม่</p>
          <label className={styles.field}>
            ชื่อนิทาน
            <input className={styles.input} value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} placeholder="เช่น กระต่ายหาแครอท" />
          </label>
          <label className={styles.field}>
            ช่วงอายุ
            <select className={styles.input} value={ageRangeId} onChange={(e) => setAgeRangeId(Number(e.target.value))}>
              {ageRanges.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label}
                </option>
              ))}
            </select>
          </label>
          <FilePicker kind="image" label="ภาพปกนิทาน (PNG, JPG, WEBP ไม่เกิน 10 MB)" onUploaded={setCoverUrl} />
          {coverUrl && <img src={fileUrl(coverUrl)} alt="ภาพปก" className={styles.thumb} style={{ width: 120, height: 90 }} />}
          <div className={styles.row}>
            <button className={styles.button} type="submit" disabled={!title.trim() || !coverUrl}>
              สร้างนิทาน
            </button>
            <button className={styles.ghost} type="button" onClick={() => setAdding(false)}>
              ยกเลิก
            </button>
          </div>
        </form>
      )}

      <div className={styles.panel}>
        <input className={styles.input} style={{ maxWidth: 280, marginBottom: 12 }} placeholder="⌕ ค้นหาชื่อนิทาน" value={query} onChange={(e) => setQuery(e.target.value)} />
        <table className={styles.table}>
          <thead>
            <tr>
              <th>ชื่อนิทาน</th>
              <th>จำนวน</th>
              <th>ช่วงอายุ</th>
              <th>สถานะ</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((s) => (
              <tr key={s.id}>
                <td>
                  <Link href={`/admin/stories/${s.id}`} className={styles.rowLink}>
                    <img src={fileUrl(s.coverUrl)} alt="" className={styles.thumb} />
                    {s.title}
                  </Link>
                </td>
                <td>{s.partCount} ตอน</td>
                <td>{ageLabel(s.ageRangeId)}</td>
                <td>
                  <span className={`${styles.badge} ${s.status === "published" ? styles.badgeLive : ""}`}>{s.status === "published" ? "เผยแพร่แล้ว" : "ฉบับร่าง"}</span>
                </td>
              </tr>
            ))}
            {shown.length === 0 && (
              <tr>
                <td colSpan={4} className={styles.muted}>
                  ยังไม่มีนิทาน
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
