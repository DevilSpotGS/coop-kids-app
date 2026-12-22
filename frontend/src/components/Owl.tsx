// ตัวละครนกฮูกประจำแอป (ใช้ในหน้าผู้ปกครอง)
export function Owl({ size = 120 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true">
      <path d="M22 30 L34 8 L52 22 Z" fill="#5f7d63" />
      <path d="M98 30 L86 8 L68 22 Z" fill="#5f7d63" />
      <rect x="18" y="16" width="84" height="96" rx="40" fill="#7d9f80" stroke="#4c6650" strokeWidth="4" />
      <ellipse cx="60" cy="86" rx="22" ry="18" fill="#a9c2a9" />
      <circle cx="42" cy="50" r="15" fill="#f4eedf" stroke="#d6b15e" strokeWidth="4" />
      <circle cx="78" cy="50" r="15" fill="#f4eedf" stroke="#d6b15e" strokeWidth="4" />
      <circle cx="42" cy="51" r="6" fill="#3a3a3a" />
      <circle cx="78" cy="51" r="6" fill="#3a3a3a" />
      <path d="M54 64 L66 64 L60 74 Z" fill="#e8a089" />
    </svg>
  );
}
