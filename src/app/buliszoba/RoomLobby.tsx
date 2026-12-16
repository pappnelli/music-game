import { ReactQRCode } from "@lglab/react-qr-code";
import { TeamDisc } from "@/components/Disc";
import { Card } from "@/components/ui/card";
import { useT } from "@/lib/i18n/client";
import type { RoomView } from "@/lib/roomTypes";
import { TEAM_NAME_CLASS, teamNameGlowStyle } from "@/lib/teamColors";
import { cn } from "@/lib/utils";

/** The scan surface keeps its cream and black in both themes. */
export function JoinCode({ url, className }: { url: string; className?: string }) {
  return (
    <div className={cn("w-full rounded-lg bg-[#fdf6ff] p-4", className)}>
      <ReactQRCode value={url} size={512} level="M" svgProps={{ style: { display: "block", width: "100%", height: "auto" } }} />
    </div>
  );
}

/** Waiting for the teams: the shared display shows the code large, a phone shows who is in. */
export default function RoomLobby({ room, url }: { room: RoomView; url: string }) {
  const tx = useT();
  const { teams, capacity } = room;
  // Only a screen nobody plays on is the big invitation; a host who plays sees the lobby like the others.
  const host = room.host && !room.teamId;
  // The shared display always has one free chair to invite into; no more than the room holds.
  const free = host ? Math.max(0, Math.min(capacity, Math.max(4, teams.length + 1)) - teams.length) : 0;

  return (
    <div className={cn("grid min-w-0 gap-5", host && "flex-1 items-center tablet-land:grid-cols-2 tablet-land:gap-8")}>
      {host && (
        <Card variant="hero" className="items-center gap-4 p-5 text-center animate-pop-in">
          <h2 className="text-2xl font-black text-balance fit:text-4xl [@media(max-height:50rem)]:text-2xl!">{tx("Olvasd be a csatlakozáshoz")}</h2>
          <JoinCode url={url} className="max-w-[min(24rem,48dvh)] tv:max-w-[min(36rem,48dvh)] [@media(max-height:50rem)_and_(orientation:landscape)]:max-w-[min(24rem,calc(100dvh-22rem))]!" />
          <p className="text-sm font-semibold break-all text-muted-foreground [@media(max-height:50rem)]:text-xs">{url}</p>
        </Card>
      )}
      <div className="flex min-w-0 flex-col items-center gap-4 text-center">
        <h2 className={cn("font-black text-balance", host ? "text-3xl fit:text-5xl" : "text-2xl")}>{tx("Várakozás a csapatokra")}</h2>
        <p role="status" className="text-lg font-bold text-muted-foreground">{tx("{0} / {1} csapat csatlakozott.", { "0": teams.length, "1": capacity })}</p>
        <ul className="flex w-full flex-wrap justify-center gap-3">
          {teams.map(team => (
            <li key={team.id} className="flex w-28 flex-col items-center gap-1.5 animate-pop-in">
              <span className={cn("flex", team.id === room.teamId && "animate-float")}><TeamDisc team={team} size={host ? 76 : 60} /></span>
              <span className={cn("line-clamp-2 w-full wrap-anywhere", TEAM_NAME_CLASS)} style={teamNameGlowStyle(team.color)}>{team.name}</span>
            </li>
          ))}
          {Array.from({ length: free }, (_, index) => (
            <li key={index} aria-hidden className="flex w-28 flex-col items-center">
              <span className="size-19 rounded-full border-3 border-dashed border-border animate-pulse motion-reduce:animate-none" />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
