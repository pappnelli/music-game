import { and, asc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import type { Transaction } from "@/db";
import { admins, players } from "@/db/schema";
import type { AdminsView } from "@/lib/adminTypes";
import type { Friend } from "@/lib/friendTypes";
import { handleSchema } from "@/lib/handle";
import { msg } from "@/lib/i18n/core";
import { friendsEnabled, listFriends } from "./friends";
import { isHeadAdminEmail } from "./admin";
import { PlayerError } from "./playerRequest";

export async function listAdmins(tx: Transaction, me: string): Promise<AdminsView> {
  const columns = { id: players.id, name: players.name, handle: players.handle, avatar: players.avatar, icons: players.icons, email: players.email };
  const verified = await tx.select({ ...columns, granted: sql<boolean>`${admins.player} is not null` }).from(players)
    .leftJoin(admins, eq(admins.player, players.id)).where(eq(players.emailVerified, true)).orderBy(asc(players.name));
  // The addresses stay on the server: admins see each other the way friends do.
  const list = verified.filter(row => row.granted || isHeadAdminEmail(row.email))
    .map(({ id, name, handle, avatar, icons, email }) => ({ id, name, handle, avatar: avatar as Friend["avatar"], icons, head: isHeadAdminEmail(email) }))
    .sort((a, b) => Number(b.head) - Number(a.head));
  const taken = new Set(list.map(admin => admin.id));
  const friends = friendsEnabled() ? (await listFriends(tx, me)).friends.filter(friend => !taken.has(friend.id)) : [];
  return { me, admins: list, friends };
}

export const adminChange = z.discriminatedUnion("action", [
  z.object({ action: z.literal("add"), target: z.union([
    z.object({ email: z.string().trim().email().max(254).toLowerCase() }),
    z.object({ handle: handleSchema }),
    z.object({ id: z.uuid() }),
  ]) }),
  z.object({ action: z.literal("remove"), id: z.uuid() }),
]);

export async function changeAdmins(tx: Transaction, me: string, change: z.infer<typeof adminChange>) {
  if (change.action === "remove") {
    const [target] = await tx.select({ email: players.email }).from(players).where(eq(players.id, change.id));
    if (target && isHeadAdminEmail(target.email)) throw new PlayerError(403, msg("A főadmint nem lehet eltávolítani."));
    await tx.delete(admins).where(eq(admins.player, change.id));
    return;
  }
  const { target } = change;
  const match = "email" in target ? eq(players.email, target.email)
    : "handle" in target ? eq(players.handle, target.handle) : eq(players.id, target.id);
  const [player] = await tx.select({ id: players.id, email: players.email }).from(players)
    .where(and(match, eq(players.emailVerified, true)));
  if (!player) throw new PlayerError(404, "email" in target
    ? msg("Nincs megerősített profil ezzel az e-mail-címmel.") : msg("Nincs elérhető játékos ezzel az azonosítóval."), "target");
  if (isHeadAdminEmail(player.email)) return;
  await tx.insert(admins).values({ player: player.id, addedBy: me }).onConflictDoNothing();
}
