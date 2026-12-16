import { randomUUID } from "node:crypto";
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { after } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { players, playerAccounts, playerAuthRates, playerSessions, playerVerifications } from "@/db/schema";
import { profileSchema } from "@/lib/playerTypes";
import { handleBase, handleProblem } from "@/lib/handle";
import { localeCookie, msg, pickLocale, translate } from "@/lib/i18n/core";
import { isHeadAdminEmail } from "./admin";
import { keepOpponentResults } from "./playerHistory";
import { sendPlayerMail } from "./playerMail";

function mail(email: string, url: string, subject: string, english: string, request?: Request) {
  const language = request?.headers.get("cookie")?.match(new RegExp(`(?:^|; *)${localeCookie}=(hu|en)(?:;|$)`))?.[1];
  const locale = pickLocale(language, request?.headers.get("accept-language"));
  after(async () => {
    try {
      await sendPlayerMail(email, `Music Game · ${locale === "en" ? english : subject}`,
        `${translate(locale, msg("A folytatáshoz nyisd meg ezt a hivatkozást:"))}\n\n${url}`);
    } catch {
      console.warn("A player account e-mail could not be sent.");
    }
  });
}

/** Google is optional: the button and the endpoints exist only when both values are set. */
export function googleConfigured() {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

/** Turns the Google display name into one the profile rules accept (2–32 letters, digits, space, - or _). */
export function playerNameFrom(name: string | undefined, email: string | undefined) {
  for (const raw of [name, email?.split("@")[0]]) {
    const clean = (raw ?? "").replace(/[^\p{L}\p{N} _-]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 32).trim();
    if (clean.length >= 2) return clean;
  }
  return "Játékos";
}

const noTokens = { accessToken: null, refreshToken: null, idToken: null };

/** Names may repeat; the public handle is what stays unique. The player can change this suggestion later. */
async function freeHandle(name: string) {
  const base = handleBase(name);
  for (let n = 1; n <= 30; n++) {
    const handle = n === 1 ? base : base + n;
    if (handleProblem(handle)) continue;
    const [taken] = await db.select({ id: players.id }).from(players).where(eq(players.handle, handle)).limit(1);
    if (!taken) return handle;
  }
  return `${base.slice(0, 11)}.${randomUUID().slice(0, 8)}`;
}

function createGameAuth(baseURL: string, secret: string) {
  return betterAuth({
    appName: "Music Game",
    baseURL,
    basePath: "/api/jatekos-auth",
    secret,
    database: drizzleAdapter(db, {
      provider: "pg",
      transaction: true,
      schema: { user: players, session: playerSessions, account: playerAccounts,
        verification: playerVerifications, rateLimit: playerAuthRates },
    }),
    advanced: {
      cookiePrefix: "mg_auth",
      database: { generateId: () => randomUUID() },
      ipAddress: { ipAddressHeaders: [process.env.PLAYER_TRUSTED_IP_HEADER || "x-forwarded-for"] },
    },
    rateLimit: {
      enabled: true,
      storage: "database",
      window: 60,
      max: 30,
      customRules: {
        "/sign-in/email": { window: 60, max: 10 },
        "/request-password-reset": { window: 900, max: 5 },
        "/change-email": { window: 900, max: 5 },
      },
    },
    socialProviders: googleConfigured() ? {
      google: {
        clientId: process.env.GOOGLE_CLIENT_ID!,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
        // The profile picture is not used, so it is not stored.
        mapProfileToUser: async profile => ({ name: playerNameFrom(profile.name, profile.email), image: undefined }),
      },
    } : {},
    // Rolling: using the app pushes the end out again (at most once a day), so a player stays signed
    // in until they sign out. 400 days is the longest a browser keeps a cookie.
    session: {
      expiresIn: 400 * 86400,
      updateAge: 86400,
    },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 12,
      maxPasswordLength: 128,
      requireEmailVerification: true,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }, request) => mail(user.email, url, "Új jelszó beállítása", "Set a new password", request),
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      expiresIn: 1800,
      sendVerificationEmail: async ({ user, url }, request) => mail(user.email, url, "E-mail-cím megerősítése", "Confirm your email address", request),
    },
    user: {
      // Chosen by the server at sign-up, never taken from the request.
      additionalFields: { handle: { type: "string", required: false, input: false } },
      changeEmail: { enabled: true },
      deleteUser: {
        enabled: true,
        beforeDelete: async user => {
          if (user.emailVerified && isHeadAdminEmail(user.email))
            throw new APIError("FORBIDDEN", { code: "HEAD_ADMIN", message: "The head administrator cannot be deleted" });
          await db.transaction(tx => keepOpponentResults(tx, user.id));
        },
      },
    },
    databaseHooks: {
      // The app never calls Google on the player's behalf, so none of its tokens are kept.
      account: {
        create: { before: async account => ({ data: { ...account, ...noTokens } }) },
        update: { before: async account => ({ data: { ...account, ...noTokens } }) },
      },
      user: {
        create: {
          before: async user => {
            const name = profileSchema.shape.name.safeParse(user.name);
            if (!name.success) throw new APIError("BAD_REQUEST", { code: "INVALID_PLAYER_NAME", message: "Invalid player name" });
            return { data: { ...user, name: name.data, handle: await freeHandle(name.data) } };
          },
        },
      },
    },
  });
}

let auth: ReturnType<typeof createGameAuth> | undefined;
export function gameAuth() {
  const origin = process.env.PLAYER_APP_URL;
  const secret = process.env.PLAYER_AUTH_SECRET;
  if (!origin || !secret || secret.length < 32 || process.env.ENABLE_PLAYER_PROFILES === "false") return null;
  return auth ??= createGameAuth(new URL(origin).origin, secret);
}
