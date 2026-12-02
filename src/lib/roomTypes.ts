import { z } from "zod";
import { presetSchema } from "./playerTypes";
import type { GameState, Song, Team } from "./store/gameSlice";

export const roomRules = presetSchema.omit({ teams: true });
export const createRoom = z.strictObject({
  rules: roomRules, version: z.number().int().positive().optional(),
});
export const joinRoom = presetSchema.shape.teams.element.omit({ id: true }).strict();
export const roomCommand = z.strictObject({
  action: z.enum(["start", "place", "steal", "withdraw", "reveal", "next", "swap", "reset"]),
  round: z.number().int().nonnegative(), revision: z.number().int().nonnegative(),
  position: z.number().int().nonnegative().optional(), tokenWinnerId: z.uuid().nullable().optional(),
});
export type RoomCommand = z.infer<typeof roomCommand>;
export type RoomRules = z.infer<typeof roomRules>;
export type RoomMember = Pick<Team, "id" | "name" | "color"> & { credential: string };
export type RoomState = {
  rules: RoomRules; deckName: string; version: number | null; capacity: number;
  members: RoomMember[]; round: number; game: GameState | null;
  pendingSongs: Song[]; memories: Record<string, string>;
};
export type RoomView = {
  id: string; revision: number; round: number; host: boolean; teamId: string | null;
  status: "join" | "lobby" | "playing" | "finished"; deckName?: string; version?: number | null;
  capacity: number; teams: Team[]; currentTeamId: string | null;
  cardPosition: number | null; tokens: GameState["tokens"]; solution: Song | null;
  roundWinnerId: string | null; winnerIds: string[]; memory?: string;
  playback?: Pick<Song, "audioSrc" | "spotifyId">;
};
