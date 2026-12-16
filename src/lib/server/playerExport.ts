import { asc, desc, eq, inArray } from "drizzle-orm";
import type { Transaction } from "@/db";
import { decks, duelRuns, duels, friendInvites, players, playerSessions, playerSettings, playerSpotify, presets, pushSubscriptions, rooms, versions } from "@/db/schema";
import { recordings } from "./deckAccess";
import { listFriends } from "./friends";
import { listDuels, viewDuel } from "./musicDuel";
import { allResults, withoutHiddenRounds } from "./playerHistory";
import { missing } from "./playerRequest";

/**
 * Everything tied to one profile, for the "download my data" button. Fields are picked one by one on
 * purpose: no digests, session or invite codes, no other player's e-mail, tips or memories, and
 * nothing the player can no longer see in the app.
 */
export async function exportPlayer(tx: Transaction, player: string) {
  const [profile] = await tx.select({ email: players.email, name: players.name, handle: players.handle, avatar: players.avatar, icons: players.icons,
    genres: players.genres, eras: players.eras, language: players.locale }).from(players).where(eq(players.id, player));
  if (!profile) missing();
  const sessions = await tx.select({ expires: playerSessions.expiresAt }).from(playerSessions)
    .where(eq(playerSessions.userId, player)).orderBy(asc(playerSessions.expiresAt));
  const saved = await tx.select({ name: presets.name, rules: presets.rules }).from(presets)
    .where(eq(presets.player, player)).orderBy(asc(presets.name));

  const own = await tx.select().from(decks).where(eq(decks.owner, player)).orderBy(asc(decks.id));
  const revisions = own.length ? await tx.select().from(versions).where(inArray(versions.deck, own.map(d => d.id)))
    .orderBy(asc(versions.deck), asc(versions.version)) : [];
  const songs = new Map((await recordings(tx, revisions.flatMap(r => r.content.entries)))
    .map(({ id, title, artist, year }) => [id, { title, artist, year }]));
  const ownDecks = own.map(deck => ({
    id: deck.id, currentVersion: deck.version, copyable: deck.copyable, sharedWithFriends: deck.friendsShared,
    hasInviteLink: !!deck.invite,
    versions: revisions.filter(r => r.deck === deck.id).map(({ version, content }) => ({
      version, name: content.name, description: content.description, label: content.label,
      entries: content.entries.map(({ id, memory }) => ({ id, ...songs.get(id), memory })),
    })),
  }));

  const relations = await listFriends(tx, player);
  const names = (list: typeof relations.friends) => list.map(({ name }) => name);
  const [invite] = await tx.select({ player: friendInvites.player }).from(friendInvites).where(eq(friendInvites.player, player));

  // Own tips are always the player's data. Names and songs only while the duel is still open to them.
  const runs = await tx.select({ id: duels.id, createdAt: duels.createdAt, sender: duels.sender,
    positions: duelRuns.positions, result: duelRuns.result }).from(duelRuns)
    .innerJoin(duels, eq(duels.id, duelRuns.duel)).where(eq(duelRuns.player, player)).orderBy(desc(duels.createdAt), asc(duels.id));
  const visible = new Map((await listDuels(tx, player)).map(d => [d.id, d.challenge]));
  const myDuels = [];
  for (const { id, createdAt, sender, positions, result } of runs) {
    const challenge = visible.get(id);
    const rounds = challenge ? (await viewDuel(tx, player, id)).game?.rounds : undefined;
    myDuels.push({
      id, createdAt, sentByMe: sender === player, positions, result,
      deckName: challenge?.name, opponent: challenge?.opponent, length: challenge?.length,
      rounds: rounds?.map(({ song: { title, artist, year }, mine }) => ({ title, artist, year, ...mine })),
    });
  }

  // Rooms opened with this profile. The stored state also holds credentials, unplayed songs and the
  // deck owner's memories, so only the rules and the teams leave the server.
  const hosted = await tx.select({ id: rooms.id, state: rooms.state }).from(rooms)
    .where(eq(rooms.sponsor, player)).orderBy(asc(rooms.id));
  const ownIds = new Set(own.map(d => d.id));
  const myRooms = hosted.map(({ id, state }) => ({
    id, rules: state.rules, round: state.round, deckName: ownIds.has(state.rules.deck) ? state.deckName : undefined,
    status: state.game?.status ?? "lobby",
    teams: (state.game?.teams ?? state.members).map(team => ({
      name: team.name, color: team.color,
      tokens: "tokens" in team ? team.tokens : undefined, cards: "cards" in team ? team.cards.length : undefined,
    })),
  }));

  const [mail] = await tx.select({ friends: players.mailFriends, duels: players.mailDuels }).from(players)
    .where(eq(players.id, player));

  const [preferences] = await tx.select({ settings: playerSettings.settings }).from(playerSettings)
    .where(eq(playerSettings.player, player));

  // The push address itself is a code of the push service, so only the registration times are listed.
  const devices = await tx.select({ registeredAt: pushSubscriptions.createdAt }).from(pushSubscriptions)
    .where(eq(pushSubscriptions.player, player)).orderBy(asc(pushSubscriptions.createdAt));

  // The stored refresh token is a credential, so only the fact of the link leaves the server.
  const [spotify] = await tx.select({ account: playerSpotify.spotifyUser, linkedAt: playerSpotify.createdAt }).from(playerSpotify)
    .where(eq(playerSpotify.player, player));

  return {
    exportedAt: new Date().toISOString(),
    profile,
    emailNotifications: mail,
    spotify: spotify ?? null,
    settings: preferences?.settings ?? null,
    history: (await allResults(tx, player)).map(withoutHiddenRounds),
    sessions,
    pushDevices: devices,
    presets: saved,
    decks: ownDecks,
    friends: { friends: names(relations.friends), incoming: names(relations.incoming), outgoing: names(relations.outgoing),
      blocked: names(relations.blocked), hasInviteLink: !!invite },
    duels: myDuels,
    rooms: myRooms,
  };
}
