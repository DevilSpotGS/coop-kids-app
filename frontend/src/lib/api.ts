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
