"use client";

// ดึงข้อมูลผู้ปกครองที่เข้าสู่ระบบอยู่ ถ้ายังไม่เข้าสู่ระบบจะพาไปหน้า login (TC-04)
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, type User } from "./api";

export function useUser() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    api<{ user: User }>("/api/auth/me")
      .then((data) => setUser(data.user))
      .catch(() => router.replace("/login"));
  }, [router]);

  async function logout() {
    await api("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    router.replace("/login");
  }

  return { user, logout };
}
