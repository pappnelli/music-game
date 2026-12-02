"use client";

import { useEffect } from "react";
import { useTheme } from "next-themes";

const BACKGROUND = { light: "#fdf0fb", dark: "#1e0a2e" } as const;

/**
 * The `viewport.themeColor` tags follow the OS color scheme. When the player picks a theme in the
 * app, point both tags at that theme's background so the browser/status bar still matches.
 */
export default function ThemeColorSync() {
  const { resolvedTheme } = useTheme();
  useEffect(() => {
    if (resolvedTheme !== "light" && resolvedTheme !== "dark") return;
    document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach(meta => {
      meta.content = BACKGROUND[resolvedTheme];
    });
  }, [resolvedTheme]);
  return null;
}
