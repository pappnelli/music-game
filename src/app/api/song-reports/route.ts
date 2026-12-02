import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { songReports, songs } from "@/db/schema";
import { reportSubmission, spotifyTrackId } from "@/lib/songReports";
import { msg, translate } from "@/lib/i18n/core";
import { requestLocale } from "@/lib/i18n/server";

export async function POST(request: Request) {
  const data = reportSubmission.safeParse(await request.json().catch(() => null));
  if (!data.success) return Response.json({ error: translate(requestLocale(request), msg("Válaszd ki a hiba típusát és add meg az indoklást.")) }, { status: 400 });
  const report = { ...data.data, heardSpotifyId: spotifyTrackId(data.data.heardSpotifyId) };
  try {
    const [song] = await db.select().from(songs).where(eq(songs.id, report.songId));
    if (!song) return Response.json({ error: translate(requestLocale(request), msg("Ez a felvétel már nem található a daltárban.")) }, { status: 404 });
    const recording = { title: song.title, artist: song.artist, album: song.album, year: song.year, spotifyId: song.spotifyId };
    await db.insert(songReports).values({ ...report, recording }).onConflictDoNothing({
      target: [songReports.songId, songReports.kind, songReports.reason],
      where: sql`${songReports.status} = 'pending'`,
    });
    return Response.json({ ok: true }, { status: 201 });
  } catch (error) {
    console.error("Song report submission failed", error);
    return Response.json({ error: translate(requestLocale(request), msg("Most nem sikerült elküldeni a jelzést. Próbáld újra.")) }, { status: 503 });
  }
}
