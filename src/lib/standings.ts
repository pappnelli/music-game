import type { GameState, Team } from "./store/gameSlice";

type Standings = Pick<GameState, "teams" | "tieBreak" | "hitsByTeam" | "battle" | "reached">;

/** What a team is compared by, most important first; higher is better. With a podium played out,
 * the order of getting there comes before everything else. */
function strength(team: Team, game: Standings): number[] {
  const at = game.reached?.[team.id];
  return [...(game.reached ? [at === undefined ? 0 : 1, -(at ?? 0)] : []), ...merit(team, game)];
}

function merit(team: Team, game: Standings) {
  if (game.tieBreak === "values") return [team.cards.length, team.tokens, game.hitsByTeam?.[team.id] ?? 0];
  // In a battle the smaller miss wins.
  if (game.tieBreak === "battle") return [team.cards.length, ...(game.battle?.misses[team.id] ?? []).map(miss => -miss)];
  return [team.cards.length];
}

function compare(a: number[], b: number[]) {
  for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
}

/** Each team's place; teams that nothing separates share one. */
export function placesOf(game: Standings): Record<string, number> {
  const all = game.teams.map(team => strength(team, game));
  return Object.fromEntries(game.teams.map((team, index) =>
    [team.id, 1 + all.filter(other => compare(other, all[index]) > 0).length]));
}

export const ranked = (teams: readonly Team[], places: Record<string, number>) =>
  [...teams].sort((a, b) => places[a.id] - places[b.id]);

/** The tied teams that still have to play off a podium place, the lowest place first. */
export function battleTeams(game: Standings & Pick<GameState, "status" | "winnerIds">): Team[] {
  if (game.tieBreak !== "battle" || game.status !== "finished" || !game.winnerIds.length || game.battle?.skipped) return [];
  const places = placesOf(game);
  for (const place of [3, 2, 1]) {
    const tied = game.teams.filter(team => places[team.id] === place);
    if (tied.length > 1) return tied;
  }
  return [];
}
