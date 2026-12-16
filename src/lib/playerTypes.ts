import { z } from "zod";
import { msg } from "@/lib/i18n/core";
import { handleSchema } from "./handle";
import { firstIcon } from "./playerIcons";
import { profileColors } from "./teamColors";

export const exportFileName = "music-game-adataim.json";
/** A profile's colour: the shared team palette. The first three are what profiles saved before it. */
export const avatarSchema = z.enum(["primary", "secondary", "accent", ...profileColors]);
/** The colour of a playlist's record label. */
export const deckLabelSchema = z.enum(["primary", "secondary", "accent"]);
// A trailing or doubled comma in the form leaves empty entries: they are dropped, not refused.
const tags = z.array(z.string().trim().max(64, msg("Egy bejegyzés legfeljebb 64 karakter lehet.")))
  .max(100, msg("Legfeljebb 100 bejegyzés adható meg.")).transform(list => list.filter(Boolean));
// Letters, digits, space, - _ and emoji, including the joiners and modifiers one emoji is built of.
// Those alone are invisible, so the name also needs at least one visible sign.
const playerName = z.string().trim()
  .min(2, msg("A név legalább 2 karakter legyen.")).max(32, msg("A név legfeljebb 32 karakter lehet."))
  .regex(/^[\p{L}\p{N} _\-\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}‍️⃣]+$/u, msg("A névben csak betű, szám, emoji, szóköz, kötőjel és aláhúzás lehet."))
  .regex(/[\p{L}\p{N}\p{Extended_Pictographic}\p{Regional_Indicator}]/u, msg("A névben legyen legalább egy betű, szám vagy emoji."));
export const profileSchema = z.object({
  name: playerName,
  handle: handleSchema.optional(),
  avatar: avatarSchema,
  // One icon id. Emoji saved earlier are translated, anything unknown is dropped.
  icons: z.array(z.string().max(32)).max(10).default([]).transform(list => { const icon = firstIcon(list); return icon ? [icon as string] : []; }),
  genres: tags,
  eras: tags,
});
export const playlistMax = 5000;
export const deckSchema = z.object({
  name: z.string().trim().min(1, msg("Adj nevet a lejátszási listának.")).max(100, msg("A lista neve legfeljebb 100 karakter lehet.")),
  description: z.string().trim().max(250, msg("A leírás legfeljebb 250 karakter lehet.")),
  label: deckLabelSchema,
  entries: z.array(z.object({ id: z.string().min(1).max(128), memory: z.string().trim().max(500, msg("Egy emlék legfeljebb 500 karakter lehet.")) }))
    .min(1, msg("A listában legyen legalább egy játszható dal.")).max(playlistMax, msg("Egy listában legfeljebb 5000 dal lehet."))
    .refine(entries => new Set(entries.map(e => e.id)).size === entries.length, msg("Egy dal csak egyszer szerepelhet a listában.")),
});
export const presetSchema = z.object({
  teams: z.array(z.object({ id: z.string().min(1).max(100), name: z.string().trim().min(1).max(120),
    members: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
    icon: z.string().max(32).optional(),
    color: z.string().regex(/^var\(--team-(red|blue|green|yellow|purple|orange|pink|cyan|lime|white)\)$/) })).max(50),
  genre: tags, yearStart: z.number().int(), yearEnd: z.number().int(),
  songsPerYear: z.number().int().positive().nullable(), startingTokens: z.number().int().nonnegative(),
  winCondition: z.number().int().min(2), finalRoundRule: z.enum(["instant", "complete"]),
  tieBreak: z.enum(["values", "battle"]).optional(),
  podium: z.boolean().optional(),
  rank: z.object({ by: z.enum(["all", "year", "genre"]), from: z.number().int().min(1).max(999), to: z.number().int().min(1).max(999),
    short: z.enum(["partial", "skip"]) }).refine(rule => rule.from <= rule.to).nullable().optional(),
  songsPerArtist: z.number().int().positive().nullable().optional(),
  songsPerAlbum: z.number().int().positive().nullable().optional(),
  popularity: z.object({ min: z.number().int().min(0).max(100), max: z.number().int().min(0).max(100) })
    .refine(range => range.min <= range.max).nullable().optional(),
  musicMode: z.enum(["qr", "spotify"]), deck: z.string().max(100).default("catalog"),
});
export type PlayerProfile = z.infer<typeof profileSchema>;
export type PartyPreset = z.infer<typeof presetSchema>;
export type DeckContent = z.infer<typeof deckSchema>;
export interface ShelfDeck {
  id: string; name: string; owner: boolean; ownerId: string; creator: string; friendsShared: boolean;
  shelf: "own" | "shared" | "friends" | "saved";
}
export const shelfLabels = { own: msg("Saját"), shared: msg("Velem megosztva"), friends: msg("Barátoktól"), saved: msg("Mentettek") } as const;
export interface PlayerHome {
  profile: (PlayerProfile & { handle: string; email: string; hasPassword: boolean }) | null;
  admin?: boolean;
  /** Listed in ADMIN_EMAILS: cannot lose the admin role or be deleted. */
  headAdmin?: boolean;
  decks: ShelfDeck[];
  presets: { name: string; rules: PartyPreset }[];
}
export interface DeckView {
  id: string; name: string; description: string; label: DeckContent["label"]; version: number;
  creator: string; owner: boolean; shared: boolean; friendsShared: boolean; copyable: boolean; songs: import("./store/gameSlice").Song[];
  /** May save new versions (the owner and co-editors) / may take a copy of their own. */
  editable: boolean; canCopy: boolean;
  entries?: DeckContent["entries"];
}
export interface PrivateLaunch { id: string; deck: string; version: number }
