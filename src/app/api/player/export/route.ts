import { NextRequest } from "next/server";
import { db } from "@/db";
import { exportFileName } from "@/lib/playerTypes";
import { exportPlayer } from "@/lib/server/playerExport";
import { identity, playerRequest, reply, requirePlayer } from "@/lib/server/playerRequest";

// POST, so the same-origin and JSON checks of every other player mutation apply.
export function POST(request: NextRequest) {
  return playerRequest(request, async () => {
    const data = await db.transaction(async tx => exportPlayer(tx, requirePlayer(await identity(tx, request))));
    const response = reply(data);
    response.headers.set("Content-Disposition", `attachment; filename="${exportFileName}"`);
    return response;
  });
}
