/**
 * The "stop, I know it" buzzer of one song. Pure: every function takes the time from its caller,
 * which is the server in a party room and this device in a shared-screen party.
 */

/** How long the music waits for one player's answer. */
export const STOP_MS = 10_000;
/** How much music has to play after a player's stop before they may stop again. */
export const COOLDOWN_MS = 15_000;
/** How long after a player's time is up the last words of their typed answer still arrive. */
export const GUESS_GRACE_MS = 2_500;

/** An answer typed on the player's own phone. */
export interface StopGuess {
  title: string;
  artist: string;
}

export interface Buzzer {
  /** Whose answer the music is waiting for, and when their time is up. */
  current: { player: string; until: number } | null;
  /** Who pressed stop meanwhile, in the order they pressed. */
  queue: string[];
  /** Music played on this song in ms, as of `at`. Time spent stopped or paused is not in it. */
  played: number;
  at: number;
  /** Whether the music sounds while nobody has stopped it. */
  playing: boolean;
  /** Per player: the value `played` has to reach before they may stop again. */
  ready: Record<string, number>;
  /** Everyone who had their turn to answer, once each, in the order of their last attempt. */
  tried: string[];
  /** The players whose last attempt the table accepted. */
  right: string[];
  /** Per player: when their last turn to answer ended. */
  ended?: Record<string, number>;
  /** Per player: what they typed during their last turn to answer. */
  guesses?: Record<string, StopGuess>;
  /** How long one answer may take, where it is not `STOP_MS`. */
  ms?: number;
}

function without(guesses: Buzzer["guesses"], player: string | undefined): Buzzer["guesses"] {
  if (!guesses || player === undefined || !(player in guesses)) return guesses;
  return Object.fromEntries(Object.entries(guesses).filter(([id]) => id !== player));
}

export function newBuzzer(now: number): Buzzer {
  return { current: null, queue: [], played: 0, at: now, playing: true, ready: {}, tried: [], right: [] };
}

/** Ends the running answer at `at` and gives the floor to the next in the queue. */
function handOver(buzzer: Buzzer, at: number): Buzzer {
  const { player } = buzzer.current!;
  const [next, ...queue] = buzzer.queue;
  return {
    ...buzzer, at, queue,
    current: next === undefined ? null : { player: next, until: at + (buzzer.ms ?? STOP_MS) },
    ready: { ...buzzer.ready, [player]: buzzer.played + COOLDOWN_MS },
    // Only the last attempt on a song counts, so an earlier one gives up its place.
    tried: [...buzzer.tried.filter(id => id !== player), player],
    right: buzzer.right.filter(id => id !== player),
    ended: { ...buzzer.ended, [player]: at },
    // A new turn to answer starts empty: only the last attempt counts.
    guesses: without(buzzer.guesses, next),
  };
}

/** The buzzer as it stands at `now`: answers that ran out are over, and played music is counted. */
export function settle(buzzer: Buzzer, now: number): Buzzer {
  let next = buzzer;
  while (next.current && now >= next.current.until) next = handOver(next, next.current.until);
  const at = Math.max(now, next.at);
  return { ...next, at, played: next.played + (!next.current && next.playing ? at - next.at : 0) };
}

/** How much music still has to play before `player` may stop. */
export function waitFor(buzzer: Buzzer, player: string): number {
  return Math.max(0, (buzzer.ready[player] ?? 0) - buzzer.played);
}

export type StopRefusal = "answering" | "queued" | "cooldown";

export function pressStop(buzzer: Buzzer, player: string, now: number): { buzzer: Buzzer; refused?: StopRefusal } {
  const settled = settle(buzzer, now);
  if (settled.current?.player === player) return { buzzer: settled, refused: "answering" };
  if (settled.queue.includes(player)) return { buzzer: settled, refused: "queued" };
  if (waitFor(settled, player) > 0) return { buzzer: settled, refused: "cooldown" };
  return { buzzer: settled.current
    ? { ...settled, queue: [...settled.queue, player] }
    : { ...settled, guesses: without(settled.guesses, player), current: { player, until: settled.at + (settled.ms ?? STOP_MS) } } };
}

/** Keeps what `player` has typed, while it is their turn to answer or has only just stopped being it. */
export function writeGuess(buzzer: Buzzer, player: string, guess: StopGuess, now: number): { buzzer: Buzzer; accepted: boolean } {
  const settled = settle(buzzer, now);
  const ended = settled.ended?.[player];
  const accepted = settled.current?.player === player
    || (ended !== undefined && now - ended <= GUESS_GRACE_MS && !settled.queue.includes(player));
  if (!accepted) return { buzzer: settled, accepted };
  return { accepted, buzzer: { ...settled,
    guesses: guess.title || guess.artist ? { ...settled.guesses, [player]: guess } : without(settled.guesses, player) } };
}

/** `player` is done before their time is up. Does nothing if it is no longer their turn to answer. */
export function endStop(buzzer: Buzzer, player: string, now: number): Buzzer {
  const settled = settle(buzzer, now);
  return settled.current?.player === player ? handOver(settled, settled.at) : settled;
}

/** The round is revealed: a running answer counts as given, the ones still waiting do not. */
export function closeBuzzer(buzzer: Buzzer, now: number): Buzzer {
  const settled = { ...settle(buzzer, now), queue: [] };
  return settled.current ? handOver(settled, settled.at) : settled;
}

export function setPlaying(buzzer: Buzzer, playing: boolean, now: number): Buzzer {
  return { ...settle(buzzer, now), playing };
}

/** The table's verdict on a player's last attempt. */
export function markRight(buzzer: Buzzer, player: string, right: boolean): Buzzer {
  if (!buzzer.tried.includes(player)) return buzzer;
  return { ...buzzer, right: [...buzzer.right.filter(id => id !== player), ...(right ? [player] : [])] };
}

/** One entry per player who tried the song: what goes into the statistics. */
export function lastAttempts(buzzer: Buzzer): { player: string; right: boolean }[] {
  return buzzer.tried.map(player => ({ player, right: buzzer.right.includes(player) }));
}
