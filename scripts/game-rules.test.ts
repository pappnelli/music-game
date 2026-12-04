import assert from "node:assert/strict";
import test from "node:test";
import gameReducer, {
  clearGuesses, drawNewCard, loadSavedGame, moveCard, nextRound, placeCard, placeToken, removeToken, setShowSolution, startGame,
  undo, UNDO_LIMIT, updateActiveGameSettings, updateSongDetails,
  type GameState, type Song, type Team,
} from "../src/lib/store/gameSlice";
import { advanceSolo, guessSolo, skipSoloSong, startSolo } from "../src/lib/soloGame";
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
