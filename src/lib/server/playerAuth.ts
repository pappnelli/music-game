import { sql } from "drizzle-orm";
import { db } from "@/db";
import { playerLimits } from "@/db/schema";
import { msg } from "@/lib/i18n/core";
import { digest, PlayerError } from "./playerRequest";

export async function limit(key: string, maximum: number) {
  const [row] = await db.insert(playerLimits).values({ key: digest(key), attempts: 1, until: new Date(Date.now() + 15 * 60_000) })
    .onConflictDoUpdate({ target: playerLimits.key, set: {
      attempts: sql`case when ${playerLimits.until} <= now() then 1 else ${playerLimits.attempts} + 1 end`,
      until: sql`case when ${playerLimits.until} <= now() then now() + interval '15 minutes' else ${playerLimits.until} end`,
    } }).returning();
  if (row.attempts > maximum) throw new PlayerError(429, msg("Túl sok próbálkozás. Próbáld újra 15 perc múlva."));
}
