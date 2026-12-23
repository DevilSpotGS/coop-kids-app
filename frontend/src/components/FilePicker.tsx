"use client";

// ปุ่มเลือกไฟล์ภาพหรือเสียง อัปโหลดทันทีแล้วส่งที่อยู่ไฟล์กลับ
import { useState } from "react";
import styles from "@/components/admin.module.css";
import { ApiError, uploadFile } from "@/lib/api";

export function FilePicker({ kind, label, onUploaded }: { kind: "image" | "audio"; label: string; onUploaded: (url: string) => void }) {
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  async function pick(file: File | undefined) {
    if (!file) return;
    setError("");
    setStatus("กำลังอัปโหลด...");
    try {
      onUploaded(await uploadFile(file));
      setStatus(`อัปโหลดแล้ว: ${file.name}`);
    } catch (err) {
      setStatus("");
      setError(err instanceof ApiError ? err.message : "อัปโหลดไม่สำเร็จ");
    }
  }

  return (
    <label className={styles.drop}>
      {label}
      <input
        type="file"
        accept={kind === "image" ? "image/png,image/jpeg,image/webp" : "audio/mpeg,audio/mp4,audio/x-m4a,audio/ogg,audio/wav"}
        style={{ display: "block", margin: "8px auto 0", fontSize: 12 }}
        onChange={(e) => pick(e.target.files?.[0])}
      />
      {status && <span style={{ display: "block", marginTop: 6 }}>{status}</span>}
      {error && <span style={{ display: "block", marginTop: 6, color: "#a2412d" }}>{error}</span>}
    </label>
  );
}
