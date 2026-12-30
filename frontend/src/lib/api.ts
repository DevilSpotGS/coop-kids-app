// เรียก API ของ backend จากหน้าเว็บ
// credentials: "include" ให้เบราว์เซอร์ส่ง cookie เข้าสู่ระบบไปด้วย (backend อยู่คนละพอร์ต)
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4100";

export type User = { id: number; email: string; role: "parent" | "admin" };

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details: string[] = [],
  ) {
    super(message);
  }
}

export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: options.method ?? "GET",
      credentials: "include",
      headers: options.body === undefined ? undefined : { "Content-Type": "application/json" },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError(0, "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ลองใหม่อีกครั้ง");
  }

  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(res.status, data.error ?? "เกิดข้อผิดพลาด", data.details ?? []);
  }
  return data as T;
}

export type Child = {
  id: number;
  nickname: string;
  avatar: string;
  ageRangeId: number;
  sessionLimitMin: number;
};

export type AgeRange = { id: number; label: string; minAge: number; maxAge: number };

export type ChildInput = Omit<Child, "id">;

// ไฟล์ที่อัปโหลดเก็บอยู่ที่ backend (/uploads/...) ต้องเติมที่อยู่ backend ก่อนแสดง
export function fileUrl(url: string) {
  return url.startsWith("/uploads/") ? `${API_URL}${url}` : url;
}

// อัปโหลดภาพหรือเสียง (เฉพาะ admin) คืนที่อยู่ไฟล์ /uploads/...
export async function uploadFile(file: File): Promise<string> {
  const form = new FormData();
  form.append("file", file);
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/uploads`, { method: "POST", credentials: "include", body: form });
  } catch {
    throw new ApiError(0, "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ลองใหม่อีกครั้ง");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error ?? "อัปโหลดไม่สำเร็จ");
  return data.url as string;
}

export type StoryStatus = "draft" | "published";
export type Scene = { id: number; partId: number; orderNo: number; imageUrl: string; audioUrl: string; narration: string | null };
export type Part = { id: number; storyId: number; orderNo: number; title: string; missionId: number; scenes: Scene[] };
export type Story = { id: number; title: string; coverUrl: string; ageRangeId: number; status: StoryStatus };
export type StorySummary = Story & { partCount: number };
export type StoryDetail = Story & { parts: Part[] };
export type Mission = { id: number; title: string; categoryId: number; categoryName: string; estMinutes: number };
// คลังภารกิจ (S4-01)
export type MissionCategory = { id: number; name: string };
export type MissionItem = Mission & { voiceUrl: string; iconUrl: string; usedBy: number };

// ข้อมูลนิทานสำหรับจอเด็ก (เฉพาะที่เผยแพร่แล้ว)
export type StoryCard = { id: number; title: string; coverUrl: string; ageRangeId: number; partCount: number };
export type PlayableMission = { id: number; title: string; voiceUrl: string; iconUrl: string; estMinutes: number };
export type PlayablePart = { id: number; orderNo: number; title: string; mission: PlayableMission; scenes: Scene[] };
export type PlayableStory = { id: number; title: string; coverUrl: string; ageRangeId: number; parts: PlayablePart[] };
