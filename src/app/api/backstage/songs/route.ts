import { randomUUID } from "node:crypto";
import { asc } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { songs } from "@/db/schema";
import { refuseNonAdmin } from "@/lib/server/admin";
import { SongInput, validateSongInput } from "@/lib/backstageSongValidation";
import { msg, translate } from "@/lib/i18n/core";
import { requestLocale, requestT } from "@/lib/i18n/server";

/** GET /api/backstage/songs — the full catalog, for the editor table (filtering/searching happens
 * client-side; ~1.5k rows is small enough that a second round trip per keystroke isn't worth it). */
export async function GET(request: NextRequest) {
  const refused = await refuseNonAdmin(request);
  if (refused) return refused;

  try {
    const rows = await db.select().from(songs).orderBy(asc(songs.year), asc(songs.artist));
    return NextResponse.json(rows);
  } catch (error) {
    console.error("Failed to load songs for the editor:", error);
    return NextResponse.json({ error: translate(requestLocale(request), msg("Nem sikerült betölteni a daltárat.")) }, { status: 500 });
  }
}

/** POST /api/backstage/songs — creates a new song row with a generated id. */
export async function POST(request: NextRequest) {
  const refused = await refuseNonAdmin(request);
  if (refused) return refused;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: translate(requestLocale(request), msg("Érvénytelen kéréstartalom.")) }, { status: 400 });
  }

  const { errors, fields, value } = validateSongInput((body ?? {}) as SongInput, requestT(request));
  if (errors.length > 0) {
    return NextResponse.json({ error: errors.join(" "), fields }, { status: 400 });
  }

  try {
    const id = randomUUID();
    const [row] = await db.insert(songs).values({ id, ...value }).returning();
    return NextResponse.json(row, { status: 201 });
  } catch (error) {
    console.error("Failed to create song:", error);
    return NextResponse.json({ error: translate(requestLocale(request), msg("Nem sikerült létrehozni a dalt.")) }, { status: 500 });
  }
}
