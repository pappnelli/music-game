import { eq } from "drizzle-orm";
import { db, type Transaction } from "@/db";
import { admins } from "@/db/schema";
import { gameAuth } from "./gameAuth";
import { msg, translate } from "@/lib/i18n/core";
import { requestLocale } from "@/lib/i18n/server";

/**
 * Administrators are ordinary player profiles with a confirmed e-mail address; there is no separate
 * password or sign-in page. The addresses listed in ADMIN_EMAILS (comma separated) are the head
 * administrators: nothing in the app can take their role or delete their profile. Everyone else
 * gets and loses the role at /backstage/admins, stored in the `admins` table.
 */
export function isHeadAdminEmail(email: string) {
  return (process.env.ADMIN_EMAILS ?? "").split(",").some(entry => entry.trim().toLowerCase() === email.toLowerCase());
}

/** For a profile whose address is already known to be confirmed. */
export async function hasAdminRole(conn: typeof db | Transaction, player: string, email: string) {
  if (isHeadAdminEmail(email)) return true;
  // A savepoint inside a caller's transaction: a failing lookup means "not an admin" and nothing more.
  return conn.transaction(async tx => (await tx.select().from(admins).where(eq(admins.player, player))).length > 0)
    .catch(error => { console.error("Admin lookup failed", error); return false; });
}

export async function isAdmin(headers: Headers) {
  const result = await gameAuth()?.api.getSession({ headers }).catch(() => null);
  return !!result?.user.emailVerified && hasAdminRole(db, result.user.id, result.user.email);
}

/** The guard of every /api/backstage route: null when the request may continue. */
export async function refuseNonAdmin(request: Request): Promise<Response | null> {
  const refuse = (status: number, message: string) => Response.json({ error: translate(requestLocale(request), message) }, { status });
  // A signed-in cookie travels with cross-site requests too, so changes must come from this app.
  if (request.method !== "GET") {
    const origin = process.env.PLAYER_APP_URL && new URL(process.env.PLAYER_APP_URL).origin;
    if (!origin || request.headers.get("origin") !== origin) return refuse(403, msg("Érvénytelen kérés."));
  }
  if (!await isAdmin(request.headers)) return refuse(401, msg("Ehhez az admin profiloddal kell belépned."));
  return null;
}
