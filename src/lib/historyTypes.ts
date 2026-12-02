import { z } from "zod";

const round = z.strictObject({ year: z.number().int().min(0).max(3000), correct: z.boolean() });
const count = z.number().int().min(0).max(1000);
const team = z.strictObject({
  name: z.string().trim().min(1).max(120), cards: count, hits: count.optional(), rounds: count.optional(), winner: z.boolean(),
});
const base = { id: z.uuid(), deck: z.string().min(1).max(100) };

/** What the browser sends when a Solo or shared-screen party game ends. Rooms are recorded by the server. */
export const newResult = z.discriminatedUnion("kind", [
  z.strictObject({ ...base, kind: z.literal("solo"), rounds: z.array(round).min(1).max(1000) }),
  z.strictObject({ ...base, kind: z.literal("party"), teams: z.array(team).min(1).max(50) }),
]);
export const mailSettings = z.strictObject({ friends: z.boolean(), duels: z.boolean() });

export type NewResult = z.infer<typeof newResult>;
export type ResultRound = z.infer<typeof round>;
export type ResultTeam = z.infer<typeof team>;
export type MailSettings = z.infer<typeof mailSettings>;

export type HistoryKind = "solo" | "duel" | "party" | "room";
export interface HistoryEntry {
  id: string;
  kind: HistoryKind;
  /** ISO timestamp. */
  finishedAt: string;
  /** Missing for a duel whose deck is no longer shared with the player. */
  deckName?: string;
  /** The player's own score: Solo and Music Duel only. */
  score?: { hits: number; rounds: number };
  rounds?: ResultRound[];
  teams?: ResultTeam[];
  duel?: { opponent: string; opponentScore?: number };
}
export interface PlayerStats {
  /** Games with an own score (Solo and Music Duel). */
  games: number;
  /** Shared-screen parties and rooms recorded for this profile; not part of the score. */
  hosted: number;
  hits: number;
  rounds: number;
  /** The decade with the most correct own guesses. */
  decade: { decade: number; hits: number; rounds: number } | null;
}
export interface PlayerHistory { stats: PlayerStats; entries: HistoryEntry[] }
