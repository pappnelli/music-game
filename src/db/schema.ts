import { pgTable, text, integer, bigint, timestamp, uuid, boolean, jsonb, primaryKey, uniqueIndex, index, check, foreignKey } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import type { DeckContent, PartyPreset } from "../lib/playerTypes";
import type { DuelSnapshot, DuelResult } from "../lib/duelTypes";
import type { RoomState } from "../lib/roomTypes";
import type { ProfileSettings } from "../lib/settingsSchema";
import type { ResultRound, ResultTeam } from "../lib/historyTypes";

/**
 * Catalog IDs are opaque. Historical rows retain their original IDs and new
 * recordings receive UUIDs. A year correction never changes a referenced ID.
 */
export const songs = pgTable("songs", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  artist: text("artist").notNull(),
  year: integer("year").notNull(),
  genres: text("genres").array().notNull().default([]),
  album: text("album"),
  spotifyId: text("spotify_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export type SongRow = typeof songs.$inferSelect;
export type NewSongRow = typeof songs.$inferInsert;

export const songReports = pgTable("song_reports", {
  id: uuid().primaryKey().defaultRandom(),
  songId: text("song_id").notNull(),
  kind: text().$type<"year" | "recording">().notNull(),
  reason: text().notNull(),
  heardYear: integer("heard_year").notNull(),
  heardSpotifyId: text("heard_spotify_id"),
  recording: jsonb().$type<import("../lib/songReports").Recording>().notNull(),
  status: text().notNull().default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  uniqueIndex("song_reports_pending_unique").on(t.songId, t.kind, t.reason).where(sql`${t.status} = 'pending'`),
  index("song_reports_queue").on(t.status, t.createdAt),
]);

export const players = pgTable("players", {
  id: uuid().primaryKey().defaultRandom(),
  email: text().notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  name: text().notNull(),
  // Public and unique; the default only covers rows created without choosing one.
  handle: text().notNull().default(sql`'jatekos.' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)`),
  avatar: text().notNull().default("primary"),
  /** Emoji shown on the avatar disc, in the order the player picked them. */
  icons: text().array().notNull().default([]),
  genres: text().array().notNull().default([]),
  eras: text().array().notNull().default([]),
  // E-mail notification switches. The defaults match the behaviour before they existed.
  mailFriends: boolean("mail_friends").notNull().default(true),
  mailDuels: boolean("mail_duels").notNull().default(false),
  /** Language of the last visit, used for e-mails sent to this player. */
  locale: text().$type<"hu" | "en">().notNull().default("hu"),
}, (t) => [uniqueIndex("player_handle").on(t.handle)]);

/** Profiles that another administrator gave the admin role. The head administrators come from ADMIN_EMAILS and have no row. */
export const admins = pgTable("admins", {
  player: uuid().primaryKey().references(() => players.id, { onDelete: "cascade" }),
  addedBy: uuid("added_by").references(() => players.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const playerSessions = pgTable("player_sessions", {
  id: text("digest").primaryKey(),
  userId: uuid("player").notNull().references(() => players.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires", { withTimezone: true }).notNull(),
  token: text().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
});

export const playerAccounts = pgTable("player_accounts", {
  id: text().primaryKey(),
  userId: uuid("user_id").notNull().references(() => players.id, { onDelete: "cascade" }),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
  scope: text(),
  password: text(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
}, t => [uniqueIndex("player_accounts_provider_account").on(t.providerId, t.accountId),
  index("player_accounts_user").on(t.userId)]);

export const playerVerifications = pgTable("player_verifications", {
  id: text().primaryKey(),
  identifier: text().notNull(),
  value: text().notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
}, t => [index("player_verifications_identifier").on(t.identifier)]);

export const playerAuthRates = pgTable("player_auth_rates", {
  id: text().primaryKey(),
  key: text().notNull().unique(),
  count: integer().notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

export const emailChallenges = pgTable("email_challenges", {
  digest: text().primaryKey(),
  email: text().notNull(),
  purpose: text().notNull(),
  expires: timestamp({ withTimezone: true }).notNull(),
});

export const playerLimits = pgTable("player_limits", {
  key: text().primaryKey(),
  until: timestamp({ withTimezone: true }).notNull(),
  attempts: integer().notNull(),
});

export const presets = pgTable("party_presets", {
  player: uuid().notNull().references(() => players.id, { onDelete: "cascade" }),
  name: text().notNull(),
  rules: jsonb().$type<PartyPreset>().notNull(),
}, (t) => [primaryKey({ columns: [t.player, t.name] })]);

export const decks = pgTable("player_decks", {
  id: uuid().primaryKey().defaultRandom(),
  owner: uuid().notNull().references(() => players.id, { onDelete: "cascade" }),
  version: integer().notNull().default(1),
  invite: text(),
  copyable: boolean().notNull().default(false),
  friendsShared: boolean("friends_shared").notNull().default(false),
});

export const versions = pgTable("deck_versions", {
  deck: uuid().notNull().references(() => decks.id, { onDelete: "cascade" }),
  version: integer().notNull(),
  content: jsonb().$type<DeckContent>().notNull(),
}, (t) => [primaryKey({ columns: [t.deck, t.version] })]);

/** People the owner shared a list with by name. Removing the row revokes the access. */
export const deckMembers = pgTable("deck_members", {
  deck: uuid().notNull().references(() => decks.id, { onDelete: "cascade" }),
  player: uuid().notNull().references(() => players.id, { onDelete: "cascade" }),
  role: text().$type<"view" | "edit">().notNull(),
}, (t) => [
  primaryKey({ columns: [t.deck, t.player] }),
  index("deck_members_player_idx").on(t.player),
  check("deck_members_role", sql`${t.role} in ('view', 'edit')`),
]);

export const launches = pgTable("deck_launches", {
  id: uuid().primaryKey().defaultRandom(),
  deck: uuid().notNull().references(() => decks.id, { onDelete: "cascade" }),
  version: integer().notNull(),
  device: text().notNull(),
  session: text(),
  invite: text(),
  mode: text().notNull(),
  rules: jsonb().notNull(),
  songIds: text("song_ids").array().notNull(),
  progress: jsonb(),
});

export const friendPairs = pgTable("friend_pairs", {
  first: uuid().notNull().references(() => players.id, { onDelete: "cascade" }),
  second: uuid().notNull().references(() => players.id, { onDelete: "cascade" }),
  requester: uuid(),
  accepted: boolean().notNull().default(false),
  firstBlocked: boolean("first_blocked").notNull().default(false),
  secondBlocked: boolean("second_blocked").notNull().default(false),
  mailSentAt: timestamp("mail_sent_at", { withTimezone: true }),
}, (t) => [
  primaryKey({ columns: [t.first, t.second] }),
  index("friend_pairs_second_idx").on(t.second),
  check("friend_pairs_ordered", sql`${t.first} < ${t.second}`),
  check("friend_pairs_valid_state", sql`
    (not ${t.accepted} or ${t.requester} is not null)
    and (${t.requester} is null or ${t.requester} in (${t.first}, ${t.second}))
    and (not (${t.firstBlocked} or ${t.secondBlocked}) or ${t.requester} is null)
  `),
]);

export const friendInvites = pgTable("friend_invites", {
  player: uuid().primaryKey().references(() => players.id, { onDelete: "cascade" }),
  digest: text().notNull().unique(),
});

export const duels = pgTable("music_duels", {
  id: uuid().primaryKey().defaultRandom(),
  sender: uuid().notNull().references(() => players.id, { onDelete: "cascade" }),
  recipient: uuid().notNull().references(() => players.id, { onDelete: "cascade" }),
  deck: uuid().notNull(),
  version: integer().notNull(),
  snapshot: jsonb().$type<DuelSnapshot>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  index("music_duels_sender_idx").on(t.sender),
  index("music_duels_recipient_idx").on(t.recipient),
  foreignKey({ columns: [t.deck, t.version], foreignColumns: [versions.deck, versions.version] }).onDelete("cascade"),
  check("music_duels_distinct_players", sql`${t.sender} <> ${t.recipient}`),
]);

export const duelRuns = pgTable("music_duel_runs", {
  duel: uuid().notNull().references(() => duels.id, { onDelete: "cascade" }),
  player: uuid().notNull().references(() => players.id, { onDelete: "cascade" }),
  positions: integer().array().notNull().default([]),
  result: jsonb().$type<DuelResult>(),
}, (t) => [primaryKey({ columns: [t.duel, t.player] })]);

export const rooms = pgTable("party_rooms", {
  id: uuid().primaryKey().defaultRandom(),
  host: text().notNull(),
  deck: uuid(),
  deckVersion: integer("deck_version"),
  sponsor: uuid().references(() => players.id, { onDelete: "cascade" }),
  session: text(),
  invite: text(),
  revision: integer().notNull().default(0),
  state: jsonb().$type<RoomState>().notNull(),
}, t => [foreignKey({ columns: [t.deck, t.deckVersion], foreignColumns: [versions.deck, versions.version] }).onDelete("cascade")]);

/** Finished Solo, party and room games of a signed-in profile. Duels already live in `music_duel_runs`. */
export const gameResults = pgTable("game_results", {
  player: uuid().notNull().references(() => players.id, { onDelete: "cascade" }),
  // Chosen when the game starts, so sending the same finished game again changes nothing.
  id: uuid().notNull(),
  // "duel" rows are copies made when the opponent deletes their account; they have no deck name.
  kind: text().$type<"solo" | "party" | "room" | "duel">().notNull(),
  deckName: text("deck_name").notNull(),
  /** The player's own guesses (Solo only). */
  rounds: jsonb().$type<ResultRound[]>().notNull().default([]),
  /** Team standings of a shared-screen game; never counted as the player's own score. */
  teams: jsonb().$type<ResultTeam[]>().notNull().default([]),
  finishedAt: timestamp("finished_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  primaryKey({ columns: [t.player, t.id] }),
  index("game_results_player_idx").on(t.player, t.finishedAt),
]);

/** Theme, volume, sound, vibration and motion choices of a profile (`/beallitasok`). */
export const playerSettings = pgTable("player_settings", {
  player: uuid().primaryKey().references(() => players.id, { onDelete: "cascade" }),
  settings: jsonb().$type<ProfileSettings>().notNull(),
});

/** Web Push registrations. They belong to a sign-in, so signing out or recovery removes them. */
export const pushSubscriptions = pgTable("push_subscriptions", {
  endpoint: text().primaryKey(),
  player: uuid().notNull().references(() => players.id, { onDelete: "cascade" }),
  session: text().notNull().references(() => playerSessions.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("push_subscriptions_player_idx").on(t.player)]);

/** The Spotify account a profile is linked to. The refresh token is stored encrypted, so the link survives
 * cleared cookies and new devices until the player unlinks it or revokes access at Spotify. */
export const playerSpotify = pgTable("player_spotify", {
  player: uuid().primaryKey().references(() => players.id, { onDelete: "cascade" }),
  spotifyUser: text("spotify_user").notNull(),
  refreshToken: text("refresh_token").notNull(),
  scope: text().notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});
