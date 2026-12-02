/**
 * Creates a playlist for one profile from every playable song that carries a mark, by default "B":
 *   npx dotenv -e .env.local -- tsx scripts/create-playlist-from-mark.ts @handle
 * Running it again does nothing while that profile already has a list with the same name.
 */
import { eq } from "drizzle-orm";
import { db } from "../src/db";
import { decks, players, songs, versions } from "../src/db/schema";
import { hasAudio } from "../src/lib/deckImport";
import { normalizeHandle } from "../src/lib/handle";
import { deckSchema } from "../src/lib/playerTypes";

async function main() {
  const [handle, mark = "B"] = process.argv.slice(2);
  if (!handle) throw new Error("Usage: tsx scripts/create-playlist-from-mark.ts @handle [mark]");
  const result = await db.transaction(async tx => {
    // Locking the profile keeps two parallel runs from creating the list twice.
    const [player] = await tx.select({ id: players.id }).from(players).where(eq(players.handle, normalizeHandle(handle))).for("update");
    if (!player) throw new Error("No profile has this handle.");
    const own = await tx.select({ content: versions.content, version: versions.version, current: decks.version })
      .from(decks).innerJoin(versions, eq(versions.deck, decks.id)).where(eq(decks.owner, player.id));
    if (own.some(row => row.version === row.current && row.content.name === mark)) return "The profile already has a list with this name.";
    const marked = (await tx.select().from(songs))
      .filter(song => song.genres.some(genre => genre.toLowerCase() === mark.toLowerCase())
        && hasAudio({ ...song, album: song.album ?? undefined, spotifyId: song.spotifyId ?? undefined }))
      .sort((a, b) => a.year - b.year || a.artist.localeCompare(b.artist));
    const content = deckSchema.parse({ name: mark, description: "", label: "primary", entries: marked.map(song => ({ id: song.id, memory: "" })) });
    const [deck] = await tx.insert(decks).values({ owner: player.id }).returning();
    await tx.insert(versions).values({ deck: deck.id, version: 1, content });
    return `Created the "${mark}" playlist with ${content.entries.length} songs.`;
  });
  console.log(result);
  process.exit(0);
}

main().catch(error => { console.error(error instanceof Error ? error.message : error); process.exit(1); });
