import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Coop Kids App",
  description: "โปรเจกต์จบสหกิจ: แอปสำหรับเด็กอนุบาล",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="th">
      <body style={{ fontFamily: '"Prompt", "Noto Sans Thai", "Leelawadee UI", Tahoma, sans-serif', margin: 0 }}>{children}</body>
    </html>
  );
}
