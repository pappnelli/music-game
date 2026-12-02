import { and, desc, eq, inArray, isNotNull, ne, or } from "drizzle-orm";
import type { Transaction } from "@/db";
import { decks, duelRuns, duels, gameResults, versions } from "@/db/schema";
import type { DuelSnapshot } from "@/lib/duelTypes";
import type { HistoryEntry, PlayerHistory, ResultRound, ResultTeam } from "@/lib/historyTypes";
import { playerStats } from "@/lib/playerStats";
import { duelsEnabled } from "./friends";
import { listDuels, replay } from "./musicDuel";
import { msg } from "@/lib/i18n/core";

/** How many entries the profile lists; the statistics always cover everything. */
const LISTED = 100;

/**
 * The name stored with a result is resolved here. Another player's deck name is not copied, so the
 * history keeps nothing the player could lose access to later.
 */
async function historyDeckName(tx: Transaction, player: string, deck: string) {
  if (deck === "warmup") return msg("Klasszikus mintalista");
  if (deck === "catalog") return msg("Teljes katalógus");
  if (/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(deck)) {
    const [own] = await tx.select({ content: versions.content }).from(decks)
      .innerJoin(versions, and(eq(versions.deck, decks.id), eq(versions.version, decks.version)))
      .where(and(eq(decks.id, deck), eq(decks.owner, player)));
    if (own) return own.content.name;
  }
  return msg("Megosztott lista");
}

/** Sending the same game again keeps the first copy. */
export async function saveResult(tx: Transaction, player: string, result: {
  id: string; kind: "solo" | "party" | "room"; deck: string; rounds?: ResultRound[]; teams?: ResultTeam[];
}) {
  const { deck, ...values } = result;
  await tx.insert(gameResults).values({ ...values, player, deckName: await historyDeckName(tx, player, deck) })
    .onConflictDoNothing();
}

/** A duel's own guesses as years and hits, the only parts that count towards the statistics. */
function duelRounds(snapshot: DuelSnapshot, positions: number[]): ResultRound[] {
  return replay(snapshot, positions).tips.map((tip, i) => ({ year: snapshot.songs[i].year, correct: tip.correct }));
}

/**
 * Deleting an account removes its duels. Before that, each opponent keeps their own submitted result:
 * years, hits and the date, with nothing that names the deleted player or their deck.
 */
export async function keepOpponentResults(tx: Transaction, leaving: string) {
  const runs = await tx.select({ player: duelRuns.player, id: duels.id, snapshot: duels.snapshot,
    positions: duelRuns.positions, result: duelRuns.result }).from(duelRuns)
    .innerJoin(duels, eq(duels.id, duelRuns.duel))
    .where(and(or(eq(duels.sender, leaving), eq(duels.recipient, leaving)),
      ne(duelRuns.player, leaving), isNotNull(duelRuns.result)));
  if (!runs.length) return;
  await tx.insert(gameResults).values(runs.map(({ player, id, snapshot, positions, result }) => ({
    player, id, kind: "duel" as const, deckName: "", rounds: duelRounds(snapshot, positions),
    finishedAt: new Date(result!.finishedAt),
  }))).onConflictDoNothing();
}

async function duelHistory(tx: Transaction, player: string): Promise<HistoryEntry[]> {
  const mine = await tx.select({ id: duels.id, snapshot: duels.snapshot, positions: duelRuns.positions, result: duelRuns.result })
    .from(duelRuns).innerJoin(duels, eq(duels.id, duelRuns.duel))
    .where(and(eq(duelRuns.player, player), isNotNull(duelRuns.result)));
  if (!mine.length) return [];
  // Names and the opponent's score only while the app itself still shows the challenge.
  const visible = new Map(duelsEnabled() ? (await listDuels(tx, player)).map(d => [d.id, d.challenge]) : []);
  const theirs = await tx.select({ duel: duelRuns.duel, result: duelRuns.result }).from(duelRuns)
    .where(and(inArray(duelRuns.duel, mine.map(run => run.id)), ne(duelRuns.player, player), isNotNull(duelRuns.result)));
  const opponentScores = new Map(theirs.map(row => [row.duel, row.result!.score]));
  return mine.map(({ id, snapshot, positions, result }) => {
    const challenge = visible.get(id);
    return {
      id, kind: "duel", finishedAt: result!.finishedAt, deckName: challenge?.name,
      score: { hits: result!.score, rounds: result!.length },
      rounds: duelRounds(snapshot, positions),
      duel: challenge && { opponent: challenge.opponent, opponentScore: opponentScores.get(id) },
    };
  });
}

/** Every finished game of the player, newest first. */
export async function allResults(tx: Transaction, player: string): Promise<HistoryEntry[]> {
  const saved = await tx.select().from(gameResults).where(eq(gameResults.player, player)).orderBy(desc(gameResults.finishedAt));
  const own: HistoryEntry[] = saved.map(({ id, kind, deckName, rounds, teams, finishedAt }) => ({
    id, kind, deckName: kind === "duel" ? undefined : deckName, finishedAt: finishedAt.toISOString(),
    ...(kind === "solo" || kind === "duel"
      ? { rounds, score: { hits: rounds.filter(r => r.correct).length, rounds: rounds.length } }
      : { teams }),
  }));
  return [...own, ...await duelHistory(tx, player)]
    .sort((a, b) => b.finishedAt.localeCompare(a.finishedAt) || a.id.localeCompare(b.id));
}

/** Years of a duel the player can no longer open are counted, but not sent to the browser. */
export function withoutHiddenRounds(entry: HistoryEntry): HistoryEntry {
  return entry.kind === "duel" && entry.deckName === undefined ? { ...entry, rounds: undefined } : entry;
}

export async function playerHistory(tx: Transaction, player: string): Promise<PlayerHistory> {
  const entries = await allResults(tx, player);
  return { stats: playerStats(entries), entries: entries.slice(0, LISTED).map(withoutHiddenRounds) };
}
