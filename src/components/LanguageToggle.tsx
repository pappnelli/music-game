"use client";

import { chooseLocale, useLocale } from "@/lib/i18n/client";
import { localeNames } from "@/lib/i18n/core";
import { Tooltip } from "@/components/ui/tooltip";

/** The header's language button. It names the other language in that language. */
export default function LanguageToggle() {
  const next = useLocale() === "hu" ? "en" : "hu";
  return (
    <Tooltip label={<span lang={next}>{localeNames[next]}</span>} side="bottom">
      <button type="button" lang={next} onClick={() => chooseLocale(next)} aria-label={localeNames[next]}
        className="flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-primary/30 bg-card text-xs font-black text-foreground uppercase shadow-press-xs outline-none transition-all hover:border-primary hover:bg-primary/10 focus-visible:ring-3 focus-visible:ring-ring/50 active:translate-y-0.5 active:shadow-none">
        {next}
      </button>
    </Tooltip>
  );
}
