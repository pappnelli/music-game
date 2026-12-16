import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import type { Transaction } from "@/db";
import { gameAuth } from "./gameAuth";
import { playerSessions } from "@/db/schema";
import { msg, translate } from "@/lib/i18n/core";
import { en } from "@/lib/i18n/en";
import { requestLocale } from "@/lib/i18n/server";

export function hasPlayerSession(request: NextRequest) {
  return request.cookies.has("mg_auth.session_token") || request.cookies.has("__Secure-mg_auth.session_token");
}
export const deviceCookie = "mg_device";
export const invitePrefix = "mg_invite_";
export function secret() { return randomBytes(32).toString("hex"); }
export function digest(value: string) { return createHash("sha256").update(value).digest("hex"); }

export class PlayerError extends Error {
  /** `field` names the input the message belongs to, so the form can show it there. */
  constructor(public status: number, message: string, public field?: string) { super(message); }
}

/** Every wrong value with its own reason, keyed by the input's path ("profile.name" becomes "name"). */
function fieldErrors(error: ZodError) {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const path = issue.path.join(".") || "form";
    // Only messages written for players (they are in the dictionary) are shown as they are.
    fields[path] ??= Object.hasOwn(en, issue.message) ? issue.message : msg("Hibás vagy hiányzó érték.");
  }
  return fields;
}

const takenValues: Record<string, [field: string, message: string]> = {
  player_handle: ["handle", msg("Ez az azonosító már foglalt.")],
};
export function missing(): never { throw new PlayerError(404, msg("A lista vagy a mentés nem érhető el.")); }
export function requirePlayer(id: string | null): string {
  if (!id) throw new PlayerError(401, msg("Jelentkezz be a játékprofilodba."));
  return id;
}
const requestSessions = new WeakMap<NextRequest, Promise<string | null>>();
/** The session cookie as better-auth renewed it while reading it, to go back with the response. */
const renewedCookies = new WeakMap<NextRequest, string[]>();

export function verifiedSessionId(request: NextRequest) {
  let session = requestSessions.get(request);
  if (!session) {
    const auth = hasPlayerSession(request) ? gameAuth() : null;
    session = auth ? auth.api.getSession({ headers: request.headers, returnHeaders: true }).then(({ headers, response }) => {
      renewedCookies.set(request, headers?.getSetCookie() ?? []);
      return response?.user.emailVerified ? response.session.id : null;
    }) : Promise.resolve(null);
    requestSessions.set(request, session);
  }
  return session;
}

export async function playerSession(tx: Transaction, request: NextRequest) {
  const id = await verifiedSessionId(request);
  if (!id) return null;
  const [row] = await tx.select({ player: playerSessions.userId, id: playerSessions.id })
    .from(playerSessions).where(and(eq(playerSessions.id, id), gt(playerSessions.expiresAt, new Date()))).for("share");
  return row ?? null;
}

export async function identity(tx: Transaction, request: NextRequest) {
  return (await playerSession(tx, request))?.player ?? null;
}

export function cookieOptions() {
  return { httpOnly: true, secure: new URL(process.env.PLAYER_APP_URL!).protocol === "https:",
    sameSite: "lax" as const, path: "/", maxAge: 30 * 86400 };
}
export function reply(value: unknown) {
  return NextResponse.json(value, { headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
}
export async function playerRequest(request: NextRequest, handler: () => Promise<NextResponse>) {
  try {
    if (process.env.ENABLE_PLAYER_PROFILES === "false") missing();
    if (request.method !== "GET") {
      const origin = process.env.PLAYER_APP_URL && new URL(process.env.PLAYER_APP_URL).origin;
      if (!origin) throw new PlayerError(503, msg("A játékprofil még nincs beállítva."));
      if (request.headers.get("origin") !== origin || !request.headers.get("content-type")?.startsWith("application/json"))
        throw new PlayerError(403, msg("Érvénytelen kérés."));
    }
    await verifiedSessionId(request);
    const response = await handler();
    for (const cookie of renewedCookies.get(request) ?? []) response.headers.append("Set-Cookie", cookie);
    return response;
  } catch (error) {
    const conflict = error instanceof Error ? [error, error.cause].find((e): e is Error & { code: string; constraint_name?: string; constraint?: string } =>
      typeof e === "object" && e !== null && "code" in e && e.code === "23505") : undefined;
    const taken = conflict && takenValues[conflict.constraint_name ?? conflict.constraint ?? ""];
    const fields = error instanceof ZodError ? fieldErrors(error)
      : error instanceof PlayerError && error.field ? { [error.field]: error.message }
      : taken ? { [taken[0]]: taken[1] } : undefined;
    const [status, message] = error instanceof PlayerError ? [error.status, error.message]
      : conflict ? [409, taken?.[1] ?? msg("Ez már létezik.")]
      : error instanceof ZodError ? [400, Object.values(fields!)[0]]
      : error instanceof SyntaxError ? [400, msg("Ellenőrizd a megadott adatokat.")]
      : [503, msg("A szolgáltatás most nem érhető el. Próbáld újra.")];
    if (status === 503 && !(error instanceof PlayerError)) console.error("Player request failed", error);
    const locale = requestLocale(request);
    return NextResponse.json({ error: translate(locale, String(message)),
      fields: fields && Object.fromEntries(Object.entries(fields).map(([key, value]) => [key.replace(/^(profile|content|rules)\./, ""), translate(locale, value)])) },
      { status: Number(status), headers: { "Cache-Control": "private, no-store" } });
  }
}
