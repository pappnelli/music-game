"use client";

import { TeamDisc } from "@/components/Disc";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Progress, StatTile } from "@/components/ui/stat-tile";
import { describeScore } from "@/lib/gameResults";
import { gameSummary, mergeSummaries, rememberGame, todaysGames, type GameRecord, type StatSummary, type Tally } from "@/lib/partyStats";
import { decadeLabel } from "@/lib/playerStats";
import { useAppSelector } from "@/lib/store/hooks";
import { TEAM_NAME_CLASS, teamNameGlowStyle } from "@/lib/teamColors";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { BarChart3, CalendarDays, CircleSlash, DiscAlbum, Gamepad2, Repeat, Swords, Target } from "lucide-react";
import { useEffect, useState } from "react";

/** Best hit rate among those who had a turn; more rounds win a tie. */
function best<T extends Tally>(all: T[]): T | undefined {
  return all.filter(one => one.rounds > 0 && one.hits > 0)
    .sort((a, b) => b.hits / b.rounds - a.hits / a.rounds || b.rounds - a.rounds)[0];
}

function Summary({ summary, day }: { summary: StatSummary; day: boolean }) {
  const tx = useT();
  const teams = [...summary.teams].sort((a, b) => b.wins - a.wins || b.cards - a.cards);
  const members = summary.teams.flatMap(team => team.members);
  const sharpest = best(members) ?? best(summary.teams);
  const streak = [...(members.length ? members : summary.teams)].sort((a, b) => b.streak - a.streak)[0];
  const decades = summary.decades.filter(decade => decade.rounds > 0);
  const strongest = [...decades].sort((a, b) => b.hits / b.rounds - a.hits / a.rounds || b.rounds - a.rounds)[0];
  const highlights = [
    sharpest && tx("Legpontosabb: {0} ({1}%)", { "0": sharpest.name, "1": Math.round(sharpest.hits / sharpest.rounds * 100) }),
    streak && streak.streak > 1 && tx("Leghosszabb sorozat: {0}, {1} találat egymás után", { "0": streak.name, "1": streak.streak }),
    strongest && strongest.hits > 0 && tx("Legerősebb korszak: {0}", { "0": decadeLabel(strongest.decade, tx) }),
  ].filter(Boolean) as string[];

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {day && <StatTile label={tx("Játékok")} value={summary.games} icon={<Gamepad2 />} />}
        <StatTile label={tx("Lejátszott körök")} value={summary.rounds} icon={<Repeat />} />
        <StatTile label={tx("Saját találatok")} value={summary.hits} icon={<Target />} />
        <StatTile label={tx("Lopások")} value={summary.steals} icon={<Swords />} />
        <StatTile label={tx("Senki sem találta el")} value={summary.missed} icon={<CircleSlash />} />
      </div>

      {highlights.length > 0 && (
        <ul className="flex flex-col gap-1 rounded-md border-2 border-secondary/50 bg-secondary/10 p-3 text-sm font-bold">
          {highlights.map(text => <li key={text} className="wrap-anywhere">{text}</li>)}
        </ul>
      )}

      <section className="flex flex-col gap-2">
        <h3 className="t-section text-muted-foreground">{tx("Csapatok")}</h3>
        {teams.map(team => (
          <div key={team.name} className="flex flex-col gap-1.5 rounded-md border-2 border-border bg-muted/30 p-3">
            <div className="flex items-center gap-2">
              <TeamDisc team={team} size={28} />
              <h4 className={cn("min-w-0 flex-1 truncate text-base", TEAM_NAME_CLASS)} style={teamNameGlowStyle(team.color)}>{team.name}</h4>
              <span className="flex items-center gap-1 text-sm font-bold text-primary" title={tx("Megszerzett kártyák")}>
                <DiscAlbum className="size-4" aria-hidden />{team.cards}
              </span>
            </div>
            <p className="text-xs font-bold text-muted-foreground">
              {[describeScore(team.hits, team.rounds, tx),
                team.steals > 0 && tx("{0} lopás", { "0": team.steals }),
                team.streak > 1 && tx("{0} találat egymás után", { "0": team.streak }),
                !!team.stops && tx("{0} stop", { "0": team.stops ?? 0 }),
                day && tx("{0} játék, {1} győzelem", { "0": team.games, "1": team.wins }),
              ].filter(Boolean).join(" · ")}
            </p>
            {team.rounds > 0 && <Progress value={team.hits} max={team.rounds} label={tx("Találati arány")} />}
            {team.members.map(member => (
              <div key={member.name} className="flex items-baseline justify-between gap-3 border-t border-border/60 pt-1.5 text-xs">
                <span className="min-w-0 font-black wrap-anywhere">{member.name}</span>
                <span className="shrink-0 font-bold text-muted-foreground">
                  {[describeScore(member.hits, member.rounds, tx),
                    !!member.stops && tx("{0} stop", { "0": member.stops ?? 0 }),
                  ].filter(Boolean).join(" · ")}
                </span>
              </div>
            ))}
          </div>
        ))}
      </section>

      {decades.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="t-section text-muted-foreground">{tx("Találatok évtizedenként")}</h3>
          {decades.map(({ decade, hits, rounds }) => (
            <div key={decade} className="flex flex-col gap-1">
              <p className="flex justify-between gap-2 text-xs font-bold">
                <span>{decadeLabel(decade, tx)}</span>
                <span className="text-muted-foreground">{describeScore(hits, rounds, tx)}</span>
              </p>
              <Progress value={hits} max={rounds} label={decadeLabel(decade, tx)} />
            </div>
          ))}
        </section>
      )}
    </div>
  );
}

function StatsViews({ dayOnly, view, onViewChange, games }: {
  dayOnly: boolean; view: "game" | "day"; onViewChange: (view: "game" | "day") => void; games: GameRecord[];
}) {
  const tx = useT();
  const game = useAppSelector(state => state.game);
  return (
    <>
      {!dayOnly && (
        <SegmentedControl
          value={view}
          label={tx("Statisztika")}
          onValueChange={onViewChange}
          options={[{ value: "game", label: tx("Ez a játék") }, { value: "day", label: tx("Mai nap") }]}
        />
      )}
      {view === "game" ? <Summary summary={gameSummary(game)} day={false} />
        : games.length ? <Summary summary={mergeSummaries(games.map(one => one.summary))} day />
        : <p className="text-sm font-semibold text-muted-foreground">{tx("Ma még nem ért véget játék ezen a készüléken.")}</p>}
    </>
  );
}

/** The statistics of the finished party, open on the page, with today's totals one tap away. */
export function PartyStats({ remember = true }: {
  /** Off for a game that is not a party: it stays out of today's party totals, and has no such tab. */
  remember?: boolean;
}) {
  const tx = useT();
  const game = useAppSelector(state => state.game);
  const [view, setView] = useState<"game" | "day">("game");
  const [games, setGames] = useState<GameRecord[]>([]);

  useEffect(() => {
    if (!remember) return;
    rememberGame(game);
    setGames(todaysGames());
  }, [game, remember]);

  if (game.status !== "finished" || game.teams.length === 0) return null;

  return (
    <Card data-party-stats="" className="shrink-0 gap-4 p-4 sm:p-5">
      <h2 className="flex items-center gap-2 text-sm font-black tracking-wide text-foreground uppercase">
        <BarChart3 className="size-4 text-secondary" aria-hidden />
        {tx("Statisztika")}
      </h2>
      {remember ? <StatsViews dayOnly={false} view={view} onViewChange={setView} games={games} />
        : <Summary summary={gameSummary(game)} day={false} />}
    </Card>
  );
}

/** Opens the statistics of the party that just ended and of all parties played today on this device.
 * On the setup screen (`dayOnly`) there is only the day, and no button before the first finished game. */
export default function PartyStatsButton({ dayOnly = false }: { dayOnly?: boolean }) {
  const tx = useT();
  const game = useAppSelector(state => state.game);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<"game" | "day">(dayOnly ? "day" : "game");
  const [games, setGames] = useState<GameRecord[]>([]);

  useEffect(() => {
    if (!dayOnly) rememberGame(game);
    setGames(todaysGames());
  }, [game, dayOnly]);

  if (dayOnly ? games.length === 0 : game.status !== "finished" || game.teams.length === 0) return null;

  return (
    <>
      <Button type="button" variant="outline" className="shrink-0 self-center" onClick={() => setOpen(true)}>
        {dayOnly ? <CalendarDays /> : <BarChart3 />}
        {dayOnly ? tx("Mai összesítő") : tx("Statisztika")}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-h-[92dvh] flex-col sm:max-w-xl">
          <DialogHeader className="shrink-0">
            <DialogTitle className="flex items-center gap-2.5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-secondary bg-secondary/10 shadow-press-sm shadow-secondary-deep">
                <BarChart3 className="size-4 text-secondary" />
              </span>
              {dayOnly ? tx("Mai összesítő") : tx("Statisztika")}
            </DialogTitle>
          </DialogHeader>
          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto pb-1.5">
            <StatsViews dayOnly={dayOnly} view={view} onViewChange={setView} games={games} />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
