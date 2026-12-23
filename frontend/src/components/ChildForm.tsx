"use client";

// ฟอร์มตั้งค่าโปรไฟล์เด็ก ใช้ทั้งตอนเพิ่มและแก้ไข (S1-04, Figma ภาพที่ 24)
import { useEffect, useState, type FormEvent } from "react";
import styles from "@/components/parent.module.css";
import { Avatar } from "@/components/Avatar";
import { api, ApiError, type AgeRange, type ChildInput } from "@/lib/api";
import { AVATARS } from "@/lib/avatars";

const RECOMMENDED_MIN = 20;

export function ChildForm({
  initial,
  submitLabel,
  onSubmit,
}: {
  initial?: ChildInput;
  submitLabel: string;
  onSubmit: (data: ChildInput) => Promise<void>;
}) {
  const [ageRanges, setAgeRanges] = useState<AgeRange[]>([]);
  const [nickname, setNickname] = useState(initial?.nickname ?? "");
  const [avatar, setAvatar] = useState(initial?.avatar ?? AVATARS[0].id);
  const [ageRangeId, setAgeRangeId] = useState(initial?.ageRangeId ?? 0);
  const [minutes, setMinutes] = useState(initial?.sessionLimitMin ?? RECOMMENDED_MIN);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api<{ ageRanges: AgeRange[] }>("/api/age-ranges")
      .then((data) => {
        setAgeRanges(data.ageRanges);
        setAgeRangeId((current) => current || data.ageRanges[0]?.id || 0);
      })
      .catch(() => setError("โหลดช่วงอายุไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้ง"));
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!nickname.trim()) {
      setError("กรุณากรอกชื่อเล่นของลูก");
      return;
    }
    setError("");
    setSaving(true);
    try {
      await onSubmit({ nickname: nickname.trim(), avatar, ageRangeId, sessionLimitMin: minutes });
    } catch (err) {
      setError(err instanceof ApiError ? [err.message, ...err.details].join(" · ") : "บันทึกไม่สำเร็จ");
      setSaving(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <div style={{ textAlign: "center" }}>
        <Avatar id={avatar} size={88} />
      </div>

      <fieldset className={styles.field} style={{ border: "none", padding: 0, margin: 0 }}>
        <legend style={{ marginBottom: 6 }}>ตัวละครประจำตัว</legend>
        <div className={styles.avatarGrid}>
          {AVATARS.map((a) => (
            <button
              key={a.id}
              type="button"
              className={`${styles.avatarOption} ${avatar === a.id ? styles.avatarSelected : ""}`}
              aria-pressed={avatar === a.id}
              onClick={() => setAvatar(a.id)}
            >
              <Avatar id={a.id} size={48} />
              {a.label}
            </button>
          ))}
        </div>
      </fieldset>

      <label className={styles.field}>
        ชื่อเล่นของลูก
        <input className={styles.input} value={nickname} maxLength={50} placeholder="เช่น น้องมะลิ" onChange={(e) => setNickname(e.target.value)} />
      </label>

      <label className={styles.field}>
        ช่วงอายุ
        <select className={styles.input} value={ageRangeId} onChange={(e) => setAgeRangeId(Number(e.target.value))}>
          {ageRanges.map((r) => (
            <option key={r.id} value={r.id}>
              {r.label}
            </option>
          ))}
        </select>
      </label>

      <div className={styles.sliderBox}>
        <div className={styles.sliderHead}>
          <span>เวลาหน้าจอต่อครั้ง</span>
          <strong>{minutes} นาที</strong>
        </div>
        <input
          className={styles.slider}
          type="range"
          min={10}
          max={60}
          step={5}
          value={minutes}
          aria-label="เวลาหน้าจอต่อครั้ง (นาที)"
          onChange={(e) => setMinutes(Number(e.target.value))}
        />
        <div className={styles.sliderScale}>
          <span>10 นาที</span>
          <span>60 นาที</span>
        </div>
      </div>

      <div className={styles.hint}>
        👁 แนะนำไม่เกิน {RECOMMENDED_MIN} นาทีต่อครั้ง เพื่อให้ดวงตาได้พักอย่างเหมาะสม
      </div>

      {error && <p className={styles.error} role="alert">{error}</p>}

      <button className={styles.button} type="submit" disabled={saving || ageRanges.length === 0}>
        {saving ? "กำลังบันทึก..." : submitLabel}
      </button>
    </form>
  );
}
