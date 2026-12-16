import { asc, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { songReports, songs } from "@/db/schema";
import { refuseNonAdmin } from "@/lib/server/admin";
import { reviewDecision, sameRecording } from "@/lib/songReports";
import { msg, translate } from "@/lib/i18n/core";
import { requestLocale } from "@/lib/i18n/server";

export async function GET(request: NextRequest) {
  const refused = await refuseNonAdmin(request);
  if (refused) return refused;
  const reports = await db.select({
    id: songReports.id, songId: songReports.songId, kind: songReports.kind, reason: songReports.reason,
    heardYear: songReports.heardYear, heardSpotifyId: songReports.heardSpotifyId, recording: songReports.recording,
    current: { title: songs.title, artist: songs.artist, year: songs.year, album: songs.album, spotifyId: songs.spotifyId, genres: songs.genres },
  }).from(songReports).leftJoin(songs, eq(songs.id, songReports.songId))
    .where(eq(songReports.status, "pending")).orderBy(asc(songReports.createdAt)).limit(100);
  return Response.json(reports);
}

export async function PATCH(request: NextRequest) {
  const refused = await refuseNonAdmin(request);
  if (refused) return refused;
  const decision = reviewDecision.safeParse(await request.json().catch(() => null));
  if (!decision.success) return Response.json({ error: translate(requestLocale(request), msg("Ellenőrizd a javítás adatait.")) }, { status: 400 });
  const data = decision.data;
  return db.transaction(async (tx) => {
    const [report] = await tx.select().from(songReports).where(eq(songReports.id, data.id)).for("update");
    if (!report || report.status !== "pending")
      return Response.json({ error: translate(requestLocale(request), msg("Ezt a jelzést már feldolgozták.")) }, { status: 409 });
    if (data.action === "approve") {
      const [song] = await tx.select().from(songs).where(eq(songs.id, report.songId)).for("update");
      if (!song || !sameRecording(song, report.recording))
        return Response.json({ error: translate(requestLocale(request), msg("A felvétel adatai időközben megváltoztak. Ellenőrizd a daltárat.")) }, { status: 409 });
      if (report.kind === "recording" && !data.spotifyId)
        return Response.json({ error: translate(requestLocale(request), msg("Add meg a megfelelő Spotify-felvétel azonosítóját.")) }, { status: 400 });
      const update = report.kind === "year" ? { year: data.year } : {
        year: data.year, title: data.title, artist: data.artist, album: data.album || null, spotifyId: data.spotifyId,
      };
      if (sameRecording(song, { ...song, ...update }))
        return Response.json({ error: translate(requestLocale(request), msg("A jóváhagyáshoz módosítsd a hibás adatot.")) }, { status: 400 });
      await tx.update(songs).set(update).where(eq(songs.id, report.songId));
    }
    await tx.update(songReports).set({ status: data.action === "approve" ? "approved" : "dismissed" })
      .where(eq(songReports.id, report.id));
    return Response.json({ ok: true });
  });
}
