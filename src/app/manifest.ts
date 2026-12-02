import type { MetadataRoute } from "next";
import { msg, translate } from "@/lib/i18n/core";
import { getLocale } from "@/lib/i18n/server";

// Icons are rendered by `node scripts/generate-app-icons.mjs` from the disc in `icon.svg`.
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const locale = await getLocale();
  return {
    id: "/",
    name: "Music Game",
    short_name: "Music Game",
    description: translate(locale, msg("Zenei idővonaljáték szólóban és csapatokkal.")),
    lang: locale,
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    // Candy Neon light base (--background) and hero pink (--primary).
    background_color: "#fdf0fb",
    theme_color: "#fdf0fb",
    categories: ["games", "music", "entertainment"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
