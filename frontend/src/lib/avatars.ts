// ตัวละครประจำตัวเด็ก ต้องตรงกับรายการใน backend/src/lib/avatars.ts
export const AVATARS = [
  { id: "rabbit", label: "กระต่าย", emoji: "🐰", bg: "#f7d9cf" },
  { id: "elephant", label: "ช้าง", emoji: "🐘", bg: "#dfe7f2" },
  { id: "owl", label: "นกฮูก", emoji: "🦉", bg: "#e3ead9" },
  { id: "bear", label: "หมี", emoji: "🐻", bg: "#f0e1cc" },
  { id: "cat", label: "แมว", emoji: "🐱", bg: "#f6ecc8" },
  { id: "turtle", label: "เต่า", emoji: "🐢", bg: "#d6eadf" },
] as const;

export type AvatarId = (typeof AVATARS)[number]["id"];

export function avatarOf(id: string) {
  return AVATARS.find((a) => a.id === id) ?? AVATARS[0];
}
