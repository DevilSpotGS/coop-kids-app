// วงกลมตัวละครประจำตัวเด็ก
import { avatarOf } from "@/lib/avatars";

export function Avatar({ id, size = 64 }: { id: string; size?: number }) {
  const a = avatarOf(id);
  return (
    <span
      role="img"
      aria-label={a.label}
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        background: a.bg,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: size * 0.55,
        flexShrink: 0,
      }}
    >
      {a.emoji}
    </span>
  );
}
