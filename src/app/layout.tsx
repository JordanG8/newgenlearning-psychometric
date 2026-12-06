import type { Metadata, Viewport } from "next";
import "@fontsource-variable/assistant";
import "katex/dist/katex.min.css";
import "./globals.css";
import { SPLASH_SEEN_SCRIPT, SplashScreen } from "@/components/SplashScreen";

export const metadata: Metadata = {
  title: "NewGenLearning · סימולטור פסיכומטרי",
  description:
    "סימולטור פסיכומטרי מקוצר עם שאלות אמת של מאל״ו, בדיקת חיבור מבוססת AI, וניטור מצב זרימה.",
  applicationName: "NewGenLearning",
  appleWebApp: {
    capable: true,
    title: "NewGenLearning",
    statusBarStyle: "black-translucent",
  },
};

export const viewport: Viewport = {
  themeColor: "#0b1330",
  interactiveWidget: "resizes-content",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="he" dir="rtl" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SPLASH_SEEN_SCRIPT }} />
        <link rel="preload" href="/brand/loader-dark.svg" as="image" />
      </head>
      <body>
        <SplashScreen />
        {children}
      </body>
    </html>
  );
}
