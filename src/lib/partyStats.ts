import { lastAttempts, type Buzzer } from "./buzzer";
import type { GameState } from "./store/gameSlice";

/** One closed round of a shared-screen party. */
export interface RoundRecord {
  team: string;
  /** Whose turn it was inside the team; absent if the team has no members entered. */
  member?: string;
  year: number;
  /** The team that got the card; absent if nobody did. */
  winner?: string;
  /** Who stopped the music to name the song, once each: their last attempt. */
  stops?: { team: string; member?: string; right: boolean }[];
}

/** A stop button belongs to a team, or to one of its members if it has any. */
export function stopPlayer(team: string, member?: string): string {
  return member ? `${team}::${member}` : team;
}

export function stopRecords(buzzer: Buzzer): NonNullable<RoundRecord["stops"]> {
  return lastAttempts(buzzer).map(({ player, right }) => {
    const split = player.indexOf("::");
    return split < 0 ? { team: player, right } : { team: player.slice(0, split), member: player.slice(split + 2), right };
  });
}

/** The members take their team's turns one after the other. */
export function activeMember(team: { members?: string[] } | undefined, roundsPlayed: number): string | undefined {
  const members = team?.members;
  return members?.length ? members[roundsPlayed % members.length] : undefined;
}

export interface Tally {
  hits: number;
  rounds: number;
  /** Most own rounds guessed right in a row. */
  streak: number;
  /** Songs they stopped to name, and how many of those they got. Absent if they never stopped. */
  stops?: number;
  stopHits?: number;
}

function addStops(into: Pick<Tally, "stops" | "stopHits">, stops = 0, hits = 0) {
  if (!stops) return;
  into.stops = (into.stops ?? 0) + stops;
  into.stopHits = (into.stopHits ?? 0) + hits;
}

export interface TeamTally extends Tally {
  name: string;
  color: string;
  icon?: string;
  games: number;
  wins: number;
  /** Cards collected, without the starting one. */
  cards: number;
  /** Cards taken from another team's turn. */
  steals: number;
  members: (Tally & { name: string })[];
}

export interface DecadeTally { decade: number; hits: number; rounds: number }

export interface StatSummary {
  games: number;
  rounds: number;
  hits: number;
  steals: number;
  /** Rounds in which nobody got the card. */
  missed: number;
  teams: TeamTally[];
  decades: DecadeTally[];
}

/** What is kept of a finished party: names and numbers, no songs. */
export interface GameRecord {
  id: string;
  day: string;
  summary: StatSummary;
}

type StatGame = Pick<GameState, "teams" | "winnerIds" | "roundLog" | "roundsByTeam" | "hitsByTeam">;

export function gameSummary(game: StatGame): StatSummary {
  const log = game.roundLog ?? [];
  const summary: StatSummary = { games: 1, rounds: 0, hits: 0, steals: 0, missed: 0, teams: [], decades: [] };
  const decades = new Map<number, DecadeTally>();
  for (const team of game.teams) {
    const own = log.filter(round => round.team === team.id);
    const members = new Map<string, Tally & { name: string; run: number }>();
    let run = 0, streak = 0;
    for (const round of own) {
      const hit = round.winner === team.id;
      run = hit ? run + 1 : 0;
      streak = Math.max(streak, run);
      if (!round.member) continue;
      const member = members.get(round.member) ?? { name: round.member, hits: 0, rounds: 0, streak: 0, run: 0 };
      member.rounds++;
      member.hits += hit ? 1 : 0;
      member.run = hit ? member.run + 1 : 0;
      member.streak = Math.max(member.streak, member.run);
      members.set(round.member, member);
    }
    const stopped = { stops: 0, stopHits: 0 };
    for (const stop of log.flatMap(round => round.stops ?? []).filter(stop => stop.team === team.id)) {
      const hits = stop.right ? 1 : 0;
      addStops(stopped, 1, hits);
      if (!stop.member) continue;
      // Someone can stop a song before their own first turn.
      const member = members.get(stop.member) ?? { name: stop.member, hits: 0, rounds: 0, streak: 0, run: 0 };
      addStops(member, 1, hits);
      members.set(stop.member, member);
    }
    summary.teams.push({
      ...(stopped.stops ? stopped : {}),
      name: team.name, color: team.color, ...(team.icon ? { icon: team.icon } : {}), games: 1,
      wins: game.winnerIds.includes(team.id) ? 1 : 0,
      cards: Math.max(0, team.cards.length - 1),
      steals: log.filter(round => round.winner === team.id && round.team !== team.id).length,
      // Saves from before the round log still know their totals.
      hits: game.hitsByTeam?.[team.id] ?? 0, rounds: game.roundsByTeam?.[team.id] ?? 0, streak,
      members: [...members.values()].map(({ run: _run, ...member }) => { void _run; return member; }),
    });
  }
  for (const round of log) {
    if (!round.winner) summary.missed++;
    else if (round.winner !== round.team) summary.steals++;
    const decade = Math.floor(round.year / 10) * 10;
    const total = decades.get(decade) ?? { decade, hits: 0, rounds: 0 };
    total.rounds++;
    if (round.winner === round.team) total.hits++;
    decades.set(decade, total);
  }
  for (const team of summary.teams) {
    summary.rounds += team.rounds;
    summary.hits += team.hits;
  }
  summary.decades = [...decades.values()].sort((a, b) => a.decade - b.decade);
  return summary;
}

const same = (a: string, b: string) => a.trim().toLocaleLowerCase("hu") === b.trim().toLocaleLowerCase("hu");

/** Several parties as one: teams and members are matched by name. */
export function mergeSummaries(summaries: StatSummary[]): StatSummary {
  const out: StatSummary = { games: 0, rounds: 0, hits: 0, steals: 0, missed: 0, teams: [], decades: [] };
  for (const summary of summaries) {
    out.games += summary.games;
    out.rounds += summary.rounds;
    out.hits += summary.hits;
    out.steals += summary.steals;
    out.missed += summary.missed;
    for (const team of summary.teams) {
      let into = out.teams.find(other => same(other.name, team.name));
      if (!into) out.teams.push(into = { ...team, games: 0, wins: 0, cards: 0, steals: 0, hits: 0, rounds: 0, streak: 0, stops: undefined, stopHits: undefined, members: [] });
      addStops(into, team.stops, team.stopHits);
      into.color = team.color;
      if (team.icon) into.icon = team.icon;
      into.games += team.games;
      into.wins += team.wins;
      into.cards += team.cards;
      into.steals += team.steals;
      into.hits += team.hits;
      into.rounds += team.rounds;
      into.streak = Math.max(into.streak, team.streak);
      for (const member of team.members) {
        let person = into.members.find(other => same(other.name, member.name));
        if (!person) into.members.push(person = { name: member.name, hits: 0, rounds: 0, streak: 0 });
        person.hits += member.hits;
        person.rounds += member.rounds;
        person.streak = Math.max(person.streak, member.streak);
        addStops(person, member.stops, member.stopHits);
      }
    }
    for (const decade of summary.decades) {
      const into = out.decades.find(other => other.decade === decade.decade);
      if (into) { into.hits += decade.hits; into.rounds += decade.rounds; }
      else out.decades.push({ ...decade });
    }
  }
  out.decades.sort((a, b) => a.decade - b.decade);
  return out;
}

/** A party night goes past midnight: the day turns at six in the morning. */
export function partyDay(now = new Date()): string {
  const day = new Date(now.getTime() - 6 * 3600_000);
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
}

const storageKey = "music-game:day-games";

export function todaysGames(): GameRecord[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
    return Array.isArray(stored) ? (stored as GameRecord[]).filter(game => game.day === partyDay()) : [];
  } catch {
    return [];
  }
}

/** Keeps a finished party for this device's summary of the day. Saving it again replaces it. */
export function rememberGame(game: StatGame & Pick<GameState, "resultId" | "status" | "completedRounds">) {
  if (game.status !== "finished" || !game.resultId || !game.completedRounds) return;
  const others = todaysGames().filter(other => other.id !== game.resultId);
  try {
    localStorage.setItem(storageKey, JSON.stringify([...others, { id: game.resultId, day: partyDay(), summary: gameSummary(game) }]));
  } catch { /* no room or no storage: the game's own statistics still show */ }
}
