import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { songs } from "@/db/schema";
import { refuseNonAdmin } from "@/lib/server/admin";
import { SongInput, validateSongInput } from "@/lib/backstageSongValidation";
import { msg, translate } from "@/lib/i18n/core";
import { requestLocale, requestT } from "@/lib/i18n/server";

interface RouteContext {
  params: Promise<{ id: string }>;
}

/** PATCH /api/backstage/songs/[id] — full replace of the editable fields (the editor form always
 * sends the whole record, so partial-merge semantics aren't needed here). */
export async function PATCH(request: NextRequest, { params }: RouteContext) {
  const refused = await refuseNonAdmin(request);
  if (refused) return refused;

  const { id } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: translate(requestLocale(request), msg("Érvénytelen kéréstartalom.")) }, { status: 400 });
  }

  try {
    // Recordings that are only on personal lists have no genre; fixing their year must not need one.
    const [stored] = await db.select({ genres: songs.genres }).from(songs).where(eq(songs.id, id));
    if (!stored) return NextResponse.json({ error: translate(requestLocale(request), msg("A dal nem található.")) }, { status: 404 });
    const { errors, fields, value } = validateSongInput((body ?? {}) as SongInput, requestT(request), { allowNoGenres: !stored.genres?.length });
    if (errors.length > 0) {
      return NextResponse.json({ error: errors.join(" "), fields }, { status: 400 });
    }
    const [row] = await db.update(songs).set(value).where(eq(songs.id, id)).returning();
    if (!row) {
      return NextResponse.json({ error: translate(requestLocale(request), msg("A dal nem található.")) }, { status: 404 });
    }
    return NextResponse.json(row);
  } catch (error) {
    console.error(`Failed to update song ${id}:`, error);
    return NextResponse.json({ error: translate(requestLocale(request), msg("Nem sikerült módosítani a dalt.")) }, { status: 500 });
  }
}

/** DELETE /api/backstage/songs/[id] */
export async function DELETE(request: NextRequest, { params }: RouteContext) {
  const refused = await refuseNonAdmin(request);
  if (refused) return refused;

  const { id } = await params;

  try {
    const [row] = await db.delete(songs).where(eq(songs.id, id)).returning();
    if (!row) {
      return NextResponse.json({ error: translate(requestLocale(request), msg("A dal nem található.")) }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error(`Failed to delete song ${id}:`, error);
    return NextResponse.json({ error: translate(requestLocale(request), msg("Nem sikerült törölni a dalt.")) }, { status: 500 });
  }
}
