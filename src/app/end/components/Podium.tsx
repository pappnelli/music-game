import { TeamDisc } from "@/components/Disc";
import type { Team } from "@/lib/store/gameSlice";
import { TEAM_NAME_CLASS, teamNameGlowStyle } from "@/lib/teamColors";
import { cn } from "@/lib/utils";
import { ranked } from "@/lib/standings";

const heights = ["h-24 tv:h-32", "h-16 tv:h-20", "h-11 tv:h-14"];

/** Everyone on the first three places, the winner in the middle; a shared place shows all its teams.
 * The steps rise one after the other. */
export default function Podium({ teams, places }: { teams: readonly Team[]; places: Record<string, number> }) {
  const [first, second, ...rest] = ranked(teams, places).filter(team => places[team.id] <= 3);

  return (
    <ol className="flex w-full max-w-sm shrink-0 items-end justify-center gap-2 pb-1.5">
      {[second, first, ...rest].filter(Boolean).map(team => {
        const place = places[team.id];
        const step = Math.min(place, 3) - 1;
        return (
          <li key={team.id} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
            <TeamDisc team={team} size={place === 1 ? 52 : 40} />
            <span className={cn("w-full truncate text-center text-sm", TEAM_NAME_CLASS)} style={teamNameGlowStyle(team.color)}>{team.name}</span>
            <span className={cn("fx-rise flex w-full items-start justify-center rounded-t-xl border-2 border-b-0 border-rim pt-1 text-3xl font-black text-candy-ink", heights[step])}
              style={{
                animationDelay: `${(3 - step) * 180}ms`,
                background: `linear-gradient(170deg, color-mix(in oklch, ${team.color ?? "var(--primary)"}, #fde6f6 45%), ${team.color ?? "var(--primary)"})`,
                boxShadow: "0 5px 0 0 var(--shadow-deep)",
              }}>
              {place}
            </span>
          </li>
        );
      })}
      {/* Two teams still get a whole podium: the third step stands empty. */}
      {teams.length === 2 && second && places[second.id] > 1 && (
        <li aria-hidden className="flex min-w-0 flex-1 flex-col items-center">
          <span className={cn("fx-rise w-full rounded-t-xl border-2 border-b-0 border-dashed border-border bg-muted/40", heights[2])} />
        </li>
      )}
    </ol>
  );
}
