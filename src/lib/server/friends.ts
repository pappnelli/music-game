import { and, asc, eq, or, sql, type SQLWrapper } from "drizzle-orm";
import { z } from "zod";
import type { Transaction } from "@/db";
import { friendInvites, friendPairs, players } from "@/db/schema";
import type { Friend, FriendsView } from "@/lib/friendTypes";
import { digest, PlayerError } from "./playerRequest";
import { handleSchema } from "@/lib/handle";
import { msg, translate, type Locale, type Params } from "@/lib/i18n/core";
import { playerMailConfigured, sendPlayerMail } from "./playerMail";

export const friendsEnabled = () => process.env.ENABLE_PLAYER_PROFILES !== "false"
  && process.env.ENABLE_FRIENDS !== "false";
export const duelsEnabled = () => friendsEnabled() && process.env.ENABLE_MUSIC_DUEL !== "false";

export function pairFilter(a: string, b: string) {
  const [first, second] = [a, b].sort();
  return and(eq(friendPairs.first, first), eq(friendPairs.second, second));
}
type Pair = typeof friendPairs.$inferSelect;
export const isBlocked = (pair?: Pair) => !!(pair?.firstBlocked || pair?.secondBlocked);

export async function friendPair(tx: Transaction, a: string, b: string) {
  const [pair] = await tx.select().from(friendPairs).where(pairFilter(a, b)).for("share");
  return pair;
}

export function pairWith(player: string, other: SQLWrapper) {
  return or(
    and(eq(friendPairs.first, player), eq(friendPairs.second, other)),
    and(eq(friendPairs.second, player), eq(friendPairs.first, other)),
  );
}

export function isFriendOf(player: string, other: SQLWrapper) {
  return and(eq(friendPairs.accepted, true), pairWith(player, other));
}

export async function listFriends(tx: Transaction, player: string): Promise<FriendsView> {
  const rows = await tx.select({ id: players.id, name: players.name, handle: players.handle, avatar: players.avatar, icons: players.icons, pair: friendPairs })
    .from(friendPairs).innerJoin(players, eq(players.id, sql`case when ${friendPairs.first} = ${player} then ${friendPairs.second} else ${friendPairs.first} end`))
    .where(or(eq(friendPairs.first, player), eq(friendPairs.second, player))).orderBy(asc(players.name));
  const view: FriendsView = { incoming: [], outgoing: [], friends: [], blocked: [] };
  for (const { id, name, handle, avatar, icons, pair } of rows) {
    const other = { id, name, handle, avatar: avatar as Friend["avatar"], icons };
    if (pair.first === player ? pair.firstBlocked : pair.secondBlocked) view.blocked.push(other);
    else if (isBlocked(pair)) continue;
    else if (pair.accepted) view.friends.push(other);
    else if (pair.requester === player) view.outgoing.push(other);
    else if (pair.requester) view.incoming.push(other);
  }
  return view;
}

export function unavailableFriend(): never {
  throw new PlayerError(404, msg("A játékos vagy a jelölés nem érhető el."));
}

function unknownHandle(): never {
  throw new PlayerError(404, msg("Nincs elérhető játékos ezzel az azonosítóval."), "target");
}

export const sendRequest = z.object({ action: z.literal("send"), target: z.union([
  z.object({ email: z.string().trim().email().max(254).toLowerCase() }),
  z.object({ handle: handleSchema }),
  z.object({ token: z.string().regex(/^[a-f0-9]{64}$/) }),
]) });

export async function sendFriendRequest(tx: Transaction, player: string, target: z.infer<typeof sendRequest>["target"]) {
  const columns = { id: players.id, wanted: players.mailFriends };
  const [other] = "token" in target
    ? await tx.select(columns).from(friendInvites)
      .innerJoin(players, eq(players.id, friendInvites.player)).where(and(eq(friendInvites.digest, digest(target.token)), eq(players.emailVerified, true))).for("share", { of: friendInvites })
    : await tx.select(columns).from(players)
      .where(and("handle" in target ? eq(players.handle, target.handle) : eq(players.email, target.email), eq(players.emailVerified, true)));
  // A handle is public, so a wrong one can be named. For e-mail addresses the answer never tells whether there is a profile.
  if (!other) {
    if ("handle" in target) unknownHandle();
    if ("token" in target) unavailableFriend();
    return { status: "received" } as const;
  }
  if (other.id === player) throw new PlayerError(400, msg("A saját profilodat nem jelölheted be."));
  const [first, second] = [player, other.id].sort();
  // The unique pair gives parallel requests in either direction one shared state.
  await tx.insert(friendPairs).values({ first, second }).onConflictDoNothing();
  const filter = pairFilter(player, other.id);
  const [pair] = await tx.select().from(friendPairs).where(filter).for("update");
  if (isBlocked(pair)) {
    if ("handle" in target) unknownHandle();
    if ("token" in target) unavailableFriend();
    return { status: "received" } as const;
  }
  if (pair.accepted) return { status: "friends" } as const;
  if (pair.requester === player) return { status: "outgoing" } as const;
  if (pair.requester) {
    await tx.update(friendPairs).set({ accepted: true }).where(filter);
    return { status: "friends" } as const;
  }
  const deliver = other.wanted && playerMailConfigured() && (!pair.mailSentAt || pair.mailSentAt.getTime() <= Date.now() - 86400_000);
  await tx.update(friendPairs).set({ requester: player, ...(deliver ? { mailSentAt: new Date() } : {}) }).where(filter);
  const [sender] = await tx.select({ name: players.name }).from(players).where(eq(players.id, player));
  const delivery = deliver ? { sender: sender.name } : undefined;
  return { status: "sent", delivery, recipient: other.id } as const;
}

export const changeRequest = z.object({
  action: z.enum(["accept", "withdraw", "decline", "remove", "block", "unblock"]),
  id: z.uuid(),
});

export async function changeFriendship(tx: Transaction, player: string, { action, id }: z.infer<typeof changeRequest>) {
  if (id === player) unavailableFriend();
  const filter = pairFilter(player, id);
  const [pair] = await tx.select().from(friendPairs).where(filter).for("update");
  if (!pair) unavailableFriend();
  const block = pair.first === player ? "firstBlocked" : "secondBlocked";
  if (action === "unblock") {
    if (!pair[block]) unavailableFriend();
    await tx.update(friendPairs).set({ [block]: false }).where(filter);
    return;
  }
  if (action === "block") {
    await tx.update(friendPairs).set({ [block]: true, requester: null, accepted: false }).where(filter);
    return;
  }
  if (isBlocked(pair)) unavailableFriend();
  if (!pair.requester) {
    if (["withdraw", "decline", "remove"].includes(action)) return;
    unavailableFriend();
  }
  if (action === "accept" && pair.requester !== player) {
    await tx.update(friendPairs).set({ accepted: true }).where(filter);
    return;
  }
  if ((action === "remove" && pair.accepted)
    || (!pair.accepted && ((action === "withdraw" && pair.requester === player)
      || (action === "decline" && pair.requester !== player)))) {
    await tx.update(friendPairs).set({ requester: null, accepted: false }).where(filter);
    return;
  }
  unavailableFriend();
}

export async function notifyFriend(player: string, sender: string, tx: Transaction) {
  const [recipient] = await tx.select({ email: players.email, locale: players.locale }).from(players)
    .where(and(eq(players.id, player), eq(players.emailVerified, true), eq(players.mailFriends, true)));
  return recipient ? { ...recipient, sender } : null;
}

export async function sendFriendNotice({ email, sender, locale }: { email: string; sender: string; locale: Locale }) {
  await sendNotice(email, locale, {
    subject: msg("Music Game · Új barátjelölés"),
    message: msg("{0} bejelölt a Music Game-ben. A jelölést a Barátok oldalon találod."),
    params: { "0": sender }, path: "/baratok", failure: "The friend request e-mail failed.",
  });
}

type Notice = { subject: string; message: string; params: Params; path: string; failure: string };

/** An optional notification in the recipient's language: a failing mail server never fails the action itself. */
export async function sendNotice(to: string, locale: Locale, { subject, message, params, path, failure }: Notice) {
  if (!playerMailConfigured()) return;
  try {
    const settings = new URL("/beallitasok?lap=ertesitesek", process.env.PLAYER_APP_URL).href;
    await sendPlayerMail(to, translate(locale, subject),
      `${translate(locale, message, params)}\n\n${new URL(path, process.env.PLAYER_APP_URL)}\n\n`
      + translate(locale, msg("Az e-mail-értesítéseket a Beállítások oldalon kapcsolhatod ki: {0}"), { "0": settings }));
  } catch {
    console.warn(failure);
  }
}
