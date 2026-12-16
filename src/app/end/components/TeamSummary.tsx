"use client";

import { TeamDisc } from "@/components/Disc";
import Timeline from "@/components/timeline/Timeline";
import { Card } from "@/components/ui/card";
import { CountUp, Progress, StatTile } from "@/components/ui/stat-tile";
import { describeScore } from "@/lib/gameResults";
import type { Team } from "@/lib/store/gameSlice";
import { useAppSelector } from "@/lib/store/hooks";
import { TEAM_NAME_CLASS, teamNameGlowStyle } from "@/lib/teamColors";
import { useEdgeFadeStyle } from "@/lib/useEdgeFade";
import { cn } from "@/lib/utils";
import { Coins, DiscAlbum, ListOrdered, Medal, Repeat } from "lucide-react";
import { useRef } from "react";
import { useT } from "@/lib/i18n/client";
import { ranked } from "@/lib/standings";

export default function TeamSummary({ teams, places }: { teams: Team[]; places: Record<string, number> }) {
  const tx = useT();
  const listRef = useRef<HTMLDivElement>(null);
  const listFadeStyle = useEdgeFadeStyle(listRef, "y");
  const completedRounds = useAppSelector(state => state.game.completedRounds);
  const tieBreak = useAppSelector(state => state.game.tieBreak);
  const podium = useAppSelector(state => !!state.game.reached);
  const won = teams.reduce((sum, team) => sum + Math.max(0, team.cards.length - 1), 0);

  return (
    <Card className="shrink-0 gap-3 p-4 sm:p-5 fit:h-full fit:min-h-0 fit:shrink">
      <h2 className="flex shrink-0 items-center gap-2 text-sm font-black tracking-wide text-foreground uppercase">
        <ListOrdered className="size-4 text-primary" />
        {tx("Végeredmény")}
      </h2>

      <p className="t-caption shrink-0">
        {podium && <>{tx("Elöl a célba érés sorrendje áll.")}{" "}</>}
        {tieBreak === "values" ? tx("A helyezést a kártyák száma dönti el, egyenlőségnél a tokenek, majd a saját találatok.")
          : tieBreak === "battle" ? tx("A helyezést a kártyák száma dönti el, egyenlőségnél a zenecsata.")
          : tx("A helyezést a kártyák száma dönti el.")}
      </p>

      <div className="grid shrink-0 grid-cols-2 gap-2">
        {completedRounds !== undefined && <StatTile label={tx("Lejátszott körök")} value={completedRounds} icon={<Repeat />} />}
        <StatTile label={tx("Megszerzett kártyák")} value={won} icon={<DiscAlbum />} className={cn(completedRounds === undefined && "col-span-2")} />
      </div>

      <div ref={listRef} style={listFadeStyle} className="flex flex-col gap-3 pb-1.5 fit:min-h-0 fit:flex-1 fit:overflow-y-auto fit:pr-1">
        {ranked(teams, places).map((team, index) => (
          <TeamStandingRow key={team.id} team={team} index={index} first={places[team.id] === 1} />
        ))}
      </div>
    </Card>
  );
}

function TeamStandingRow({ team, index, first }: { team: Team; index: number; first: boolean }) {
  const tx = useT();
  const { completedRounds, hitsByTeam, roundsByTeam } = useAppSelector(state => state.game);
  const cards = [...(team.cards ?? [])].sort((a, b) => a.year - b.year);
  // Saves from before round counting only know the cards won.
  const counted = completedRounds !== undefined;
  const hits = counted ? hitsByTeam?.[team.id] ?? 0 : Math.max(0, team.cards.length - 1);
  const rounds = counted ? roundsByTeam?.[team.id] ?? 0 : undefined;

  return (
    <section
      className={cn("flex shrink-0 flex-col gap-1.5 rounded-md border-2 p-3 animate-item-in", !first && "border-border bg-muted/30")}
      style={{
        animationDelay: `${300 + index * 220}ms`,
        ...(first && team.color ? { borderColor: team.color, boxShadow: `0 4px 0 0 color-mix(in oklch, ${team.color}, black 25%)` } : {}),
      }}
    >
      <div className="flex items-center gap-2">
        {first && <Medal className="size-5 shrink-0 text-secondary animate-wiggle" aria-hidden />}
        <TeamDisc team={team} size={30} />
        <h3 className={cn("min-w-0 flex-1 truncate text-base", TEAM_NAME_CLASS)} style={teamNameGlowStyle(team.color)}>
          {team.name}
        </h3>
        <span className="flex items-center gap-1 text-sm font-bold text-secondary">
          <Coins className="size-4" aria-hidden />
          {team.tokens}
        </span>
        <span className="flex items-center gap-1 text-sm font-bold text-primary">
          <DiscAlbum className="size-4" aria-hidden />
          <CountUp value={team.cards.length} />
        </span>
      </div>
      <p className="text-xs font-bold text-muted-foreground">{describeScore(hits, rounds, tx)}</p>
      {!!rounds && <Progress value={hits} max={rounds} label={tx("Találati arány")} />}
      {cards.length > 0 && <Timeline size="mini" enlarge fan cards={cards} color={team.color} />}
    </section>
  );
}
