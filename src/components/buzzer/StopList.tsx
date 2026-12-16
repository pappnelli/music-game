"use client";

import { TeamDisc } from "@/components/Disc";
import { useT } from "@/lib/i18n/client";
import type { StopGuess } from "@/lib/buzzer";
import { TEAM_NAME_CLASS, teamNameGlowStyle } from "@/lib/teamColors";
import { cn } from "@/lib/utils";
import type { StopPlayer } from "./StopPanel";

/**
 * After the reveal: who stopped the music, in that order, and what they typed if answers are typed.
 * It says nothing about who was right.
 */
export default function StopList({ players, typed, guesses }: {
  /** In the order they stopped. */
  players: StopPlayer[];
  typed: boolean;
  guesses?: Record<string, StopGuess>;
}) {
  const tx = useT();
  if (!players.length) return null;
  return (
    <section data-testid="stop-guesses" className="mx-auto flex w-full max-w-md shrink-0 flex-col gap-2">
      <h3 className="t-section text-center text-muted-foreground">{tx("Megállították a zenét")}</h3>
      <ul className="flex flex-col gap-2">
        {players.map((player, index) => {
          const guess = guesses?.[player.id];
          return (
            <li key={player.id} className="flex items-center gap-2.5 rounded-md border-2 border-border bg-muted/40 px-3 py-2">
              <span className="w-6 shrink-0 text-center text-lg font-black tabular-nums">{index + 1}.</span>
              <TeamDisc team={player} size={30} />
              <div className="min-w-0 flex-1">
                <p className={cn("wrap-anywhere", TEAM_NAME_CLASS)} style={teamNameGlowStyle(player.color)}>{player.name}</p>
                {!typed ? null : guess
                  ? <p className="text-sm font-bold wrap-anywhere">{[guess.artist, guess.title].filter(Boolean).join(" – ")}</p>
                  : <p className="text-xs font-semibold text-muted-foreground">{tx("Nem írt be tippet.")}</p>}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
