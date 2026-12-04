import type { ReactNode } from "react";
import Disc from "@/components/Disc";
import { cn } from "@/lib/utils";

/** The box the timeline in play sits in. */
export function TimelineFrame({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("w-full min-w-0 shrink-0 rounded-lg border-2 border-primary/25 bg-card/60 shadow-press-md", className)}>{children}</div>;
}

/** The song being guessed, face down. */
export function MysteryCard() {
  return (
    <div aria-hidden className="relative flex aspect-[4/3] w-full max-w-xs animate-pop-in flex-col items-center justify-center gap-2 self-center justify-self-center overflow-hidden rounded-xl border-2 border-primary-deep bg-gradient-to-br from-primary to-secondary shadow-press-lg shadow-primary-deep max-sm:aspect-auto max-sm:flex-row max-sm:py-3 [@media(max-height:50rem)]:lg:gap-1">
      <Disc size={56} spin spinDuration="4s" colorA="var(--card)" colorB="var(--secondary)" shadow="0 4px 0 0 rgba(20,10,43,0.35)" />
      <span className="animate-float text-6xl leading-none font-black text-primary-foreground [@media(max-height:50rem)]:lg:text-5xl">?</span>
    </div>
  );
}
