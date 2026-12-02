import fs from "node:fs";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import path from "node:path";
import * as XLSX from "xlsx";
import { db } from "../src/db";
import { songs, type NewSongRow } from "../src/db/schema";

interface RawExcelRow {
  year?: string | number;
  genres?: string | number;
  artist?: string | number;
  title?: string | number;
  album?: string | number;
  spotify_url?: string | number;
}

const BATCH_SIZE = 500;
const SOURCE_FILE = "hits-clean.xlsx";

function parseRows(rawRows: RawExcelRow[]): NewSongRow[] {
  return rawRows
    .filter(
      (row): row is RawExcelRow & { year: unknown; artist: unknown; title: unknown } =>
        row.year !== undefined && row.artist !== undefined && row.title !== undefined
    )
    .map((row) => {
      // Genre labels (Pop, HipHop, R&B, KPop, ...) are stored with their
      // display casing intact — no lowercasing, so the UI can render them
      // directly without a separate display-name lookup.
      let genres = ["Pop"];
      if (row.genres) {
        const parsed = String(row.genres)
          .split(",")
          .map((g) => g.trim())
          .filter((g) => g.length > 0);
        if (parsed.length > 0) genres = parsed;
      }

      const year = Number(row.year);
      return {
        id: randomUUID(),
        title: String(row.title).trim(),
        artist: String(row.artist).trim(),
        year,
        genres,
        album: row.album ? String(row.album).trim() : null,
        spotifyId: row.spotify_url ? String(row.spotify_url).trim() : null,
      };
    });
}

async function seed() {
  const filePath = path.join(process.cwd(), "data", SOURCE_FILE);
  const buffer = fs.readFileSync(filePath);
  const workbook = XLSX.read(buffer, { type: "buffer" });
  const worksheet = workbook.Sheets[workbook.SheetNames[0]];
  const rawRows = XLSX.utils.sheet_to_json<RawExcelRow>(worksheet, { raw: true });

  const rows = parseRows(rawRows);
  if (rows.length === 0) {
    console.log(`No valid rows found in ${SOURCE_FILE} — nothing to seed.`);
    return;
  }

  await db.transaction(async tx => {
    const existing = await tx.select().from(songs).for("update");
    const byRecording = new Map(existing.map(row => [recordingKey(row), row]));
    const additions: NewSongRow[] = [];
    const seen = new Set<string>();
    for (const row of rows) {
      const key = recordingKey(row);
      if (seen.has(key)) continue;
      seen.add(key);
      const old = byRecording.get(key);
      if (old) {
        await tx.update(songs).set({ ...row, id: old.id }).where(eq(songs.id, old.id));
      } else {
        additions.push(row);
      }
    }
    for (let i = 0; i < additions.length; i += BATCH_SIZE)
      await tx.insert(songs).values(additions.slice(i, i + BATCH_SIZE));
  });

  console.log(`Done. Seeded ${rows.length} songs from ${SOURCE_FILE}.`);
}

function recordingKey(row: NewSongRow) {
  const track = row.spotifyId?.match(/^(?:https:\/\/open\.spotify\.com\/track\/)?([a-zA-Z0-9]{22})(?:\?.*)?$/)?.[1];
  return track ? "track:" + track : JSON.stringify([row.artist, row.title, row.album ?? ""].map(s => s.trim().normalize("NFC").toLowerCase()));
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  });
