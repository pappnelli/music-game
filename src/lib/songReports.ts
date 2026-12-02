import { z } from "zod";

export const reportKind = z.enum(["year", "recording"]);
export const reportSubmission = z.object({
  songId: z.string().min(1).max(128),
  kind: reportKind,
  reason: z.string().trim().min(1).max(500),
  heardYear: z.number().int().min(1).max(9999),
  heardSpotifyId: z.string().max(500).nullable(),
});
export const reviewDecision = z.discriminatedUnion("action", [
  z.object({ id: z.string().uuid(), action: z.literal("dismiss") }),
  z.object({
    id: z.string().uuid(), action: z.literal("approve"),
    year: z.number().int().min(1900).max(new Date().getFullYear() + 1),
    title: z.string().trim().min(1).max(250),
    artist: z.string().trim().min(1).max(250),
    album: z.string().trim().max(250),
    spotifyId: z.string().trim().regex(/^[a-zA-Z0-9]{22}$/).or(z.literal("")),
  }),
]);

export type Recording = { title: string; artist: string; year: number; album: string | null; spotifyId: string | null };
export type SongReport = z.infer<typeof reportSubmission> & {
  id: string;
  recording: Recording;
  current: Recording | null;
};

export function spotifyTrackId(value?: string | null) {
  return value?.match(/^(?:https:\/\/open\.spotify\.com\/track\/)?([a-zA-Z0-9]{22})(?:\?[^\s]*)?$/)?.[1] ?? null;
}

export function sameRecording(left: Recording, right: Recording) {
  return left.title === right.title && left.artist === right.artist && left.year === right.year
    && left.album === right.album && left.spotifyId === right.spotifyId;
}
