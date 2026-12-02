import type { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { PlayerError, reply, verifiedSessionId } from "./playerRequest";
import { roomCookie } from "./partyRoom";
import { msg, translate } from "@/lib/i18n/core";
import { requestLocale } from "@/lib/i18n/server";

export async function roomRequest(request: NextRequest, handler: () => Promise<NextResponse>) {
  try {
    if (process.env.ENABLE_PARTY_ROOMS === "false") throw new PlayerError(404, "A Buliszoba ki van kapcsolva.");
    if (request.method === "POST") {
      const origin = request.headers.get("origin");
      if (!origin || !URL.canParse(origin) || new URL(origin).host !== request.headers.get("host")
        || request.headers.get("content-type")?.split(";")[0] !== "application/json")
        throw new PlayerError(403, msg("Érvénytelen kérés."));
    }
    await verifiedSessionId(request);
    return await handler();
  } catch (e) {
    const error = e instanceof PlayerError ? e : e instanceof ZodError || e instanceof SyntaxError
      ? new PlayerError(400, msg("Ellenőrizd a megadott adatokat."))
      : new PlayerError(503, msg("A szoba átmenetileg nem érhető el."));
    const response = reply({ error: translate(requestLocale(request), error.message) });
    return new Response(response.body, { status: error.status, headers: response.headers });
  }
}

export function setSeat(response: NextResponse, request: NextRequest, id: string, credential: string) {
  response.cookies.set(roomCookie, credential, { path: "/api/rooms/" + id, maxAge: 30 * 86400,
    httpOnly: true, sameSite: "strict", secure: request.headers.get("origin")?.startsWith("https://") });
  return response;
}
