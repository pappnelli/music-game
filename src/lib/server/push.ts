import { and, desc, eq, gt, inArray, isNotNull, notInArray } from "drizzle-orm";
import { db, type Transaction } from "@/db";
import { playerSessions, pushSubscriptions } from "@/db/schema";
import { sendPush, vapidKeys } from "./webPush";

/** Enough for a person's devices; the oldest registrations make room for new ones. */
const perPlayer = 10;

export async function saveSubscription(tx: Transaction, player: string, session: string, endpoint: string) {
  await tx.insert(pushSubscriptions).values({ endpoint, player, session })
    .onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: { player, session, createdAt: new Date() } });
  const keep = tx.select({ endpoint: pushSubscriptions.endpoint }).from(pushSubscriptions)
    .where(eq(pushSubscriptions.player, player)).orderBy(desc(pushSubscriptions.createdAt)).limit(perPlayer);
  await tx.delete(pushSubscriptions).where(and(eq(pushSubscriptions.player, player), notInArray(pushSubscriptions.endpoint, keep)));
}

/**
 * Wakes the player's devices. Subscriptions belong to a sign-in: signing out, account recovery and
 * account deletion remove them, and an expired sign-in is skipped. Never fails the caller's action.
 */
export async function pushToPlayer(player: string) {
  const keys = vapidKeys();
  if (!keys) return;
  try {
    const rows = await db.select({ endpoint: pushSubscriptions.endpoint }).from(pushSubscriptions)
      .innerJoin(playerSessions, eq(playerSessions.id, pushSubscriptions.session))
      .where(and(eq(pushSubscriptions.player, player), isNotNull(playerSessions.token), gt(playerSessions.expiresAt, new Date())));
    const results = await Promise.all(rows.map(async ({ endpoint }) => ({ endpoint, state: await sendPush(endpoint, keys) })));
    const gone = results.filter(r => r.state === "gone").map(r => r.endpoint);
    if (gone.length) await db.delete(pushSubscriptions).where(inArray(pushSubscriptions.endpoint, gone));
  } catch {
    console.warn("A push notification could not be sent.");
  }
}
