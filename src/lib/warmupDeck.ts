import type { SoloSong } from "./soloGame";
import { msg } from "@/lib/i18n/core";

export const demoSongs: SoloSong[] = [
  {
    id: "warmup-elise",
    artist: "Ludwig van Beethoven",
    title: msg("Für Elise"),
    year: 1810,
    yearNote: msg("A komponálás éve"),
    genres: ["Klasszikus"],
    audioSrc: "/warmup/elise.wav",
  },
  {
    id: "warmup-entertainer",
    artist: "Scott Joplin",
    title: msg("The Entertainer"),
    year: 1902,
    yearNote: msg("A kotta első kiadásának éve"),
    genres: ["Ragtime"],
    audioSrc: "/warmup/entertainer.wav",
  },
  {
    id: "warmup-joy",
    artist: "Ludwig van Beethoven",
    title: msg("Örömóda (IX. szimfónia)"),
    year: 1824,
    yearNote: msg("A szimfónia bemutatójának éve"),
    genres: ["Klasszikus"],
    audioSrc: "/warmup/joy.wav",
    context: msg("Az Örömóda dallamát ma az Európai Unió himnuszaként is hallhatod."),
  },
];

export const warmupDeck: SoloSong[] = [
  ...demoSongs,
  {
    id: "warmup-mozart",
    artist: "Wolfgang Amadeus Mozart",
    title: msg("Eine kleine Nachtmusik"),
    year: 1787,
    yearNote: msg("A komponálás éve"),
    genres: ["Klasszikus"],
    audioSrc: "/warmup/mozart.wav",
  },
  {
    id: "warmup-lullaby",
    artist: "Johannes Brahms",
    title: msg("Wiegenlied (Altatódal)"),
    year: 1868,
    yearNote: msg("A kotta első kiadásának éve"),
    genres: ["Klasszikus"],
    audioSrc: "/warmup/lullaby.wav",
  },
];

/** The deck of a game started without a saved deck: the built-in sample or the catalog. */
export function builtInDeck(ids: string[] = []) {
  return ids.length && ids.every(id => warmupDeck.some(song => song.id === id)) ? "warmup" : "catalog";
}
