"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { History } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { describeScore } from "@/lib/gameResults";
import type { HistoryEntry, HistoryKind, PlayerHistory, PlayerStats } from "@/lib/historyTypes";
import { messageOf, playerApi } from "@/lib/playerClient";
import { decadeLabel } from "@/lib/playerStats";
import { useLocale, useT } from "@/lib/i18n/client";
import { intlLocale, msg } from "@/lib/i18n/core";

const kinds: Record<HistoryKind, string> = { solo: msg("Szóló"), duel: msg("Zenepárbaj"), party: msg("Parti"), room: msg("Buliszoba") };
const PAGE = 10;
const dateFormat = { dateStyle: "medium", timeStyle: "short" } as const;

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[1.1rem] border-2 border-border bg-muted/40 p-3">
      <dt className="text-xs font-bold text-muted-foreground">{label}</dt>
      <dd className="text-lg font-black wrap-anywhere">{value}</dd>
    </div>
  );
}

function Stats({ stats: { games, hits, rounds, decade, hosted } }: { stats: PlayerStats }) {
  const tx = useT();
  return (
    <>
      <dl className="grid gap-2 sm:grid-cols-3">
        <Stat label={tx("Saját játékok")} value={String(games)} />
        <Stat label={tx("Saját találatok")} value={rounds ? describeScore(hits, rounds, tx) : tx("Még nincs tipped")} />
        <Stat label={tx("Legerősebb évtized")}
          value={decade ? `${decadeLabel(decade.decade, tx)} · ${tx("{0} találat / {1} kör", { "0": decade.hits, "1": decade.rounds })}` : tx("Még nem látszik")} />
      </dl>
      <p className="text-sm font-semibold text-muted-foreground">
        {tx("A statisztika a befejezett Szóló köreidet és beadott párbajaidat számolja. Az arány 10 körtől jelenik meg.")}
        {hosted > 0 && <> {tx("A csapatjátékok eredménye külön szerepel a listában, a saját találataidba nem számít bele.")}</>}
      </p>
    </>
  );
}

function Entry({ entry }: { entry: HistoryEntry }) {
  const tx = useT();
  const locale = useLocale();
  const { kind, deckName, finishedAt, score, rounds, teams, duel, id } = entry;
  return (
    <li className="grid gap-2 rounded-[1.1rem] border-2 border-border bg-muted/40 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary">{tx(kinds[kind])}</Badge>
        <span className="min-w-0 font-black wrap-anywhere">{deckName === undefined ? tx("Már nem elérhető lista") : tx(deckName)}</span>
        <time dateTime={finishedAt} className="ml-auto text-xs font-bold text-muted-foreground">{new Intl.DateTimeFormat(intlLocale[locale], dateFormat).format(new Date(finishedAt))}</time>
      </div>
      {score && <p className="text-sm font-bold">{tx("Saját eredmény · {0}", { "0": describeScore(score.hits, score.rounds, tx) })}</p>}
      {duel && <p className="text-sm font-semibold wrap-anywhere">{tx("Ellenfél · {0}: {1}", { "0": duel.opponent, "1": duel.opponentScore === undefined ? tx("még nem adta be") : tx("{0} találat", { "0": duel.opponentScore }) })}</p>}
      {teams && <>
        <p className="text-sm font-bold">{tx("Csapateredmény – nem számít bele a saját statisztikádba.")}</p>
        <ul className="grid gap-1 text-sm font-semibold">
          {teams.map((team, index) => (
            <li key={index} className="wrap-anywhere">{tx("{0} · {1} kártya", { "0": team.name, "1": team.cards })}{team.rounds !== undefined && ` · ${describeScore(team.hits ?? 0, team.rounds, tx)}`}
              {team.winner && tx(" · győztes")}
            </li>
          ))}
        </ul>
      </>}
      {rounds && <details className="text-sm">
        <summary className="min-h-10 cursor-pointer content-center font-bold">{tx("Körök ({0})", { "0": rounds.length })}</summary>
        <ol className="grid list-inside list-decimal gap-1 font-semibold">
          {rounds.map((round, index) => <li key={index}>{round.year} · {round.correct ? tx("Helyes") : tx("Téves")}</li>)}
        </ol>
      </details>}
      {kind === "duel" && deckName !== undefined &&
        <Link className="w-fit text-sm font-bold text-primary underline underline-offset-4" href={"/zeneparbaj?id=" + id}>{tx("Párbaj megnyitása")}</Link>}
    </li>
  );
}

/** Own statistics and the list of finished games on the profile page. */
export default function PlayerHistoryCard() {
  const tx = useT();
  const [history, setHistory] = useState<PlayerHistory | null>(null);
  const [error, setError] = useState("");
  const [shown, setShown] = useState(PAGE);
  const load = useCallback(() => playerApi<PlayerHistory>("player/history")
    .then(next => { setHistory(next); setError(""); })
    .catch(e => setError(messageOf(e))), []);
  useEffect(() => { void load(); }, [load]);

  return (
    <Card className="gap-4 p-5">
      <h2 className="text-xl font-black">{tx("Statisztika és előzmények")}</h2>
      {error ? <div role="alert" className="flex flex-wrap items-center gap-3">
        <p>{error}</p><Button variant="outline" onClick={() => void load()}>{tx("Előzmények újratöltése")}</Button>
      </div> : !history ? <div role="status" className="grid gap-3">
        <span className="sr-only">{tx("Előzmények betöltése…")}</span>
        <Skeleton className="h-16" /><Skeleton className="h-20" /><Skeleton className="h-20" />
      </div> : !history.entries.length ? (
        <EmptyState icon={History} title={tx("Még nincs befejezett játékod")}
          description={tx("A belépve befejezett Szóló, párbaj, parti és Buliszoba eredménye itt jelenik meg.")} />
      ) : <>
        <Stats stats={history.stats} />
        <ul className="grid gap-3" aria-label={tx("Játékelőzmények")}>
          {history.entries.slice(0, shown).map(entry => <Entry key={entry.kind + entry.id} entry={entry} />)}
        </ul>
        {history.entries.length > shown &&
          <Button variant="outline" onClick={() => setShown(shown + PAGE)}>{tx("Korábbi játékok")}</Button>}
      </>}
    </Card>
  );
}
