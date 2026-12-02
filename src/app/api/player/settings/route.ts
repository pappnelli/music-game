import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { playerSettings } from "@/db/schema";
import { profileSettingsSchema, type ProfileSettingsReply } from "@/lib/settingsSchema";
import { identity, playerRequest, reply, requirePlayer, hasPlayerSession } from "@/lib/server/playerRequest";

const guest: ProfileSettingsReply = { player: null, settings: null };

export function GET(request: NextRequest) {
  return playerRequest(request, async () => {
    // Every page asks this; a visitor without a session never reaches the database.
    if (!hasPlayerSession(request)) return reply(guest);
    return db.transaction(async tx => {
      const player = await identity(tx, request);
      if (!player) return reply(guest);
      const [row] = await tx.select({ settings: playerSettings.settings }).from(playerSettings)
        .where(eq(playerSettings.player, player));
      // A row that no longer matches the schema counts as nothing saved; the device then overwrites it.
      const saved = profileSettingsSchema.safeParse(row?.settings);
      return reply({ player, settings: saved.success ? saved.data : null } satisfies ProfileSettingsReply);
    });
  });
}

export function POST(request: NextRequest) {
  return playerRequest(request, async () => {
    const body = z.object({ player: z.uuid(), settings: profileSettingsSchema }).parse(await request.json());
    return db.transaction(async tx => {
      const player = requirePlayer(await identity(tx, request));
      // Another tab may have switched profiles since these settings were chosen.
      if (body.player !== player) return reply({ ok: false });
      await tx.insert(playerSettings).values({ player, settings: body.settings })
        .onConflictDoUpdate({ target: playerSettings.player, set: { settings: body.settings } });
      return reply({ ok: true });
    });
  });
}
