"use client";

import { useEffect, useState } from "react";
import { Zap } from "lucide-react";
import Confetti from "@/components/game-fx/Confetti";
import { flyToken } from "@/components/game-fx/flyToken";
import { TeamDisc } from "@/components/Disc";
import { motionAllowed } from "@/components/ui/motion";
import { useAppSelector } from "@/lib/store/hooks";
import { useT } from "@/lib/i18n/client";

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
    <div aria-hidden className="pointer-events-none fixed inset-x-0 top-1/3 z-(--z-toast) overflow-hidden py-3">
      <div onAnimationEnd={() => setOn(false)}
        className="fx-ribbon flex items-center justify-center gap-3 px-4 py-3 text-2xl font-black text-white [text-shadow:0_2px_0_rgba(0,0,0,0.35)] sm:text-4xl"
        style={{ background: `color-mix(in oklch, ${color}, black 12%)`, boxShadow: `0 6px 0 0 color-mix(in oklch, ${color}, black 40%)` }}>
        <TeamDisc team={team} size={48} />
        <span className="min-w-0 truncate">{tx("Most: {0}", { "0": team.name })}</span>
      </div>
    </div>
  );
}
