import { TeamDisc } from "@/components/Disc";
import Timeline from "@/components/timeline/Timeline";
import { useT } from "@/lib/i18n/client";
import type { RoomView } from "@/lib/roomTypes";
import { TEAM_NAME_CLASS, teamNameGlowStyle } from "@/lib/teamColors";
import { cn } from "@/lib/utils";

/** The teams with their score and, during a round, what each has done so far. */
export default function RoomTeams({ room, className }: { room: RoomView; className?: string }) {
  const tx = useT();
  const open = room.status === "playing" && !room.solution;

  return (
    <ul className={cn("grid min-w-0 content-start gap-2", className)}>
      {room.teams.map(team => {
        const active = room.status === "playing" && team.id === room.currentTeamId;
        const guessed = active ? room.cardPosition !== null : room.tokens.some(token => token.teamId === team.id);
        const status = !open ? null : active ? (guessed ? tx("Tipp megvan") : room.skipped ? tx("Passzolt") : tx("Gondolkodik…"))
          : guessed ? tx("Lopás") : room.passed?.includes(team.id) ? tx("Passzolt") : room.turn === team.id ? tx("Ő jön") : null;
        return (
          <li key={team.id} className={cn("grid min-w-0 gap-1 rounded-md border-2 border-border bg-muted/40 px-3 py-2 animate-pop-in-fast", !room.battle && room.winnerIds.includes(team.id) && "border-secondary bg-secondary/10")}
            style={active ? { borderColor: team.color } : undefined}>
            <div className="flex min-w-0 items-center gap-2.5">
              <TeamDisc team={team} size={36} />
              <span className="min-w-0 flex-1">
                <span className={cn("block wrap-anywhere", TEAM_NAME_CLASS)} style={teamNameGlowStyle(team.color)}>{team.name}</span>
                <span className="block text-sm font-semibold text-muted-foreground">{tx("{0} kártya · {1} token", { "0": team.cards.length, "1": team.tokens })}{room.reached?.includes(team.id) && <>{" · "}{tx("Célban")}</>}</span>
              </span>
              {status && (
                <span key={status} className={cn("shrink-0 rounded-full px-2.5 py-1 text-xs font-black animate-pop-in",
                  guessed ? "bg-accent/20 text-foreground" : "bg-muted text-muted-foreground")}>
                  {status}
                </span>
              )}
            </div>
            {room.status === "finished" && <Timeline size="mini" enlarge color={team.color} cards={[...team.cards].sort((a, b) => a.year - b.year)} />}
          </li>
        );
      })}
    </ul>
  );
}
