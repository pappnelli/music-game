import { gameAuth } from "./gameAuth";
import { msg, translate } from "@/lib/i18n/core";
import { requestLocale } from "@/lib/i18n/server";

/**
 * Administrators are ordinary player profiles whose confirmed e-mail address is listed in
 * ADMIN_EMAILS (comma separated). There is no separate password or sign-in page, and nothing in
 * the app can grant the role.
 */
export function isAdminEmail(email: string) {
  return (process.env.ADMIN_EMAILS ?? "").split(",").some(entry => entry.trim().toLowerCase() === email.toLowerCase());
}

export async function isAdmin(headers: Headers) {
  const result = await gameAuth()?.api.getSession({ headers }).catch(() => null);
  return !!result?.user.emailVerified && isAdminEmail(result.user.email);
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
