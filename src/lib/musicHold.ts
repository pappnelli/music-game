"use client";

/**
 * Lets the buzzer pause whatever plays music on this device (a clip, the Spotify web player, a
 * Spotify Connect device) without knowing which it is. Players register themselves here.
 */

export interface MusicSource {
  /** Null while this player holds no song at all: the music then comes from somewhere else. */
  sounding(): boolean | null | Promise<boolean | null>;
  pause(): unknown;
  resume(): unknown;
}

type Entry = { source: MusicSource; held: boolean; work: Promise<void> };
const entries = new Set<Entry>();
let holding = false;
let timer: ReturnType<typeof setInterval> | undefined;

function sync(entry: Entry) {
  entry.work = entry.work.then(async () => {
    if (!entries.has(entry)) return;
    if (holding) {
      if (await entry.source.sounding()) {
        await entry.source.pause();
        entry.held = true;
      }
    } else if (entry.held) {
      entry.held = false;
      await entry.source.resume();
    }
  }).catch(() => {});
}

const sweep = () => entries.forEach(sync);

export function registerMusic(source: MusicSource): () => void {
  const entry: Entry = { source, held: false, work: Promise.resolve() };
  entries.add(entry);
  if (holding) sync(entry);
  return () => void entries.delete(entry);
}

/** While on, music that sounds here is paused, also music that only starts later. Off resumes what was paused. */
export function setMusicHold(on: boolean) {
  if (on === holding) return;
  holding = on;
  clearInterval(timer);
  if (on) timer = setInterval(sweep, 400);
  sweep();
}

/** Whether music sounds on this device; null when nothing here could play any. */
export async function musicSounding(): Promise<boolean | null> {
  const answers = await Promise.all([...entries].map(entry => Promise.resolve().then(() => entry.source.sounding()).catch(() => null)));
  const known = answers.filter(answer => answer !== null);
  return known.length ? known.some(Boolean) : null;
}
