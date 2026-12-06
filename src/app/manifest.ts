import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "NewGenLearning · סימולטור פסיכומטרי",
    short_name: "NewGenLearning",
    description: "סימולטור פסיכומטרי מקוצר עם שאלות אמת, תחקור חכם ושיעורי 5 דקות.",
    start_url: "/",
    display: "standalone",
    dir: "rtl",
    lang: "he",
    background_color: "#101b39",
    theme_color: "#0b1330",
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/app-icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
