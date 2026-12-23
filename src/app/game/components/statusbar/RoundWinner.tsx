"use client";

import { useAppSelector } from "@/lib/store/hooks";
import { TEAM_NAME_CLASS, teamNameGlowStyle } from "@/lib/teamColors";
import { cn } from "@/lib/utils";
import { PartyPopper, Sparkles, Trophy } from "lucide-react";
import { useT } from "@/lib/i18n/client";

export default function RoundWinner() {
  const tx = useT();
  const { teams, roundWinnerId } = useAppSelector((s) => s.game);
  const winner = teams.find((t) => t.id === roundWinnerId);

  if (!winner) {
    return (
      <div className="flex shrink-0 items-center gap-2 rounded-md border-2 border-dashed border-border bg-muted/40 px-3 py-2 text-xs font-bold text-muted-foreground">
        <Trophy className="size-4" />
        {tx("Ebben a körben senki sem találta el")}
      </div>
    );
  }

  return (
    <div
      className="relative mb-[5px] flex w-full shrink-0 flex-col items-center gap-1.5 overflow-hidden rounded-lg border-2 px-4 py-3 text-center animate-pop-in [@container(max-height:34rem)]:gap-0.5! [@container(max-height:34rem)]:py-2!"
      style={{
        borderColor: winner.color,
        background: `linear-gradient(150deg, color-mix(in oklch, ${winner.color}, white 25%), color-mix(in oklch, ${winner.color}, black 10%))`,
        boxShadow: `0 5px 0 0 color-mix(in oklch, ${winner.color}, black 35%)`,
      }}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_30%_15%,rgba(255,255,255,0.5),transparent_55%)]"
      />
      <Sparkles aria-hidden className="absolute top-2 left-3 size-3.5 text-[#fde6f6]/80 animate-twinkle [--anim-duration:1.8s]" />
      <Sparkles
        aria-hidden
        className="absolute right-3 bottom-2 size-3 text-[#fde6f6]/80 animate-twinkle [animation-delay:0.3s]"
      />

      <span className="relative flex size-9 items-center [@container(max-height:34rem)]:hidden! justify-center rounded-full border-2 border-[#fde6f6]/50 bg-[#fde6f6]/20 shadow-press-xs shadow-black/25 animate-wiggle [--anim-duration:1.2s]">
        <Trophy className="size-5 text-[#fde6f6] drop-shadow" />
      </span>

      <span className="relative flex items-center gap-1 text-xs font-black tracking-widest text-[#fde6f6]/90 uppercase drop-shadow">
        <PartyPopper className="size-3.5" />
        {tx("A kör győztese")}
        <PartyPopper className="size-3.5 -scale-x-100" />
      </span>

      <span
        className={cn("relative text-xl text-[#fde6f6] sm:text-2xl", TEAM_NAME_CLASS)}
        style={{ ...teamNameGlowStyle(winner.color), color: "white" }}
      >
        {winner.name}
      </span>
    </div>
  );
}
