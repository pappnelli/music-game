"use client";

import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n/client";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export default function ThemeToggle({ className }: { className?: string }) {
  const tx = useT();
  // `resolvedTheme` also covers the "system" choice from the settings page.
  const { resolvedTheme: theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // Microtask használatával elkerüljük a szinkron setState linter hibát
    queueMicrotask(() => setMounted(true));
  }, []);

  if (!mounted) {
    // Reserve the icon button's footprint to avoid layout shift while the theme resolves
    return <div className={cn("size-10 shrink-0", className)} />;
  }

  return (
    <Tooltip label={tx("Világos és sötét téma váltása")} side="bottom">
      <button
        type="button"
        onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        aria-label={tx("Világos és sötét téma váltása")}
        className={cn("flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-primary/30 bg-card text-foreground shadow-press-xs outline-none transition-[color,background-color,border-color,box-shadow,opacity,translate,scale,rotate] hover:border-primary hover:bg-primary/10 focus-visible:ring-3 focus-visible:ring-ring/50 active:translate-y-0.5 active:shadow-none", className)}
      >
        {theme === "dark" ? <Sun className="size-5 text-accent" /> : <Moon className="size-5 text-secondary" />}
      </button>
    </Tooltip>
  );
}
