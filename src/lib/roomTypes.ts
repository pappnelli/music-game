import { z } from "zod";
import { presetSchema } from "./playerTypes";
import type { Buzzer, StopGuess } from "./buzzer";
import type { GameState, Song, Team } from "./store/gameSlice";

export const roomRules = presetSchema.omit({ teams: true });
export const joinRoom = presetSchema.shape.teams.element.omit({ id: true }).strict();
/** "display": one shared screen and the teams' phones. "phones": no screen, the creator plays too and
 * the music sounds on every phone. */
export const roomMode = z.enum(["display", "phones"]);
export type RoomMode = z.infer<typeof roomMode>;
export const createRoom = z.strictObject({
  rules: roomRules, version: z.number().int().positive().optional(),
  mode: roomMode.optional(), player: joinRoom.optional(),
}).refine(input => input.mode !== "phones" || !!input.player, { path: ["player"] });
export const roomCommand = z.strictObject({
  action: z.enum(["start", "place", "steal", "withdraw", "skip", "music", "reveal", "next", "swap", "reset",
    "buzzer", "stop", "stopDone", "stopGuess", "sounding",
    "battleStart", "battleGuess", "battleReveal", "battleNext", "battleSkip"]),
  round: z.number().int().nonnegative(), revision: z.number().int().nonnegative(),
  position: z.number().int().nonnegative().optional(), tokenWinnerId: z.uuid().nullable().optional(),
  year: z.number().int().min(1000).max(2999).optional(),
  /** The team a shared display moves for; a phone always moves for itself. */
  teamId: z.string().max(120).optional(),
  /** With "stopGuess": what the answering team typed. `on` sends it off and ends their turn to answer. */
  title: z.string().max(200).optional(), artist: z.string().max(200).optional(),
  /** With "music": whether the songs sound on this phone. With "buzzer": whether there are stop buttons. With "sounding": whether this device plays music right now. */
  on: z.boolean().optional(),
});
export const inviteToRoom = z.strictObject({ action: z.literal("invite"), friend: z.uuid() });
export type RoomCommand = z.infer<typeof roomCommand>;
export type RoomRules = z.infer<typeof roomRules>;
export type RoomMember = Pick<Team, "id" | "name" | "color"> & {
  credential: string;
  /** The songs sound on this member's phone. */
  music?: boolean;
};
export type RoomState = {
  rules: RoomRules; deckName: string; version: number | null; capacity: number;
  members: RoomMember[]; round: number; game: GameState | null;
  pendingSongs: Song[]; memories: Record<string, string>;
  /** Absent in rooms opened before the choice existed: a shared display. */
  mode?: RoomMode;
  /** The round in which the turn was skipped: nobody waits for the active team then. */
  skipped?: number;
  /** Profiles invited from a friends list, with the inviter's name. */
  invited?: Record<string, { from: string; at: number }>;
  /** The "stop, I know it" state of one round, and which devices said their music plays. */
  buzzer?: Buzzer & { round: number; sounding: Record<string, boolean> };
  buzzerOff?: boolean;
  /** Counts the changes that leave the room's revision alone, so a client can tell two views apart. */
  buzzSeq?: number;
  /** The open play-off song: the guesses stay on the server until the host reveals them. */
  battle?: { guesses: Record<string, number>; revealed: boolean };
};
/** The play-off after the last round, as one seat may see it. */
export type RoomBattle = {
  place: number; teamIds: string[]; songsLeft: boolean; open: boolean;
  /** Who has already sent a guess. */
  guessed: string[]; mine?: number;
  /** Both appear only after the reveal. */
  solution?: Song; guesses?: Record<string, number>;
  playback?: Pick<Song, "audioSrc" | "spotifyId">;
};
export type RoomView = {
  id: string; revision: number; round: number; host: boolean; teamId: string | null;
  status: "join" | "lobby" | "playing" | "finished"; deckName?: string; version?: number | null;
  capacity: number; teams: Team[]; currentTeamId: string | null;
  cardPosition: number | null; tokens: GameState["tokens"]; solution: Song | null;
  roundWinnerId: string | null; winnerIds: string[];
  places?: Record<string, number>; memory?: string;
  /** Teams that already have the winning number of cards while the podium is still played for. */
  reached?: string[];
  battle?: RoomBattle;
  /** Given only to a seat the music plays from: the shared display, and phones that asked for it. */
  playback?: Pick<Song, "audioSrc" | "spotifyId">;
  mode: RoomMode;
  /** This round's turn was skipped. */
  skipped?: boolean;
  /** The stop buttons while a game runs. Times are what is left, as the server counts it. */
  buzzer?: {
    on: boolean; seq: number;
    current: { teamId: string; left: number } | null;
    queue: string[];
    /** How much music has to play before this seat's team may stop again, in ms. */
    wait: number;
    /** The server counts the music as playing. */
    playing: boolean;
    /** Who stopped the music to name this song, in the order of their last attempt. */
    tried: string[];
    /** What this seat's own team has typed. */
    mine?: StopGuess;
    /** What the teams typed, per team. Appears only after the reveal. */
    guesses?: Record<string, StopGuess>;
  };
  /** The teams whose phones play the music. */
  speakers?: string[];
  /** For the end screen, once the game is over. */
  stats?: Pick<GameState, "completedRounds" | "roundsByTeam" | "hitsByTeam" | "tieBreak"> & { podium: boolean };
};
/** An open room a friend has invited the signed-in player into. */
export type RoomInvitation = { id: string; from: string; deckName: string };
