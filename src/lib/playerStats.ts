import type { HistoryEntry, PlayerStats } from "./historyTypes";
import { msg, type Translate } from "@/lib/i18n/core";

/** "1980-as évek", "1990-es évek": the Hungarian suffix follows the spoken number. */
export function decadeLabel(decade: number, say: Translate = msg) {
  const tens = decade % 100;
  const front = tens ? [10, 40, 50, 70, 90].includes(tens) : decade % 1000 === 0;
  return say(msg("{0}-{1} évek"), { "0": decade, "1": front ? "es" : "as" });
}

/** Own statistics: only entries that carry the player's own guesses count towards the score. */
export function playerStats(entries: HistoryEntry[]): PlayerStats {
  const stats: PlayerStats = { games: 0, hosted: 0, hits: 0, rounds: 0, decade: null };
  const decades = new Map<number, NonNullable<PlayerStats["decade"]>>();
  for (const entry of entries) {
    if (entry.kind === "party" || entry.kind === "room") { stats.hosted++; continue; }
    stats.games++;
    stats.hits += entry.score?.hits ?? 0;
    stats.rounds += entry.score?.rounds ?? 0;
    for (const { year, correct } of entry.rounds ?? []) {
      const decade = Math.floor(year / 10) * 10;
      const total = decades.get(decade) ?? { decade, hits: 0, rounds: 0 };
      total.rounds++;
      if (correct) total.hits++;
      decades.set(decade, total);
    }
  }
  // Most hits first; on a tie the better ratio, then the later decade.
  stats.decade = [...decades.values()].filter(d => d.hits > 0)
    .sort((a, b) => b.hits - a.hits || b.hits / b.rounds - a.hits / a.rounds || b.decade - a.decade)[0] ?? null;
  return stats;
}
