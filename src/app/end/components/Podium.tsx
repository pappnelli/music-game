import { TeamDisc } from "@/components/Disc";
import type { Team } from "@/lib/store/gameSlice";
import { TEAM_NAME_CLASS, teamNameGlowStyle } from "@/lib/teamColors";
import { cn } from "@/lib/utils";

/** Winners are first; everyone else is placed by cards, never above second. */
export function placeOf(team: Team, teams: readonly Team[], winnerIds: readonly string[]) {
  if (winnerIds.includes(team.id)) return 1;
  return Math.max(winnerIds.length ? 2 : 1, 1 + teams.filter(other => other.cards.length > team.cards.length).length);
}

export function ranked(teams: readonly Team[], winnerIds: readonly string[]) {
  return [...teams].sort((a, b) => placeOf(a, teams, winnerIds) - placeOf(b, teams, winnerIds));
}

const heights = ["h-24 tv:h-32", "h-16 tv:h-20", "h-11 tv:h-14"];

/** The first three, the winner in the middle. The steps rise one after the other. */
export default function Podium({ teams, winnerIds }: { teams: readonly Team[]; winnerIds: readonly string[] }) {
  const [first, second, third] = ranked(teams, winnerIds);

  return (
    <ol className="hidden w-full max-w-sm items-end justify-center gap-2 fit:flex">
      {[second, first, third].filter(Boolean).map(team => {
        const place = placeOf(team, teams, winnerIds);
        const step = Math.min(place, 3) - 1;
        return (
          <li key={team.id} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
            <TeamDisc team={team} size={place === 1 ? 52 : 40} />
            <span className={cn("w-full truncate text-center text-sm", TEAM_NAME_CLASS)} style={teamNameGlowStyle(team.color)}>{team.name}</span>
            <span className={cn("fx-rise flex w-full items-start justify-center rounded-t-md pt-1 text-3xl font-black text-white [text-shadow:0_2px_0_rgba(0,0,0,0.35)]", heights[step])}
              style={{
                animationDelay: `${(3 - step) * 180}ms`,
                background: `color-mix(in oklch, ${team.color ?? "var(--primary)"}, black 10%)`,
                boxShadow: `0 5px 0 0 color-mix(in oklch, ${team.color ?? "var(--primary)"}, black 40%)`,
              }}>
              {place}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
