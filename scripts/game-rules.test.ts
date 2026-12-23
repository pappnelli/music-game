import assert from "node:assert/strict";
import test from "node:test";
import gameReducer, {
  clearGuesses, correctRound, drawNewCard, loadSavedGame, moveCard, moveToken, nextRound, placeCard, placeToken, removeToken, setShowSolution, startGame,
  undo, UNDO_LIMIT, updateActiveGameSettings, updateSongDetails, drawBattleSong, skipBattle, submitBattle, selectSongs,
  type GameState, type Song, type Team,
} from "../src/lib/store/gameSlice";
import { advanceSolo, correctSolo, guessSolo, skipSoloSong, startSolo } from "../src/lib/soloGame";
import { battleTeams, placesOf } from "../src/lib/standings";
import { applyCommand, viewRoom } from "../src/lib/server/partyRoom";
import type { RoomCommand, RoomState } from "../src/lib/roomTypes";
import { isCorrectPosition } from "../src/lib/timelinePosition";
import { demoSongs } from "../src/lib/warmupDeck";
import { parseSettings, defaultSettings, isTvBrowser } from "../src/lib/settings";
import { shortcutFor } from "../src/lib/shortcuts";
import { decadeLabel, playerStats } from "../src/lib/playerStats";
import { newResult, type HistoryEntry } from "../src/lib/historyTypes";
import { describeScore, teamResults } from "../src/lib/gameResults";
import { builtInDeck } from "../src/lib/warmupDeck";

const song = (id: string, year: number): Song => ({ id, year, title: id, artist: "Test", genres: ["Pop"] });
const team = (id: string): Team => ({ id, name: id, color: "red", cards: [], tokens: 2, timeline: [] });
const apply = (game: GameState, ...actions: Parameters<typeof gameReducer>[1][]) => actions.reduce(gameReducer, game);
const start = (rule: GameState["finalRoundRule"], songs: Song[]) =>
  gameReducer(undefined, startGame({ songs, teams: [team("A"), team("B")], musicMode: "qr", finalRoundRule: rule, startingTokens: 2, winCondition: 2 }));
const anchors = [song("a", 1980), song("b", 1990)];

test("a same-year song can go on either side; invalid slot indices score nothing", () => {
  assert.equal(isCorrectPosition(0, [anchors[0]], anchors[0]), true);
  assert.equal(isCorrectPosition(1, [anchors[0]], anchors[0]), true);
  assert.equal(isCorrectPosition(2, [anchors[0]], anchors[0]), false);
});

test("a mode-less party save resumes a placed card and steal token", () => {
  const original = apply(start("instant", [...anchors, song("c", 1970), song("d", 2000)]), placeCard({ position: 1 }), placeToken({ teamId: "B", position: 0 }));
  const oldSave = JSON.parse(JSON.stringify(original)) as GameState;
  const restored = gameReducer(undefined, loadSavedGame(oldSave));
  assert.deepEqual(restored, original);

  // The warm-up is independent of the party save.
  const demoRound = guessSolo(startSolo(demoSongs, [1800, 1900]), 1);
  assert.equal(demoRound.guesses[0].correct, true);
  assert.deepEqual(restored, oldSave);

  const reveal = apply(restored, setShowSolution(true));
  assert.equal(reveal.roundWinnerId, "B");
  const scored = apply(reveal, nextRound({ tokenWinnerId: "A" }));
  assert.deepEqual(scored.winnerIds, ["B"]);
  assert.equal(scored.teams[0].tokens, 3);
  assert.equal(scored.teams[1].tokens, 1);
});

test("removing a steal and replacing an unplayable song both return its token", () => {
  const original = start("complete", [...anchors, song("c", 1970), song("d", 2000)]);
  const token = placeToken({ teamId: "B", position: 0 });
  const removed = apply(original, token, removeToken({ teamId: "B" }));
  assert.equal(removed.teams[1].tokens, 2);
  const swapped = apply(original, token, drawNewCard());
  assert.equal(swapped.teams[1].tokens, 2);
  assert.equal(swapped.currentSong?.id, "d");
  assert.deepEqual(swapped.tokens, []);
});

test("the complete-round rule gives the second team its turn and preserves a tie", () => {
  const first = apply(start("complete", [...anchors, song("c", 1970), song("d", 2000)]), placeCard({ position: 0 }), setShowSolution(true), nextRound());
  assert.equal(first.status, "playing");
  assert.equal(first.currentTeamId, "B");
  const second = apply(first, placeCard({ position: 1 }), setShowSolution(true), nextRound());
  assert.equal(second.status, "finished");
  assert.deepEqual(second.winnerIds, ["A", "B"]);
});

test("a tie is settled by tokens, then own hits, or by a play-off", () => {
  const tie = (tieBreak: "values" | "battle") => apply(
    gameReducer(undefined, startGame({ songs: [...anchors, song("c", 1970), song("d", 2000), song("e", 1995)], teams: [team("A"), team("B")],
      musicMode: "qr", finalRoundRule: "complete", startingTokens: 2, winCondition: 2, tieBreak })),
    placeCard({ position: 0 }), setShowSolution(true), nextRound({ tokenWinnerId: "B" }),
    placeCard({ position: 1 }), setShowSolution(true), nextRound());

  const values = tie("values");
  assert.deepEqual(values.winnerIds, ["B"]);
  assert.deepEqual(placesOf(values), { A: 2, B: 1 });

  const pending = tie("battle");
  assert.equal(battleTeams(pending).length, 2);
  const drawn = apply(pending, drawBattleSong());
  const year = drawn.currentSong!.year;
  const even = apply(drawn, submitBattle({ guesses: { A: year - 1, B: year + 1 } }));
  assert.equal(battleTeams(even).length, 2);
  const settled = apply(drawn, submitBattle({ guesses: { A: year, B: year + 3 } }));
  assert.deepEqual(settled.winnerIds, ["A"]);
  assert.deepEqual(battleTeams(settled), []);
  assert.deepEqual(battleTeams(apply(drawn, skipBattle())), []);
});

test("a room play-off keeps the guesses and the song hidden until the reveal", () => {
  const game = apply(
    gameReducer(undefined, startGame({ songs: [...anchors, song("c", 1970), song("d", 2000), song("e", 1995)], teams: [team("A"), team("B")],
      musicMode: "qr", finalRoundRule: "complete", startingTokens: 2, winCondition: 2, tieBreak: "battle" })),
    placeCard({ position: 0 }), setShowSolution(true), nextRound(),
    placeCard({ position: 1 }), setShowSolution(true), nextRound());
  type Seat = Parameters<typeof applyCommand>[0];
  const room = { id: "room", revision: 1, state: { game, round: 3, members: [], memories: {}, rules: {}, deckName: "", version: null, capacity: 2 } };
  const seat = (teamId: string | null) => ({ room, host: !teamId, teamId }) as unknown as Seat;
  const send = (teamId: string | null, action: RoomCommand["action"], year?: number, revision = room.revision) =>
    applyCommand(seat(teamId), { action, year, revision, round: room.state.round });

  assert.throws(() => send("A", "battleStart"));
  send(null, "battleStart");
  const answer = room.state.game.currentSong!.year;
  send("A", "battleGuess", answer);
  assert.throws(() => send(null, "battleReveal"));
  // The other phone answers with the revision it saw before the first guess arrived.
  send("B", "battleGuess", answer + 5, room.revision - 1);
  const hidden = viewRoom(seat("B")).battle!;
  assert.deepEqual([hidden.solution, hidden.guesses, hidden.playback, hidden.mine], [undefined, undefined, undefined, answer + 5]);
  send(null, "battleReveal");
  assert.equal(viewRoom(seat("B")).battle!.solution?.year, answer);
  assert.throws(() => send("B", "battleGuess", answer));
  send(null, "battleNext");
  assert.equal(viewRoom(seat(null)).battle, undefined);
  assert.deepEqual(room.state.game.winnerIds, ["A"]);
});

test("running out of songs keeps the collected timelines", () => {
  const finished = apply(start("complete", [...anchors, song("c", 1970)]), placeCard({ position: 1 }), setShowSolution(true), nextRound());
  assert.equal(finished.status, "finished");
  assert.deepEqual(finished.winnerIds, []);
  assert.deepEqual(finished.teams.map(({ cards }) => cards.length), [1, 1]);
});

test("solo resumes after five rounds and can finish naturally or manually", () => {
  const songs = Array.from({ length: 12 }, (_, index) => song(String(index), 2000 + index));
  let game = startSolo(songs, [1999]);
  for (let index = 0; index < songs.length; index++) {
    game = guessSolo(game, index === 0 ? 0 : game.timeline.length);
    assert.equal(game.guesses[index].correct, index !== 0);
    if (index === 4) {
      game = JSON.parse(JSON.stringify(game)) as typeof game;
      assert.equal(game.revealed, true);
      assert.equal(game.remaining.length, 7);
      assert.equal(advanceSolo(game, true).finished, true);
    }
    game = advanceSolo(game);
  }
  assert.equal(game.finished, true);
  assert.equal(game.guesses.length, 12);
  assert.equal(game.guesses.filter(({ correct }) => correct).length, 11);
});

test("a solo audio swap carries no guess or score penalty", () => {
  const skipped = skipSoloSong(startSolo([song("a", 1999), song("b", 2000)], [1980]));
  assert.deepEqual(skipped.guesses, []);
  assert.equal(skipped.remaining[0].id, "b");
  assert.equal(skipSoloSong(skipped).finished, true);
});

const longDeck = [...anchors, song("c", 1970), song("d", 2000), song("e", 1960)];
const startUndo = () => gameReducer(start("instant", longDeck), updateActiveGameSettings({ filteredSongs: longDeck, winCondition: 5 }));
const board = (game: GameState) => ({ cardPosition: game.cardPosition, tokens: game.tokens, teamTokens: game.teams.map((t) => t.tokens) });

test("undo steps back through placements and refunds or restores steal tokens", () => {
  const original = start("instant", longDeck);
  const placed = apply(original, placeCard({ position: 1 }), moveCard({ newPosition: 0 }), placeToken({ teamId: "B", position: 1 }),
    removeToken({ teamId: "B" }), placeToken({ teamId: "B", position: 1 }), clearGuesses());
  assert.deepEqual(board(placed), board(original));
  assert.deepEqual(placed.history?.map((step) => step.label), ["kártya lehelyezése", "kártya áthelyezése",
    "lopótoken lehelyezése", "lopótoken visszavétele", "lopótoken lehelyezése", "tippek törlése"]);
  const cleared = apply(placed, undo());
  assert.deepEqual(board(cleared), { cardPosition: 0, tokens: [{ teamId: "B", position: 1 }], teamTokens: [2, 1] });
  assert.deepEqual(board(apply(cleared, undo(), undo(), undo())), { cardPosition: 0, tokens: [], teamTokens: [2, 2] });
  assert.deepEqual(board(apply(placed, undo(), undo(), undo(), undo(), undo(), undo(), undo())), board(original));
});

test("rejected actions leave nothing to undo, and the history is capped", () => {
  const original = start("instant", longDeck);
  const rejected = apply(original, placeToken({ teamId: "A", position: 0 }), removeToken({ teamId: "B" }), clearGuesses(), undo());
  assert.deepEqual(rejected, original);
  let game = original;
  for (let i = 0; i < UNDO_LIMIT * 2; i++) game = gameReducer(game, placeCard({ position: i % 2 }));
  assert.equal(game.history?.length, UNDO_LIMIT);
});

test("a revealed solution cannot be hidden again by undo", () => {
  const revealed = apply(start("instant", longDeck), placeCard({ position: 0 }), setShowSolution(true));
  assert.equal(revealed.history, undefined);
  assert.deepEqual(apply(revealed, undo()), revealed);
});

test("undoing a closed round restores it revealed, so only the scoring and bonus can change", () => {
  const revealed = apply(startUndo(), placeCard({ position: 0 }), placeToken({ teamId: "B", position: 1 }), setShowSolution(true));
  assert.equal(revealed.roundWinnerId, "A");
  const closed = apply(revealed, nextRound({ tokenWinnerId: "B" }));
  assert.equal(closed.currentTeamId, "B");

  const back = apply(closed, undo());
  assert.deepEqual({ ...back, history: undefined }, { ...revealed, history: undefined });
  assert.equal(back.showSolution, true);
  // No further step: the placements before the reveal stay locked.
  assert.deepEqual(apply(back, undo()), back);

  // A different bonus winner scores once, and the same song starts the next round again.
  const redone = apply(back, nextRound({ tokenWinnerId: "A" }));
  assert.equal(redone.currentSong?.id, closed.currentSong?.id);
  assert.deepEqual(redone.teams.map((t) => [t.cards.length, t.tokens]), [[2, 3], [1, 1]]);
  assert.equal(redone.completedRounds, 1);

  // Moves of the new round come off first, then the previous round's closing.
  const played = apply(closed, placeCard({ position: 1 }));
  assert.deepEqual({ ...apply(played, undo(), undo()), history: undefined }, { ...revealed, history: undefined });
});

test("a song swap, a correction and a finished party end the undo history", () => {
  const closed = apply(startUndo(), placeCard({ position: 0 }), setShowSolution(true), nextRound(), placeCard({ position: 1 }));
  assert.equal(closed.history?.length, 2);
  assert.equal(apply(closed, drawNewCard()).history, undefined);
  assert.equal(apply(closed, updateSongDetails(song("c", 1971))).history, undefined);
  const won = apply(start("instant", longDeck), placeCard({ position: 0 }), setShowSolution(true), nextRound());
  const finished = apply(start("instant", [...anchors, song("c", 1970)]), placeCard({ position: 0 }), setShowSolution(true), nextRound());
  assert.equal(won.status, "finished");
  assert.equal(won.history, undefined);
  assert.equal(finished.status, "finished");
  assert.deepEqual(apply(finished, undo()), finished);
});

test("a save from before undo loads without history and never inherits another game's", () => {
  const current = apply(start("instant", longDeck), placeCard({ position: 0 }));
  const oldSave = JSON.parse(JSON.stringify({ ...start("instant", longDeck), history: undefined })) as GameState;
  const loaded = gameReducer(current, loadSavedGame(oldSave));
  assert.equal(loaded.history, undefined);
  assert.deepEqual(apply(loaded, undo()), loaded);
  assert.equal(apply(loaded, placeCard({ position: 1 }), undo()).cardPosition, null);
});

test("stored settings fall back safely and shortcuts map to their buttons", () => {
  assert.deepEqual(parseSettings(null), defaultSettings);
  assert.deepEqual(parseSettings("not json"), defaultSettings);
  assert.deepEqual(parseSettings('{"volume":250,"haptics":"no","reduceMotion":true}'), { volume: 100, haptics: true, reduceMotion: true, soundEffects: true, tvMode: null });
  assert.equal(parseSettings('{"tvMode":true}').tvMode, true);
  assert.equal(isTvBrowser("Mozilla/5.0 (SMART-TV; LINUX; Tizen 6.0) AppleWebKit/537.36"), true);
  assert.equal(isTvBrowser("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140 Safari/537.36"), false);
  assert.equal(parseSettings('{"soundEffects":false}').soundEffects, false);
  assert.deepEqual([" ", "Enter", "n", "N", "u", "?", "x"].map(shortcutFor), ["play", "reveal", "next", "next", "undo", "help", null]);
});

test("history statistics count only own rounds and name the decade with the most hits", () => {
  const entry = (kind: HistoryEntry["kind"], years: [number, boolean][] = []): HistoryEntry => ({
    id: kind, kind, finishedAt: "2026-01-01T00:00:00Z",
    rounds: years.map(([year, correct]) => ({ year, correct })),
    score: { hits: years.filter(([, correct]) => correct).length, rounds: years.length },
  });
  const stats = playerStats([
    entry("solo", [[1981, true], [1985, false], [1991, true]]), entry("duel", [[1999, true], [2001, false]]),
    { ...entry("party"), score: { hits: 9, rounds: 9 } }, entry("room"),
  ]);
  assert.deepEqual(stats, { games: 2, hosted: 2, hits: 3, rounds: 5, decade: { decade: 1990, hits: 2, rounds: 2 } });
  assert.equal(playerStats([entry("solo", [[1970, false]])]).decade, null);
  assert.equal(describeScore(stats.hits, stats.rounds), "3 találat / 5 kör");
  assert.equal(describeScore(5, 10), "5 találat / 10 kör · 50%");
  assert.deepEqual([1800, 1810, 1980, 1990, 2000, 2020].map(decade => decadeLabel(decade)),
    ["1800-as évek", "1810-es évek", "1980-as évek", "1990-es évek", "2000-es évek", "2020-as évek"]);
});

test("each run has its own result id and party standings stay per team", () => {
  const first = startSolo(demoSongs, [1800]);
  assert.notEqual(first.resultId, startSolo(demoSongs, [1800]).resultId);
  assert.equal(guessSolo(first, 0).resultId, first.resultId);
  assert.equal(builtInDeck(first.deckIds), "warmup");
  assert.equal(builtInDeck(["x"]), "catalog");

  const party = start("instant", [...anchors, song("c", 1970), song("d", 2000)]);
  const done = apply(party, placeCard({ position: 0 }), setShowSolution(true), nextRound({ tokenWinnerId: null }));
  const teams = teamResults(done);
  assert.deepEqual(teams.map(t => [t.name, t.rounds, t.hits, t.winner]), [["A", 1, 1, true], ["B", 0, 0, false]]);
  assert.ok(newResult.safeParse({ kind: "party", id: done.resultId, deck: "catalog", teams }).success);
  assert.ok(!newResult.safeParse({ kind: "room", id: done.resultId, deck: "catalog", teams }).success);
});

test("with a podium the party goes on, a finished team is skipped and the order of arrival ranks", () => {
  const songs = [song("a", 1950), song("b", 1951), song("c", 1952), ...[1960, 1961, 1962, 1963, 1964].map(year => song(String(year), year))];
  let game = gameReducer(undefined, startGame({ songs, teams: [team("A"), team("B"), team("C")], musicMode: "qr",
    finalRoundRule: "instant", startingTokens: 2, winCondition: 2, podium: true }));
  const hit = () => apply(game, placeCard({ position: game.teams.find(t => t.id === game.currentTeamId)!.cards.length }), setShowSolution(true), nextRound());
  game = hit();
  assert.equal(game.status, "playing");
  assert.deepEqual(Object.keys(game.reached ?? {}), ["A"]);
  assert.equal(apply(game, placeToken({ teamId: "A", position: 0 })).tokens.length, 0);
  assert.equal(gameReducer(game, undo()).reached, undefined);
  // B misses, C gets there: two of three are done, so the third place is settled.
  game = apply(game, placeCard({ position: 0 }), setShowSolution(true), nextRound());
  game = hit();
  assert.equal(game.status, "finished");
  assert.deepEqual(game.winnerIds, ["A"]);
  assert.deepEqual(placesOf(game), { A: 1, C: 2, B: 3 });
});

test("a revealed outcome can be corrected by year or by hand, and only the final verdict scores", () => {
  const revealed = apply(startUndo(), placeCard({ position: 1 }), placeToken({ teamId: "B", position: 0 }), setShowSolution(true));
  assert.equal(revealed.roundWinnerId, "B");
  // Nothing to correct before the reveal.
  const hidden = start("instant", longDeck);
  assert.deepEqual(apply(hidden, correctRound({ winnerId: "B" })), hidden);

  // The year was wrong: the same placements are judged again, both ways.
  const later = apply(revealed, correctRound({ year: 2030 }));
  assert.equal(later.roundWinnerId, "A");
  assert.equal(later.usedSongs.find((s) => s.id === later.currentSong!.id)?.year, 2030);
  assert.equal(apply(later, correctRound({ year: 1800 })).roundWinnerId, "B");
  assert.equal(apply(revealed, correctRound({ winnerId: "nobody-by-that-id" })).roundWinnerId, "B");

  const scored = apply(later, nextRound());
  assert.deepEqual(scored.teams.map((t) => [t.cards.length, t.tokens]), [[2, 2], [1, 1]]);
  assert.equal(scored.teams[0].cards[1].year, 2030);
  assert.equal(scored.teams[0].cards[1].origin, undefined);
  assert.deepEqual(scored.hitsByTeam, { A: 1 });

  const nobody = apply(revealed, correctRound({ winnerId: null }), nextRound());
  assert.deepEqual(nobody.teams.map((t) => t.cards.length), [1, 1]);
  assert.deepEqual(nobody.hitsByTeam, {});

  // A closed round comes back revealed through undo, so it can still be corrected.
  const reopened = apply(scored, undo(), correctRound({ winnerId: "B" }), nextRound());
  assert.deepEqual(reopened.teams.map((t) => t.cards.length), [1, 2]);
  assert.equal(reopened.teams[1].cards[1].origin, "stolen");
});

test("a corrected song is updated on the timelines too", () => {
  const fixed = apply(start("instant", longDeck), updateSongDetails({ ...song("a", 1981), title: "Right" }));
  assert.deepEqual(fixed.teams[0].cards, [{ ...song("a", 1981), title: "Right", origin: "start" }]);
});

test("cards remember how they were got", () => {
  const first = start("complete", [...anchors, song("c", 1970), song("d", 2000)]);
  assert.deepEqual(first.teams.map(t => t.cards[0].origin), ["start", "start"]);
  const stolen = apply(first, placeToken({ teamId: "B", position: 0 }), placeCard({ position: 1 }), setShowSolution(true), nextRound());
  assert.equal(stolen.teams[1].cards[1].origin, "stolen");
});

test("the rank rule takes places per year or per year and genre", () => {
  const list = [1, 2, 3, 4].map(n => ({ ...song(`p${n}`, 1980), popularity: 100 - n }))
    .concat([1, 2].map(n => ({ ...song(`r${n}`, 1980), genres: ["Rock"], popularity: 10 - n })), { ...song("unmeasured", 1980), popularity: undefined as unknown as number });
  const pick = (rank: Parameters<typeof selectSongs>[1]["rank"], genres = ["Pop", "Rock"]) => selectSongs(list.map(s => s.popularity === undefined ? song(s.id, s.year) : s),
    { selectedGenres: genres, yearStart: 1900, yearEnd: 2030, songsPerYear: null, rank }).map(s => s.id);
  assert.deepEqual(pick({ by: "year", from: 2, to: 3, short: "partial" }), ["p2", "p3"]);
  // Not measured: last place of its list.
  assert.deepEqual(pick({ by: "year", from: 7, to: 7, short: "partial" }), ["unmeasured"]);
  // The fixed list keeps its places when genres narrow it: Rock alone sees places 5 and 6 of the whole year.
  assert.deepEqual(pick({ by: "all", from: 5, to: 6, short: "partial" }, ["Rock"]), ["r1", "r2"]);
  assert.deepEqual(pick({ by: "year", from: 1, to: 1, short: "partial" }, ["Rock"]), ["r1"]);
  assert.deepEqual(pick({ by: "genre", from: 1, to: 3, short: "partial" }), ["p1", "p2", "p3", "r1", "r2"]);
  assert.deepEqual(pick({ by: "genre", from: 1, to: 3, short: "skip" }), ["p1", "p2", "p3"]);
  // Without any measurement the rule is ignored.
  assert.equal(selectSongs(anchors, { selectedGenres: [], yearStart: 1900, yearEnd: 2030, songsPerYear: null,
    rank: { by: "year", from: 5, to: 6, short: "skip" } }).length, 2);
});

test("a room steal token waits for the active team's guess, unless the turn is skipped", () => {
  const game = start("complete", [...anchors, song("c", 1970), song("d", 2000), song("e", 1960)]);
  type Seat = Parameters<typeof applyCommand>[0];
  const members = [{ id: "A", name: "A", color: "red", credential: "a", music: true }, { id: "B", name: "B", color: "blue", credential: "b" }];
  const room = { id: "room", revision: 1, state: { game, round: 1, members, memories: {}, rules: {}, deckName: "", version: null, capacity: 2 } as unknown as Seat["room"]["state"] };
  const as = (teamId: string | null, host = !teamId) => ({ room, host, teamId }) as unknown as Seat;
  const send = (seat: Seat, action: RoomCommand["action"], fields: Partial<RoomCommand> = {}) =>
    applyCommand(seat, { action, revision: room.revision, round: room.state.round, ...fields });
  const current = () => room.state.game!;

  assert.throws(() => send(as("B"), "steal", { position: 0 }), /Előbb a soron lévő/);
  assert.throws(() => send(as(null), "steal", { position: 0, teamId: "B" }), /Előbb a soron lévő/, "the shared display waits too");
  assert.equal(current().teams[1].tokens, 2);
  send(as("A"), "place", { position: 1 });
  send(as("B"), "steal", { position: 0 });
  assert.equal(current().tokens.length, 1);
  assert.throws(() => send(as("A"), "place", { position: 2 }), /nem mozdítható/);
  assert.throws(() => send(as("A"), "withdraw"), /nem mozdítható/);
  assert.throws(() => send(as(null), "skip"), /nem lehet átugrani/);

  // A phone cannot move for another team; the shared display can.
  assert.throws(() => send(as("B"), "withdraw", { teamId: "A" }), /jogosultságod/);
  send(as(null), "withdraw", { teamId: "B" });
  send(as(null), "withdraw", { teamId: "A" });
  assert.equal(current().cardPosition, null);

  // Only the host or the active team may skip.
  assert.throws(() => send(as("B"), "skip"), /jogosultságod/);
  assert.throws(() => send(as(null), "reveal"), /nem helyezett/);
  send(as("A"), "skip");
  assert.equal(viewRoom(as("B")).skipped, true);
  send(as("B"), "steal", { position: 0 });
  send(as("A"), "place", { position: 1 });
  send(as(null), "reveal");
  assert.equal(current().showSolution, true);
  send(as(null), "next");
  assert.equal(viewRoom(as(null)).skipped, false, "the skip ends with its round");

  // The songs go to the shared display and to the phones that asked for them.
  assert.ok(viewRoom(as(null)).playback);
  assert.ok(viewRoom(as("A")).playback);
  assert.equal(viewRoom(as("B")).playback, undefined);
  send(as("B"), "music", { on: true });
  assert.ok(viewRoom(as("B")).playback);
  assert.deepEqual(viewRoom(as("A")).speakers, ["A", "B"]);
  // A creator without a shared display is host and player at once.
  assert.throws(() => send(as("B", true), "place", { position: 0, teamId: "A" }), /jogosultságod/);
});

test("party statistics: members take turns, undo takes the round back, the day merges by name", async () => {
  const { default: reducer, startGame, placeCard, setShowSolution, nextRound, undo, applyNewFilters } = await import("../src/lib/store/gameSlice");
  const { gameSummary, mergeSummaries } = await import("../src/lib/partyStats");
  const songs = Array.from({ length: 12 }, (_, i) => ({ id: `s${i}`, title: `${i}`, artist: "Same", year: 1980 + i, genres: [] }));
  const team = (id: string, members?: string[]) => ({ id, name: id, color: "red", cards: [], tokens: 0, timeline: [], members });
  let game = reducer(undefined, startGame({ songs, catalog: songs, teams: [team("a", ["Anna", "Bea"]), team("b")], startingTokens: 2,
    winCondition: 10, musicMode: "qr", finalRoundRule: "instant", songsPerArtist: 4 }));
  for (let round = 0; round < 3; round++) {
    game = reducer(game, placeCard({ position: 1 }));
    game = reducer(game, setShowSolution(true));
    game = reducer(game, nextRound());
  }
  assert.deepEqual(game.roundLog!.map(r => [r.team, r.member]), [["a", "Anna"], ["b", undefined], ["a", "Bea"]]);
  assert.equal(reducer(game, undo()).roundLog!.length, 2);
  const summary = gameSummary(game);
  assert.deepEqual(summary.teams[0].members.map(m => [m.name, m.rounds]), [["Anna", 1], ["Bea", 1]]);
  const day = mergeSummaries([summary, summary]);
  assert.equal(day.games, 2);
  assert.equal(day.teams.length, 2);
  assert.equal(day.teams[0].rounds, 4);

  // The artist limit survives a mid-game filter change, and played songs count against it.
  const used = game.usedSongs.length;
  game = reducer(game, applyNewFilters({ selectedGenres: [], yearStart: 1900, yearEnd: 2030, songsPerYear: null, winCondition: 10, finalRoundRule: "instant", musicMode: "qr" }));
  assert.equal(game.songs.length, Math.max(0, 4 - used));
});

test("a rematch finds the Spotify-only songs of the finished party", async () => {
  const { rematchPool, sameDeck } = await import("../src/lib/gameResults");
  const song = (id: string) => ({ id, title: id, artist: id, year: 2000, genres: [] });
  const pool = rematchPool({ catalog: [song("spotify:x")], songs: [song("spotify:y")], usedSongs: [song("c1"), song("gone")] }, [song("c1")]);
  assert.deepEqual(sameDeck(["c1", "spotify:x", "spotify:y"], pool).map(s => s.id), ["c1", "spotify:x", "spotify:y"]);
  assert.throws(() => sameDeck(["gone"], pool));
});

test("a rematch takes the catalog's corrections and keeps what only the party knows", async () => {
  const { freshRecordings } = await import("../src/lib/gameResults");
  const song = (id: string, year: number, spotifyId?: string) => ({ id, title: id, artist: id, year, genres: ["own"], spotifyId });
  const own = [song("a", 1980, "old"), song("spotify:x", 1990, "x")];
  const catalog = [{ ...song("a", 1981, "new"), genres: [] }];
  assert.deepEqual(freshRecordings(own, catalog), [song("a", 1981, "new"), own[1]]);
  assert.equal(freshRecordings(own, catalog, true)[0].spotifyId, "old");
});

test("buzzer: stops pressed during an answer are served in the order they were pressed", async () => {
  const b = await import("../src/lib/buzzer");
  let state = b.newBuzzer(0);
  state = b.pressStop(state, "anna", 1_000).buzzer;
  assert.equal(state.current?.player, "anna");
  state = b.pressStop(state, "cili", 3_000).buzzer;
  state = b.pressStop(state, "bea", 4_000).buzzer;
  assert.deepEqual(state.queue, ["cili", "bea"]);
  assert.equal(b.pressStop(state, "cili", 5_000).refused, "queued");
  assert.equal(b.pressStop(state, "anna", 5_000).refused, "answering");
  // Anna's ten seconds run out; Cili's start at that moment, not when somebody next looks.
  state = b.settle(state, 12_500);
  assert.deepEqual(state.current, { player: "cili", until: 21_000 });
  // Cili finishes early, so Bea gets the floor at once. Somebody else's "done" changes nothing.
  assert.equal(b.endStop(state, "bea", 13_000).current?.player, "cili");
  state = b.endStop(state, "cili", 15_000);
  assert.deepEqual(state.current, { player: "bea", until: 25_000 });
  state = b.settle(state, 60_000);
  assert.equal(state.current, null);
  assert.deepEqual(state.tried, ["anna", "cili", "bea"]);
  // Only the music between the answers was played: 1s before the first stop, 35s after the last.
  assert.equal(state.played, 36_000);
});

test("buzzer: the cooldown counts only music that actually played", async () => {
  const b = await import("../src/lib/buzzer");
  let state = b.pressStop(b.newBuzzer(0), "anna", 2_000).buzzer;
  state = b.settle(state, 12_000);
  assert.equal(b.waitFor(state, "anna"), b.COOLDOWN_MS);
  assert.equal(b.waitFor(state, "bea"), 0);
  // A minute of paused music shortens nothing.
  state = b.setPlaying(state, false, 12_000);
  state = b.settle(state, 72_000);
  assert.equal(b.waitFor(state, "anna"), b.COOLDOWN_MS);
  // Neither does somebody else's stop.
  state = b.setPlaying(state, true, 72_000);
  state = b.pressStop(state, "bea", 77_000).buzzer;
  state = b.settle(state, 87_000);
  assert.equal(b.waitFor(state, "anna"), b.COOLDOWN_MS - 5_000);
  assert.equal(b.pressStop(state, "anna", 96_999).refused, "cooldown");
  assert.equal(b.pressStop(state, "anna", 97_000).refused, undefined);
});

test("buzzer: only a player's last attempt on a song counts", async () => {
  const b = await import("../src/lib/buzzer");
  let state = b.pressStop(b.newBuzzer(0), "anna", 0).buzzer;
  state = b.endStop(state, "anna", 1_000);
  state = b.markRight(state, "anna", true);
  state = b.pressStop(state, "bea", 2_000).buzzer;
  state = b.endStop(state, "bea", 3_000);
  state = b.pressStop(state, "anna", 40_000).buzzer;
  state = b.closeBuzzer(state, 41_000);
  assert.deepEqual(b.lastAttempts(state), [{ player: "bea", right: false }, { player: "anna", right: false }]);
  state = b.markRight(state, "anna", true);
  assert.deepEqual(b.lastAttempts(state), [{ player: "bea", right: false }, { player: "anna", right: true }]);
  assert.deepEqual(b.markRight(state, "nobody", true), state);
  // Waiting in the queue at the reveal is not an attempt.
  let late = b.pressStop(b.newBuzzer(0), "anna", 0).buzzer;
  late = b.closeBuzzer(b.pressStop(late, "bea", 1_000).buzzer, 2_000);
  assert.deepEqual(late.tried, ["anna"]);
});

test("buzzer: a room serves stops in server order, without moving the revision, until the reveal", () => {
  const rules = { deck: "warmup", genre: ["Pop"], yearStart: 1900, yearEnd: 2030, songsPerYear: null,
    startingTokens: 2, winCondition: 10, musicMode: "qr", finalRoundRule: "instant" } as unknown as Parameters<typeof applyCommand>[0]["room"]["state"]["rules"];
  const members = ["A", "B", "C"].map(id => ({ id, name: id, color: id, credential: id }));
  const game = gameReducer(undefined, startGame({ songs: [...anchors, song("c", 1970), song("d", 2000), song("e", 2010)], teams: ["A", "B", "C"].map(team),
    musicMode: "qr", finalRoundRule: "instant", startingTokens: 2, winCondition: 10 }));
  const room = { id: "r", revision: 7, state: { rules, deckName: "", version: null, capacity: 5, members, round: 1, game, pendingSongs: [], memories: {} } };
  const seat = (teamId: string | null) => ({ room, host: !teamId, teamId }) as unknown as Parameters<typeof applyCommand>[0];
  const send = (teamId: string | null, action: RoomCommand["action"], now: number, fields: Partial<RoomCommand> = {}) =>
    applyCommand(seat(teamId), { action, round: 1, revision: 7, ...fields } as RoomCommand, now);
  send("B", "stop", 1_000);
  send("C", "stop", 2_000);
  send("A", "stop", 2_500);
  let view = viewRoom(seat("A"), 3_000).buzzer!;
  assert.deepEqual([view.current, view.queue], [{ teamId: "B", left: 8_000 }, ["C", "A"]]);
  assert.throws(() => send("C", "stopDone", 3_500, { teamId: "B" }));
  send("B", "stopDone", 4_000);
  view = viewRoom(seat("B"), 4_500).buzzer!;
  assert.deepEqual([view.current, view.queue, view.wait], [{ teamId: "C", left: 9_500 }, ["A"], 15_000]);
  assert.equal(room.revision, 7);
  // C and A use up their time; B may stop again only after fifteen seconds of music.
  assert.throws(() => send("B", "stop", 34_000));
  send("B", "stop", 39_100);
  send(null, "buzzer", 39_500, { on: false });
  assert.throws(() => send("C", "stop", 60_000));
  send(null, "buzzer", 60_000, { on: true });
  send("C", "stop", 61_000);
  room.state.game = gameReducer(room.state.game, placeCard({ position: 1 }));
  send(null, "reveal", 62_000);
  view = viewRoom(seat(null), 62_500).buzzer!;
  assert.deepEqual([view.current, view.queue, view.tried], [null, [], ["A", "B", "C"]]);
  assert.throws(() => send("A", "stop", 63_000));
  // Closing the round keeps who stopped, once each, for the room's statistics.
  send(null, "next", 64_000);
  assert.deepEqual(room.state.game.roundLog!.at(-1)!.stops, ["A", "B", "C"].map(id => ({ team: id, right: false })));
});

test("buzzer: the statistics of a party and of the day count one attempt per player and song", async () => {
  const { gameSummary, mergeSummaries } = await import("../src/lib/partyStats");
  const { buzz } = await import("../src/lib/store/gameSlice");
  const songs = [...anchors, song("c", 1970), song("d", 2000), song("e", 2010)];
  let game = gameReducer(undefined, startGame({ songs, teams: [{ ...team("A"), members: ["Anna", "Bea"] }, team("B")],
    musicMode: "qr", finalRoundRule: "instant", startingTokens: 2, winCondition: 10 }));
  game = apply(game,
    buzz({ do: "stop", player: "A::Bea", now: 0 }), buzz({ do: "done", player: "A::Bea", now: 1_000 }),
    buzz({ do: "stop", player: "B", now: 2_000 }), buzz({ do: "done", player: "B", now: 3_000 }),
    buzz({ do: "stop", player: "A::Bea", now: 60_000 }),
    placeCard({ position: 1 }), setShowSolution(true), buzz({ do: "close", now: 61_000 }),
    buzz({ do: "right", player: "A::Bea", on: true, now: 62_000 }), nextRound());
  assert.deepEqual(game.roundLog![0].stops, [{ team: "B", right: false }, { team: "A", member: "Bea", right: true }]);
  const summary = gameSummary(game);
  assert.deepEqual(summary.teams.map(t => [t.stops, t.stopHits]), [[1, 1], [1, 0]]);
  assert.deepEqual(summary.teams[0].members.find(m => m.name === "Bea"), { name: "Bea", hits: 0, rounds: 0, streak: 0, stops: 1, stopHits: 1 });
  const day = mergeSummaries([summary, summary]);
  assert.deepEqual([day.teams[0].stops, day.teams[0].stopHits], [2, 2]);
  // Taking the closed round back brings its stops and verdicts back with it.
  const undone = gameReducer(game, undo());
  assert.deepEqual(undone.buzzer?.right, ["A::Bea"]);
  assert.equal(undone.roundLog!.length, 0);
});

test("buzzer: a typed answer stays with its team until the reveal, and only the last attempt's is kept", () => {
  const members = ["A", "B"].map(id => ({ id, name: id, color: id, credential: id }));
  const game = gameReducer(undefined, startGame({ songs: [...anchors, song("c", 1970), song("d", 2000)], teams: ["A", "B"].map(team),
    musicMode: "qr", finalRoundRule: "instant", startingTokens: 2, winCondition: 10 }));
  const room = { id: "r", revision: 3, state: { deckName: "", version: null, capacity: 5, members, mode: "phones", settings: { answerSeconds: 10 }, round: 1, game, pendingSongs: [], memories: {} } };
  const seat = (teamId: string, host = false) => ({ room, host, teamId }) as unknown as Parameters<typeof applyCommand>[0];
  const send = (teamId: string, action: RoomCommand["action"], now: number, fields: Partial<RoomCommand> = {}, host = false) =>
    applyCommand(seat(teamId, host), { action, round: 1, revision: 3, ...fields } as RoomCommand, now);
  send("B", "stop", 1_000);
  send("B", "stopGuess", 3_000, { title: "Titkos", artist: "Valaki" });
  assert.equal(viewRoom(seat("B"), 3_500).buzzer!.mine?.title, "Titkos");
  assert.ok(!JSON.stringify(viewRoom(seat("A", true), 3_500)).includes("Titkos"));
  // Not A's turn to answer, so A has nothing to send.
  assert.throws(() => send("A", "stopGuess", 4_000, { title: "x", on: true }));
  // The last letters arrive just after the ten seconds; much later ones do not.
  send("B", "stopGuess", 12_000, { title: "Titkos dal", artist: "Valaki" });
  send("B", "stopGuess", 20_000, { title: "Túl késő" });
  assert.equal(viewRoom(seat("B"), 20_500).buzzer!.mine?.title, "Titkos dal");
  // B stops again and types nothing: the earlier answer no longer counts.
  send("B", "stop", 40_000);
  assert.equal(viewRoom(seat("B"), 41_000).buzzer!.mine, undefined);
  send("B", "stopDone", 42_000);
  send("A", "stop", 45_000);
  send("A", "stopGuess", 47_000, { title: " Első ", artist: "Előadó", on: true });
  assert.equal(viewRoom(seat("A", true), 47_500).buzzer!.current, null);
  room.state.game = gameReducer(room.state.game, placeCard({ position: 1 }));
  send("A", "reveal", 50_000, {}, true);
  assert.deepEqual(viewRoom(seat("B"), 51_000).buzzer!.guesses, { A: { title: "Első", artist: "Előadó" } });
  // After the reveal the answer is on screen, so nothing typed can come in any more.
  send("B", "stopGuess", 51_500, { title: "a megfejtés" });
  assert.deepEqual(Object.keys(viewRoom(seat("B"), 52_000).buzzer!.guesses!), ["A"]);
});

test("buzzer: the match hint ignores accents, case and additions to the title", async () => {
  const { artistMatches, titleMatches } = await import("../src/lib/guessMatch");
  assert.ok(titleMatches("oromoda", "Örömóda (IX. szimfónia)"));
  assert.ok(titleMatches("BILLIE JEAN", "Billie Jean - Remastered 2011"));
  assert.ok(!titleMatches("", "Bad"));
  assert.ok(!titleMatches("Thriller", "Bad"));
  assert.ok(artistMatches("omega", "Omega"));
  assert.ok(artistMatches("beatles", "The Beatles"));
  assert.ok(artistMatches("David Bowie", "Queen & David Bowie"));
  assert.ok(!artistMatches("Abba", "Queen"));
});

/** A running three-team room: A is on turn, and every command goes in with the room's current revision. */
function partyOfThree(settings: Partial<RoomState["settings"]> = {}, mode: RoomState["mode"] = "display") {
  type Seat = Parameters<typeof applyCommand>[0];
  const rules = { deck: "warmup", genre: [], yearStart: 1900, yearEnd: 2030, songsPerYear: null,
    startingTokens: 2, winCondition: 10, musicMode: "qr", finalRoundRule: "instant" };
  const members = ["A", "B", "C"].map(id => ({ id, name: id, color: id, credential: id }));
  const pendingSongs = [song("a", 1980), song("b", 1980), song("c", 1980), song("x", 1970), song("y", 2000), song("z", 2010)];
  const room = { id: "room", revision: 1, state: { rules, settings, mode, deckName: "", version: null, capacity: 5, members,
    round: 0, game: null, pendingSongs, memories: {} } as unknown as RoomState };
  const as = (teamId: string | null, host = !teamId) => ({ room, host, teamId }) as unknown as Seat;
  const send = (teamId: string | null, action: RoomCommand["action"], fields: Partial<RoomCommand> = {}, admin = false, now = 1_000) => {
    applyCommand(as(teamId), { action, revision: room.revision, round: room.state.round, ...fields }, now, admin);
  };
  /** The reducer's state is frozen: a test that wants another situation changes a copy. */
  const tweak = (change: (game: NonNullable<RoomState["game"]>) => void) => {
    const game = structuredClone(room.state.game!);
    change(game);
    room.state.game = game;
  };
  /** Starts, with three cards on every timeline so that there is a place for each team. */
  const start = () => {
    send(null, "start");
    tweak(game => { for (const t of game.teams) t.cards = [song(t.id + 1, 1960), song(t.id + 2, 1980), song(t.id + 3, 2000)]; });
  };
  return { room, as, send, start, tweak, game: () => room.state.game!, view: () => viewRoom(as(null)) };
}

test("room, strict order: the tokens go down one team after the other, with passing", () => {
  const { send, start, game, view, as } = partyOfThree();
  send(null, "settings", { order: "strict" });
  assert.throws(() => send("B", "settings", { order: "free" }), /jogosultságod/);
  start();
  assert.throws(() => send(null, "settings", { order: "free" }), /indítása előtt/);
  assert.equal(view().turn, "A");
  assert.throws(() => send("B", "steal", { position: 0 }), /Előbb a soron lévő/);
  send("A", "place", { position: 1 });
  assert.equal(view().turn, "B");
  assert.throws(() => send("C", "steal", { position: 0 }), /nem ti következtek/);
  assert.throws(() => send(null, "steal", { position: 0, teamId: "C" }), /nem ti következtek/, "not from the shared display either");
  assert.throws(() => send("C", "skip"), /jogosultságod/);
  send("B", "steal", { position: 0 });
  assert.equal(view().turn, "C");
  // Until the next one moves, a mis-tap can still be fixed.
  send("B", "withdraw");
  assert.equal(view().turn, "B");
  send("B", "skip");
  assert.deepEqual([view().turn, view().passed], ["C", ["B"]]);
  assert.throws(() => send("A", "place", { position: 0 }), /nem mozdítható/, "a pass was a reaction to the guess too");
  assert.throws(() => send("B", "steal", { position: 0 }), /nem ti következtek/, "a pass is final");
  send("C", "steal", { position: 0 });
  assert.equal(view().turn, null);
  assert.throws(() => send(null, "skip"), /nem lehet átugrani/);
  send(null, "reveal");
  send(null, "next");
  assert.deepEqual([view().turn, view().passed], ["B", []], "the next round starts with the next team");

  // The host passes for whoever does not answer, the team on turn included.
  send(null, "skip");
  assert.equal(view().turn, "C");
  assert.throws(() => send("B", "place", { position: 1 }), /már átadtátok/);
  send(null, "skip");
  assert.equal(view().turn, "A");
  send("A", "steal", { position: 0 });
  assert.throws(() => send(null, "skip"), /nem lehet átugrani/);
  assert.equal(game().tokens.length, 1);
  assert.equal(viewRoom(as("C")).settings!.order, "strict");
});

test("room, strict order: an earlier token stays once a later team has moved, and a team without tokens is passed over", () => {
  const { tweak, send, start, view } = partyOfThree({ order: "strict" });
  start();
  send("A", "place", { position: 1 });
  send("B", "steal", { position: 0 });
  send("C", "skip");
  assert.throws(() => send("B", "withdraw"), /már lépett valaki/);
  send(null, "reveal");
  send(null, "next");
  // Now B is on turn and C has nothing to put down, so A follows.
  tweak(game => { game.teams.find(t => t.id === "C")!.tokens = 0; });
  send("B", "place", { position: 0 });
  assert.equal(view().turn, "A");
});

test("room, free order: once the team on turn has placed, anyone may place", () => {
  const { send, start, view, game } = partyOfThree();
  start();
  assert.equal(view().settings!.order, "free");
  send("A", "place", { position: 1 });
  assert.equal(view().turn, null);
  send("C", "steal", { position: 0 });
  send("B", "steal", { position: 2 });
  assert.deepEqual(game().tokens.map(t => t.teamId), ["C", "B"]);
  assert.throws(() => send("A", "skip"), /nem lehet átugrani/);
});

test("room: after the reveal the host moves tokens and awards the card, and only an admin fixes the song", () => {
  const { send, game, tweak } = partyOfThree();
  send(null, "start");
  assert.throws(() => send(null, "correct", { winnerId: "B" }), /felfedett körben/);
  tweak(game => {
    game.currentSong = song("q", 1990);
    game.teams[0].cards = [song("a", 1980)];
  });
  // A guesses "before 1980" (wrong); B meant "after 1980" but tapped nothing.
  send("A", "place", { position: 0 });
  send(null, "reveal");
  assert.equal(game().roundWinnerId, null);
  assert.throws(() => send("B", "fix", { teamId: "B", position: 1 }), /jogosultságod/);
  assert.throws(() => send(null, "fix", { teamId: "B", position: 0 }), /nem választható/, "the place is A's");
  send(null, "fix", { teamId: "B", position: 1 });
  assert.equal(game().roundWinnerId, "B");
  assert.equal(game().teams[1].tokens, 1);
  // It was C's tap, not B's.
  send(null, "fix", { teamId: "B" });
  assert.deepEqual([game().roundWinnerId, game().teams[1].tokens], [null, 2]);
  send(null, "fix", { teamId: "C", position: 1 });
  assert.deepEqual([game().roundWinnerId, game().teams[2].tokens], ["C", 1]);

  // The year is wrong and nobody is an admin: the host re-judges it, or simply gives the card.
  send(null, "correct", { year: 1970 });
  assert.equal(game().roundWinnerId, "A");
  send(null, "correct", { winnerId: "B" });
  assert.equal(game().roundWinnerId, "B");
  assert.throws(() => send("C", "correct", { winnerId: "C" }), /jogosultságod/);

  assert.throws(() => send(null, "songFix", { title: "t", artist: "a", year: 1991 }), /jogosultságod/, "hosting is not administering");
  send("C", "songFix", { title: "Jó cím", artist: "Jó előadó", year: 1970 }, true);
  assert.deepEqual([game().currentSong!.title, game().roundWinnerId], ["Jó cím", "B"], "a spelling fix keeps the verdict");
  send("C", "songFix", { title: "Jó cím", artist: "Jó előadó", year: 1991 }, true);
  assert.deepEqual([game().currentSong!.year, game().roundWinnerId], [1991, "C"]);
  send(null, "correct", { winnerId: "B" });
  send(null, "next");
  assert.equal(game().teams[1].cards.at(-1)!.id, "q");
});

test("room: a typed answer gets the room's time, a shouted one gets ten seconds and no typing", () => {
  const typed = partyOfThree({ answers: "text" });
  typed.send(null, "start");
  typed.send("B", "stop");
  assert.equal(viewRoom(typed.as("B"), 1_000).buzzer!.current!.left, 30_000);
  typed.send("B", "stopGuess", { title: "cím", on: true }, false, 25_000);

  const longer = partyOfThree({ answers: "text", answerSeconds: 45 }, "phones");
  longer.send(null, "start");
  longer.send("B", "stop");
  longer.send("C", "stop", {}, false, 2_000);
  assert.equal(viewRoom(longer.as("B"), 47_000).buzzer!.current!.left, 44_000, "the next in the queue gets as long");

  const shouted = partyOfThree({ answers: "shout" }, "phones");
  shouted.send(null, "start");
  shouted.send("B", "stop");
  assert.equal(viewRoom(shouted.as("B"), 1_000).buzzer!.current!.left, 10_000);
  assert.throws(() => shouted.send("B", "stopGuess", { title: "cím", on: true }), /jogosultságod/);
});

test("room: a rematch deals the same songs again to the same teams, with empty statistics", () => {
  const { send, game, room, tweak, view } = partyOfThree();
  send(null, "start");
  assert.throws(() => send(null, "rematch"), /befejezett játék/);
  tweak(game => { game.winCondition = 1; });
  send("A", "place", { position: 1 });
  send(null, "reveal");
  send(null, "next");
  assert.equal(game().status, "finished");
  assert.equal(view().stats!.roundLog!.length, 1);
  const first = [...game().deckIds!].sort(), firstId = game().resultId, round = room.state.round;
  assert.throws(() => send("B", "rematch"), /jogosultságod/);
  send(null, "rematch");
  assert.equal(game().status, "playing");
  assert.deepEqual([...game().deckIds!].sort(), first);
  assert.notEqual(game().resultId, firstId);
  assert.equal(game().roundLog!.length, 0);
  assert.equal(room.state.round, round + 1);
  assert.deepEqual(game().teams.map(t => [t.id, t.cards.length, t.tokens]), [["A", 1, 2], ["B", 1, 2], ["C", 1, 2]]);
});

test("moving the card or a steal token after the reveal scores the round again", () => {
  const base = start("instant", longDeck);
  const stealer = base.teams[1].id;
  const current = { ...base, currentSong: song("x", 1985), teams: base.teams.map((t, i) => (i === 0 ? { ...t, cards: [...anchors] } : t)) };
  const revealed = apply(current, placeCard({ position: 0 }), placeToken({ teamId: stealer, position: 2 }), setShowSolution(true));
  assert.equal(revealed.roundWinnerId, null);
  assert.equal(apply(revealed, moveCard({ newPosition: 1 })).roundWinnerId, base.teams[0].id);
  assert.equal(apply(revealed, moveToken({ teamId: stealer, newPosition: 1 })).roundWinnerId, stealer);
});

test("solo: a corrected year judges the revealed guess again and moves the song on or off the timeline", () => {
  const song = { id: "x", title: "T", artist: "A", year: 1950, genres: [] };
  const missed = guessSolo(startSolo([song], [1980, 2000]), 1);
  assert.equal(missed.guesses[0].correct, false);
  const fixed = correctSolo(missed, { ...song, year: 1990 });
  assert.equal(fixed.guesses[0].correct, true);
  assert.deepEqual(fixed.timeline.map(entry => entry.year), [1980, 1990, 2000]);
  const back = correctSolo(fixed, { ...song, year: 2010 });
  assert.equal(back.guesses[0].correct, false);
  assert.deepEqual(back.timeline.map(entry => entry.year), [1980, 2000]);
  assert.equal(correctSolo(fixed, { ...song, id: "other" }), fixed);
});
