"use client";

// ห้องของจอเด็ก (S3-02): สร้างห้องเมื่อเลือกโปรไฟล์ แสดงรหัสให้มือถือผู้ปกครองเชื่อมต่อ
// อยู่ใน layout ของ /play/[childId] การเชื่อมต่อจึงไม่หลุดตอนเปลี่ยนจากหน้าเลือกนิทานไปหน้าเล่นนิทาน
import { useParams, usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Socket } from "socket.io-client";
import { api } from "@/lib/api";
import { openSocket, type SessionEndPayload } from "@/lib/socket";
import { RestScreen } from "./RestScreen";
import { useUser } from "@/lib/useUser";

type KidRoom = {
  roomCode: string | null;
  phoneConnected: boolean;
  socket: Socket | null;
  error: string;
  // รอบการใช้งานจบแล้ว (ครบเวลา ผู้ปกครองกดจบ หรือฟังจบเรื่อง) จอเด็กแสดงหน้าพักแทนทุกหน้า (S4-04)
  sessionOver: SessionEndPayload | null;
};

const EMPTY: KidRoom = { roomCode: null, phoneConnected: false, socket: null, error: "", sessionOver: null };
const Ctx = createContext<KidRoom>(EMPTY);
export const useKidRoom = () => useContext(Ctx);

const storageKey = (childId: string) => `kid-room:${childId}`;

export function KidRoomProvider({ children }: { children: ReactNode }) {
  const { childId } = useParams<{ childId: string }>();
  const router = useRouter();
  const pathname = usePathname();
  const pathRef = useRef(pathname);
  pathRef.current = pathname;
  const routerRef = useRef(router);
  routerRef.current = router;
  const { user } = useUser();
  const [state, setState] = useState<KidRoom>(EMPTY);

  useEffect(() => {
    if (!user) return;
    let socket: Socket | null = null;
    let cancelled = false;

    async function createRoom() {
      const { room } = await api<{ room: { roomCode: string } }>("/api/rooms", { method: "POST", body: { childId: Number(childId) } });
      sessionStorage.setItem(storageKey(childId), room.roomCode);
      return room.roomCode;
    }

    function connect(roomCode: string, retried: boolean) {
      if (cancelled) return;
      socket = openSocket({ role: "kid", roomCode });
      setState({ ...EMPTY, roomCode, socket });
      socket.on("room:join", () => setState((s) => ({ ...s, phoneConnected: true })));
      // เริ่มรอบใหม่ (ผู้ปกครองเริ่มจากมือถือ) ออกจากหน้าพัก
      socket.on("session:start", () => setState((s) => ({ ...s, sessionOver: null })));
      // จบรอบ: ล้างจุดที่ฟังค้างไว้ เพื่อไม่ให้เปิดนิทานแล้วเล่นต่อเองได้
      const onOver = (payload: SessionEndPayload) => {
        clearProgress(childId);
        setState((s) => ({ ...s, sessionOver: payload }));
      };
      socket.on("session:timeout", onOver);
      socket.on("session:end", onOver);
      // มือถือหลุด (เช่น ปิดหน้าจอ) แสดงรหัสให้เชื่อมใหม่ (S3-06)
      socket.on("room:leave", ({ role }: { role: string }) => {
        if (role === "parent") setState((s) => ({ ...s, phoneConnected: false }));
      });
      // ห้องเดิมใช้ไม่ได้แล้ว (เช่น ปิดไปแล้ว) สร้างห้องใหม่ 1 ครั้ง
      socket.on("room:error", async (message: string) => {
        socket?.disconnect();
        sessionStorage.removeItem(storageKey(childId));
        if (retried) return setState((s) => ({ ...s, error: message }));
        connect(await createRoom(), true);
      });
      // มือถือเลือกนิทาน ให้จอเด็กเปิดนิทานเรื่องนั้น
      socket.on("story:start", ({ storyId }: { storyId: number }) => {
        const target = `/play/${childId}/stories/${storyId}`;
        if (pathRef.current !== target) routerRef.current.push(target);
      });
    }

    (async () => {
      try {
        const saved = sessionStorage.getItem(storageKey(childId));
        connect(saved ?? (await createRoom()), !saved);
      } catch {
        setState((s) => ({ ...s, error: "สร้างรหัสเชื่อมต่อไม่สำเร็จ ลองรีเฟรชหน้า" }));
      }
    })();

    return () => {
      cancelled = true;
      socket?.disconnect();
    };
    // เชื่อมต่อใหม่เฉพาะเมื่อเปลี่ยนผู้ใช้หรือโปรไฟล์ลูก การเปลี่ยนหน้าภายในจอเด็กใช้การเชื่อมต่อเดิม
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, childId]);

  return <Ctx.Provider value={state}>{state.sessionOver ? <RestScreen reason={state.sessionOver.reason} /> : children}</Ctx.Provider>;
}

function clearProgress(childId: string) {
  try {
    Object.keys(sessionStorage)
      .filter((k) => k.startsWith(`progress:${childId}:`))
      .forEach((k) => sessionStorage.removeItem(k));
  } catch {
    // ไม่มี sessionStorage ก็ไม่มีอะไรต้องล้าง
  }
}
