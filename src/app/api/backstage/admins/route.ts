import type { NextRequest } from "next/server";
import { db } from "@/db";
import { refuseNonAdmin } from "@/lib/server/admin";
import { adminChange, changeAdmins, listAdmins } from "@/lib/server/admins";
import { identity, playerRequest, reply, requirePlayer } from "@/lib/server/playerRequest";

export async function GET(request: NextRequest) {
  return await refuseNonAdmin(request) ?? playerRequest(request, () =>
    db.transaction(async tx => reply(await listAdmins(tx, requirePlayer(await identity(tx, request))))));
}

export async function POST(request: NextRequest) {
  return await refuseNonAdmin(request) ?? playerRequest(request, async () => {
    const change = adminChange.parse(await request.json());
    return db.transaction(async tx => {
      const me = requirePlayer(await identity(tx, request));
      await changeAdmins(tx, me, change);
      // Someone who just gave up their own role may no longer read the list.
      return reply(change.action === "remove" && change.id === me ? { left: true } : await listAdmins(tx, me));
    });
  });
}
