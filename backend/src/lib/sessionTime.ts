// คำนวณเวลาใช้จอของรอบการใช้งาน
// นับตามเวลาจริงตั้งแต่เริ่มเล่น รวมช่วงหยุดทำภารกิจและช่วงที่ผู้ปกครองกดหยุดชั่วคราว
// (ตัดสินใจ 16/12/2569 เพื่อไม่ให้การกดหยุดกลายเป็นการยืดเวลาใช้จอ)

const MS_PER_MINUTE = 60_000;

/** จำนวนนาทีที่ใช้ไปของรอบ ปัดลงเป็นนาทีเต็ม ถ้ายังไม่จบรอบให้ใช้เวลาปัจจุบัน */
export function minutesUsed(startedAt: Date, endedAt: Date | null, now: Date = new Date()): number {
  const end = endedAt ?? now;
  const ms = end.getTime() - startedAt.getTime();
  if (ms <= 0) return 0;
  return Math.floor(ms / MS_PER_MINUTE);
}

/** เวลาที่เหลือของรอบ (มิลลิวินาที) ไม่ต่ำกว่า 0 */
export function remainingMs(startedAt: Date, limitMinutes: number, now: Date = new Date()): number {
  const deadline = startedAt.getTime() + limitMinutes * MS_PER_MINUTE;
  return Math.max(0, deadline - now.getTime());
}

/** ครบเวลาใช้จอแล้วหรือยัง */
export function isTimeUp(startedAt: Date, limitMinutes: number, now: Date = new Date()): boolean {
  return remainingMs(startedAt, limitMinutes, now) === 0;
}
