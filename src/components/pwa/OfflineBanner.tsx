"use client";

import { useEffect, useRef, useState } from "react";
import { Wifi, WifiOff } from "lucide-react";
import { useOnline } from "@/lib/device";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/client";

/**
 * App-wide connection strip, pinned above the bottom safe area (and the mobile tab bar) so it never
 * covers header controls. Shows while offline, then briefly
 * confirms the reconnection. Local games keep working offline (see public/sw.js); this only explains why saving,
 * rooms and duels pause.
 */
export default function OfflineBanner() {
  const tx = useT();
  const online = useOnline();
  const [backOnline, setBackOnline] = useState(false);
  const wasOffline = useRef(false);

  useEffect(() => {
    if (!online) {
      wasOffline.current = true;
      return;
    }
    if (!wasOffline.current) return;
    wasOffline.current = false;
    queueMicrotask(() => setBackOnline(true));
    const timer = setTimeout(() => setBackOnline(false), 2500);
    return () => clearTimeout(timer);
  }, [online]);

  if (online && !backOnline) return null;

  return (
    <div role="status" aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(0.75rem+env(safe-area-inset-bottom)+var(--tabbar-offset,0px))] z-[60] flex justify-center px-3">
      <p className={cn("flex items-center gap-2 rounded-full border-2 px-4 py-1.5 text-xs font-black shadow-press-sm",
        online ? "border-accent bg-popover text-foreground" : "border-destructive bg-destructive text-destructive-foreground")}>
        {online
          ? <><Wifi className="size-4" aria-hidden />{" "}{tx("Újra van kapcsolat")}</>
          : <><WifiOff className="size-4" aria-hidden />{" "}{tx("Nincs internetkapcsolat – a mentés és az online játék szünetel")}</>}
      </p>
    </div>
  );
}
