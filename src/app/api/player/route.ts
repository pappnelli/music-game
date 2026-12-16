import { NextRequest } from "next/server";
import { and, asc, eq, exists, inArray, notExists, or, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { deckMembers, decks, friendPairs, playerAccounts, players, presets, versions } from "@/db/schema";
import { presetSchema, profileSchema, type ShelfDeck } from "@/lib/playerTypes";
import { friendsEnabled, isFriendOf, pairWith } from "@/lib/server/friends";
import { hasAdminRole, isHeadAdminEmail } from "@/lib/server/admin";
import { deviceCookie, digest, hasPlayerSession, identity, invitePrefix, playerRequest, reply, requirePlayer, PlayerError } from "@/lib/server/playerRequest";
import { msg } from "@/lib/i18n/core";

export function GET(request: NextRequest) {
  return playerRequest(request, async () => {
    const grants = request.cookies.getAll().filter(c => c.name.startsWith(invitePrefix));
    if (!hasPlayerSession(request) && !grants.length) return reply({ profile: null, presets: [], decks: [] });
    return db.transaction(async tx => {
      const id = await identity(tx, request);
      // Signed out, only the public lists (catalog, warm-up) are offered; an invite link still opens its own list.
      if (!id) return reply({ profile: null, presets: [], decks: [] });
      const [profile] = id ? await tx.select({ name: players.name, handle: players.handle, email: players.email, avatar: players.avatar, icons: players.icons, genres: players.genres, eras: players.eras,
        hasPassword: exists(tx.select().from(playerAccounts).where(and(eq(playerAccounts.userId, players.id), eq(playerAccounts.providerId, "credential")))).mapWith(Boolean) })
        .from(players).where(eq(players.id, id)) : [];
      const saved = id ? await tx.select({ name: presets.name, rules: presets.rules }).from(presets).where(eq(presets.player, id)) : [];
      const useFriends = friendsEnabled();
      const friendship = id && useFriends
        ? and(eq(decks.friendsShared, true), exists(tx.select().from(friendPairs).where(isFriendOf(id, decks.owner))))
        : undefined;
      const block = id && useFriends ? notExists(tx.select().from(friendPairs).where(and(pairWith(id, decks.owner),
        or(eq(friendPairs.firstBlocked, true), eq(friendPairs.secondBlocked, true))))) : undefined;
      const member = and(exists(tx.select().from(deckMembers).where(and(eq(deckMembers.deck, decks.id), eq(deckMembers.player, id)))), block);
      const allowed = or(eq(decks.owner, id), member, friendship,
        grants.length ? and(inArray(decks.invite, grants.map(c => digest(c.value))), block) : undefined);
      const rows = allowed ? await tx.select({ id: decks.id, ownerId: decks.owner, creator: players.name,
        friendsShared: decks.friendsShared, member: member!.mapWith(Boolean), friend: friendship?.mapWith(Boolean) ?? sql<boolean>`false`, content: versions.content }).from(decks)
        .innerJoin(players, eq(players.id, decks.owner))
        .innerJoin(versions, and(eq(versions.deck, decks.id), eq(versions.version, decks.version)))
        .where(allowed).orderBy(asc(players.name), asc(decks.id)) : [];
      const shelf: ShelfDeck[] = rows.map(d => ({
        id: d.id, ownerId: d.ownerId, creator: d.creator, friendsShared: useFriends && d.friendsShared,
        name: d.content.name, owner: d.ownerId === id, shelf: d.ownerId === id ? "own" : d.member ? "shared" : d.friend ? "friends" : "saved",
      }));
      return reply({ profile: profile ?? null, presets: saved, decks: shelf, admin: !!profile && await hasAdminRole(tx, id, profile.email), headAdmin: !!profile && isHeadAdminEmail(profile.email) });
    });
  });
}
export function POST(request: NextRequest) {
  return playerRequest(request, async () => {
    const body = await request.json();
    if (body.action === "clear-device") {
      const response = reply({ ok: true });
      for (const cookie of request.cookies.getAll())
        if (cookie.name === deviceCookie || cookie.name === "mg_player" || cookie.name.startsWith(invitePrefix)) {
          response.cookies.delete(cookie.name);
        }
      return response;
    }
    return db.transaction(async tx => {
      const id = await identity(tx, request);
      const res = reply({ ok: true });
      switch (body.action) {
        case "profile":
          await tx.update(players).set(profileSchema.parse(body.profile)).where(eq(players.id, requirePlayer(id)));
          break;
        case "preset": {
          const name = z.string().trim().min(1).max(80).parse(body.name);
          const rules = presetSchema.parse(body.rules);
          await tx.insert(presets).values({ player: requirePlayer(id), name, rules })
            .onConflictDoUpdate({ target: [presets.player, presets.name], set: { rules } });
          break;
        }
        default: throw new PlayerError(400, msg("Ismeretlen művelet."));
      }
      return res;
    });
  });
}
