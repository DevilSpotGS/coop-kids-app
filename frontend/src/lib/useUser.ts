"use client";

// ดึงข้อมูลผู้ปกครองที่เข้าสู่ระบบอยู่ ถ้ายังไม่เข้าสู่ระบบจะพาไปหน้า login (TC-04)
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, type User } from "./api";

export function useUser() {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    api<{ user: User }>("/api/auth/me")
      .then((data) => setUser(data.user))
      // ส่งที่อยู่หน้าเดิมไปด้วย เข้าสู่ระบบแล้วจะกลับมาหน้านี้ (เช่น สแกน QR บนมือถือที่ยังไม่ได้เข้าสู่ระบบ)
      .catch(() => router.replace(`/login?next=${encodeURIComponent(pathname + window.location.search)}`));
  }, [router, pathname]);

  async function logout() {
    await api("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    router.replace("/login");
  }

  return { user, logout };
}
