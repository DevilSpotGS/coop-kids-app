// ตัวละครประจำตัวที่ให้ผู้ปกครองเลือกให้ลูก แทนการอัปโหลดรูปถ่ายของเด็ก
// (เก็บข้อมูลเด็กเท่าที่จำเป็นตามความต้องการด้านความเป็นส่วนตัว)
export const AVATARS = ["rabbit", "elephant", "owl", "bear", "cat", "turtle"] as const;
export type Avatar = (typeof AVATARS)[number];
