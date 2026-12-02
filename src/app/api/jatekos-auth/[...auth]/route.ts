import type { NextRequest } from "next/server";
import { eq, and } from "drizzle-orm";
import { db } from "@/db";
import { playerAccounts } from "@/db/schema";
import { gameAuth, googleConfigured } from "@/lib/server/gameAuth";
import { playerMailConfigured } from "@/lib/server/playerMail";

const getPaths = new Set(["verify-email", "reset-password", "callback/google"]);
const postPaths = new Set(["sign-up/email", "sign-in/email", "request-password-reset",
  "reset-password", "sign-in/social", "change-email", "change-password", "sign-out", "revoke-sessions", "delete-user"]);
const mailPaths = new Set(["sign-up/email", "request-password-reset", "change-email"]);

async function handle(request: NextRequest) {
  const path = request.nextUrl.pathname.slice("/api/jatekos-auth/".length);
  const paths = request.method === "GET" ? getPaths : postPaths;
  if (!paths.has(path) && !(request.method === "GET" && /^reset-password\/[\w-]+$/.test(path))) {
    return Response.json({ code: "NOT_FOUND" }, { status: 404 });
  }
  if ((path === "sign-in/social" || path === "callback/google") && !googleConfigured()) {
    return Response.json({ code: "NOT_FOUND" }, { status: 404 });
  }
  const auth = gameAuth();
  if (!auth || (mailPaths.has(path) && !playerMailConfigured())) {
    return Response.json({ code: "AUTH_UNAVAILABLE" }, { status: 503 });
  }
  if (path === "delete-user") {
    const body = await request.clone().json().catch(() => null);
    // Accounts that only sign in with Google have no password: they rely on a fresh sign-in instead.
    const session = await auth.api.getSession({ headers: request.headers }).catch(() => null);
    const [credential] = session ? await db.select({ id: playerAccounts.id }).from(playerAccounts)
      .where(and(eq(playerAccounts.userId, session.user.id), eq(playerAccounts.providerId, "credential"))).limit(1) : [];
    if (credential && (typeof body?.password !== "string" || !body.password)) {
      return Response.json({ code: "INVALID_PASSWORD" }, { status: 400 });
    }
  }
  return auth.handler(request);
}

export const GET = handle;
export const POST = handle;
