"use client";

import { Maximize, Minimize } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useFullscreen } from "@/lib/device";
import { useT } from "@/lib/i18n/client";

/** Header icon button for shared-display screens. Renders nothing where fullscreen is unavailable (iPhone). */
export default function FullscreenButton() {
  const tx = useT();
  const { supported, isFullscreen, toggle } = useFullscreen();
  if (!supported) return null;
  return (
    <Button type="button" variant="ghost" size="icon" className="size-10 shrink-0" onClick={() => void toggle()}
      aria-label={isFullscreen ? tx("Kilépés a teljes képernyőből") : tx("Teljes képernyő")} aria-pressed={isFullscreen}>
      {isFullscreen ? <Minimize className="size-5" /> : <Maximize className="size-5" />}
    </Button>
  );
}
