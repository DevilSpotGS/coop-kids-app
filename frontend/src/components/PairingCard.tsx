"use client";

// การ์ดเชื่อมต่อมือถือผู้ปกครอง: รหัส 6 หลักและ QR code (S3-02, Figma ภาพที่ 13)
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { remoteUrl } from "@/lib/socket";

export function PairingCard({ roomCode, compact = false }: { roomCode: string; compact?: boolean }) {
  const [qr, setQr] = useState("");

  useEffect(() => {
    QRCode.toDataURL(remoteUrl(roomCode), { margin: 1, width: 240, color: { dark: "#2f3a31", light: "#fffdf7" } })
      .then(setQr)
      .catch(() => setQr(""));
  }, [roomCode]);

  const spaced = `${roomCode.slice(0, 3)} ${roomCode.slice(3)}`;
  return (
    <div
      data-testid="pairing-card"
      style={{
        display: "flex",
        alignItems: "center",
        gap: 18,
        background: "#fffdf7",
        borderRadius: 20,
        padding: compact ? 12 : 16,
        boxShadow: "0 4px 12px rgba(60,60,40,0.06)",
      }}
    >
      {qr && <img src={qr} alt="QR code สำหรับเชื่อมต่อมือถือผู้ปกครอง" width={compact ? 96 : 132} height={compact ? 96 : 132} />}
      <div>
        <p style={{ margin: 0, fontSize: 14, color: "#6b736c" }}>📱 ผู้ปกครองสแกน QR หรือใส่รหัสในมือถือ</p>
        <p data-testid="room-code" data-code={roomCode} style={{ margin: "4px 0", fontSize: compact ? 28 : 36, fontWeight: 700, letterSpacing: 4 }}>
          {spaced}
        </p>
        <p style={{ margin: 0, fontSize: 13, color: "#8a918a" }}>หรือเปิดหน้า "เชื่อมต่อจอ" บนมือถือที่เข้าสู่ระบบบัญชีเดียวกัน</p>
      </div>
    </div>
  );
}
