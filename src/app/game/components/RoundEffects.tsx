"use client";

import { useEffect, useState } from "react";
import { Zap } from "lucide-react";
import Confetti from "@/components/game-fx/Confetti";
import WinFlash from "@/components/game-fx/WinFlash";
import { flyToken } from "@/components/game-fx/flyToken";
import { TeamDisc } from "@/components/Disc";
import { motionAllowed } from "@/components/ui/motion";
import { useAppSelector } from "@/lib/store/hooks";
import { useT } from "@/lib/i18n/client";
import { TEAM_NAME_CLASS, teamNameGlowStyle } from "@/lib/teamColors";
import { cn } from "@/lib/utils";

/** The show around a round: "now: <team>" at its start, the celebration at the reveal. */
export default function RoundEffects() {
  const { showSolution, roundWinnerId, currentTeamId, teams, completedRounds } = useAppSelector(s => s.game);
  const current = teams.find(team => team.id === currentTeamId);

  if (!showSolution) return current ? <TurnRibbon key={`${current.id}-${completedRounds ?? 0}`} team={current} /> : null;

  const winner = teams.find(team => team.id === roundWinnerId);
  return winner ? <Win key={winner.id} id={winner.id} color={winner.color} stolen={winner.id !== currentTeamId} /> : null;
}

function Win({ id, color, stolen }: { id: string; color?: string; stolen: boolean }) {
  useEffect(() => {
    const frame = requestAnimationFrame(() => flyToken(
      document.querySelector("[data-reveal]"),
      document.querySelector(`[data-team-row="${CSS.escape(id)}"]`),
      color ?? "var(--primary)",
    ));
    return () => cancelAnimationFrame(frame);
  }, [id, color]);

  return (
    <>
      <WinFlash color={color} />
      <Confetti color={color} />
      {stolen && (
        <div aria-hidden className="pointer-events-none fixed inset-0 z-(--z-toast) flex items-center justify-center">
          <Zap className="fx-bolt size-40 fill-secondary text-secondary-deep" />
        </div>
      )}
    </>
  );
}

function TurnRibbon({ team }: { team: { name: string; color?: string } }) {
  const tx = useT();
  const [on, setOn] = useState(false);

  useEffect(() => {
    if (!motionAllowed()) return;
    const frame = requestAnimationFrame(() => setOn(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  if (!on) return null;
  const color = team.color ?? "var(--primary)";

  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 top-1/3 z-(--z-toast) flex justify-center px-4">
      <div onAnimationEnd={() => setOn(false)}
        className="fx-ribbon relative flex max-w-full items-center gap-4 overflow-hidden rounded-xl border-2 bg-popover py-4 pr-7 pl-4 backdrop-blur-md"
        style={{ borderColor: color, boxShadow: `0 8px 0 0 color-mix(in oklch, ${color}, black 30%)` }}>
        <span className="absolute inset-0" style={{ background: `linear-gradient(115deg, color-mix(in oklch, ${color}, transparent 78%), transparent 70%)` }} />
        <span className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-primary via-secondary to-accent" />
        <span className="relative flex shrink-0"><TeamDisc team={team} size={56} /></span>
        <span className="relative flex min-w-0 flex-col gap-0.5">
          <span className="text-xs font-black tracking-widest text-muted-foreground uppercase">{tx("Következő kör")}</span>
          <span className={cn("truncate text-2xl sm:text-3xl", TEAM_NAME_CLASS)} style={teamNameGlowStyle(color)}>{team.name}</span>
        </span>
      </div>
    </div>
  );
}
