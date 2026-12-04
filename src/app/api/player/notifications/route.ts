import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { players } from "@/db/schema";
import type { PlayerNotifications } from "@/lib/notificationTypes";
import { duelsEnabled, friendsEnabled, listFriends } from "@/lib/server/friends";
import { listDuels } from "@/lib/server/musicDuel";
import { identity, playerRequest, reply, hasPlayerSession } from "@/lib/server/playerRequest";
import { requestLocale } from "@/lib/i18n/server";

const signedOut: PlayerNotifications = { profile: null, friendRequests: 0, duels: 0 };

// Lightweight badge source for the app shell: who is signed in, how many friend requests wait
// for an answer and how many duels still need this player's tips. Signed-out visitors (or a
// disabled profile feature) get zeros without touching the database.
export function GET(request: NextRequest) {
  if (process.env.ENABLE_PLAYER_PROFILES === "false" || !hasPlayerSession(request)) return reply(signedOut);
  return playerRequest(request, () => db.transaction(async tx => {
    const id = await identity(tx, request);
    if (!id) return reply(signedOut);
    const [profile] = await tx.select({ name: players.name, avatar: players.avatar, icons: players.icons, locale: players.locale }).from(players).where(eq(players.id, id));
    if (!profile) return reply(signedOut);
    // E-mails go out in the language this player last used.
    const locale = requestLocale(request);
    if (profile.locale !== locale) await tx.update(players).set({ locale }).where(eq(players.id, id));
    const friendRequests = friendsEnabled() ? (await listFriends(tx, id)).incoming.length : 0;
    const duels = duelsEnabled() ? (await listDuels(tx, id)).filter(duel => !duel.result && duel.challenge).length : 0;
    const avatar = profile.avatar as NonNullable<PlayerNotifications["profile"]>["avatar"];
    return reply({ profile: { name: profile.name, avatar, icons: profile.icons as NonNullable<PlayerNotifications["profile"]>["icons"] }, friendRequests, duels } satisfies PlayerNotifications);
  }));
}
