import { eq } from "drizzle-orm";
import { after, type NextRequest } from "next/server";
import { db } from "@/db";
import { friendInvites } from "@/db/schema";
import { changeFriendship, changeRequest, friendsEnabled, listFriends, notifyFriend, sendFriendNotice, sendFriendRequest, sendRequest } from "@/lib/server/friends";
import { limit } from "@/lib/server/playerAuth";
import { digest, identity, playerRequest, PlayerError, reply, requirePlayer, secret } from "@/lib/server/playerRequest";
import { msg } from "@/lib/i18n/core";
import { pushToPlayer } from "@/lib/server/push";

function requireFriends() {
  if (!friendsEnabled()) throw new PlayerError(404, msg("A barátok funkció jelenleg nem érhető el."));
}

export function GET(request: NextRequest) {
  return playerRequest(request, async () => {
    requireFriends();
    return db.transaction(async tx => reply(await listFriends(tx, requirePlayer(await identity(tx, request)))));
  });
}

export function POST(request: NextRequest) {
  return playerRequest(request, async () => {
    requireFriends();
    const body = await request.json();
    if (body?.action === "send") {
      const player = await db.transaction(async tx => requirePlayer(await identity(tx, request)));
      await limit("friend:" + player, 10);
      const { target } = sendRequest.parse(body);
      const result = await db.transaction(async tx => sendFriendRequest(tx, requirePlayer(await identity(tx, request)), target));
      const recipient = result.recipient;
      if (recipient) after(async () => {
        const delivery = result.delivery;
        if (delivery) {
          const message = await db.transaction(tx => notifyFriend(recipient, delivery.sender, tx));
          if (message) await sendFriendNotice(message);
        }
        await pushToPlayer(recipient);
      });
      return reply({ status: "email" in target ? "received" : result.status });
    }
    return db.transaction(async tx => {
      const player = requirePlayer(await identity(tx, request));
      if (body?.action === "invite") {
        const token = secret();
        await tx.insert(friendInvites).values({ player, digest: digest(token) })
          .onConflictDoUpdate({ target: friendInvites.player, set: { digest: digest(token) } });
        return reply({ token });
      }
      if (body?.action === "revokeInvite") {
        await tx.delete(friendInvites).where(eq(friendInvites.player, player));
      } else {
        await changeFriendship(tx, player, changeRequest.parse(body));
      }
      return reply({ ok: true });
    });
  });
}
