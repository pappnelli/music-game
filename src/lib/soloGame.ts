import type { Song } from "./store/gameSlice";
import { isCorrectPosition } from "./timelinePosition";
import { newId } from "./newId";

export type SoloSong = Song & { yearNote?: string; context?: string };

export interface SoloGame {
  /** Identifies this run in the profile history. Absent in older saves. */
  resultId?: string;
  deckIds?: string[];
  anchors?: number[];
  launch?: import("./playerTypes").PrivateLaunch;
  timeline: { year: number; id: string }[];
  remaining: SoloSong[];
  guesses: { song: SoloSong; correct: boolean; position: number }[];
  revealed: boolean;
  finished: boolean;
}

export function startSolo(songs: SoloSong[], anchors: number[]): SoloGame {
  return {
    resultId: newId(),
    deckIds: songs.map(song => song.id),
    anchors,
    timeline: anchors.map((year, index) => ({ id: `anchor-${index}`, year })).sort((a, b) => a.year - b.year),
    remaining: songs,
    guesses: [],
    revealed: false,
    finished: songs.length === 0,
  };
}

export function guessSolo(game: SoloGame, position: number): SoloGame {
  const [song, ...remaining] = game.remaining;
  if (game.finished || game.revealed || !song || !Number.isInteger(position) || position < 0 || position > game.timeline.length) return game;
  const correct = isCorrectPosition(position, game.timeline, song);
  const timeline = correct
    ? [...game.timeline.slice(0, position), { year: song.year, id: song.id }, ...game.timeline.slice(position)]
    : game.timeline;
  return { ...game, remaining, timeline, guesses: [...game.guesses, { song, correct, position }], revealed: true };
}

/** The revealed song with corrected details: the guess is judged again and the timeline follows. */
export function correctSolo(game: SoloGame, fixed: Pick<SoloSong, "id" | "title" | "artist" | "year">): SoloGame {
  const last = game.guesses.at(-1);
  if (game.finished || !game.revealed || last?.song.id !== fixed.id) return game;
  const song = { ...last.song, title: fixed.title, artist: fixed.artist, year: fixed.year };
  const before = game.timeline.filter(entry => entry.id !== song.id);
  const correct = isCorrectPosition(last.position, before, song);
  const timeline = correct
    ? [...before.slice(0, last.position), { year: song.year, id: song.id }, ...before.slice(last.position)]
    : before;
  return { ...game, timeline, guesses: [...game.guesses.slice(0, -1), { ...last, song, correct }] };
}

export function advanceSolo(game: SoloGame, finish = false): SoloGame {
  return { ...game, revealed: false, finished: finish || game.remaining.length === 0 };
}

export function skipSoloSong(game: SoloGame): SoloGame {
  if (game.finished || game.revealed || game.remaining.length === 0) return game;
  const remaining = game.remaining.slice(1);
  return { ...game, remaining, finished: remaining.length === 0 };
}
