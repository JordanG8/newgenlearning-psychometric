import type { Metadata, Viewport } from "next";
import "@fontsource-variable/assistant";
import "katex/dist/katex.min.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "NewGenLearning · סימולטור פסיכומטרי",
  description:
    "סימולטור פסיכומטרי מקוצר עם שאלות אמת של מאל״ו, בדיקת חיבור מבוססת AI, וניטור מצב זרימה.",
};

export const viewport: Viewport = {
  themeColor: "#111110",
  interactiveWidget: "resizes-content",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="he" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
