/**
 * Fills src/lib/popularity.json from Deezer's public search (no key needed): the `rank` of the best
 * matching recording. Only artist and title are sent. The database is only read. Names already in
 * the file are skipped, so an interrupted run goes on where it stopped; delete the file's content
 * to measure everything again. `--limit=20` tries a few first.
 */
import fs from "node:fs";
import path from "node:path";
import { db } from "../src/db";
import { songs } from "../src/db/schema";
import { popularityKey } from "../src/lib/popularity";

const target = path.join(process.cwd(), "src", "lib", "popularity.json");
const limit = Number(process.argv.find(arg => arg.startsWith("--limit="))?.slice(8)) || Infinity;
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/** Letters and digits only, without accents, remarks in brackets or " - Remastered" endings. */
const plain = (text: string) => text.toLowerCase().replace(/\(.*?\)|\[.*?\]| - .*$/g, "")
  .normalize("NFD").replace(/\p{M}/gu, "").replace(/[^\p{L}\p{N}]/gu, "");
const leadArtist = (artist: string) => artist.split(/\s*(?:&|,| feat\.? | ft\.? | and | x )\s*/i)[0];

interface Found { rank: number; title: string; artist: { name: string } }

async function search(query: string): Promise<Found[]> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const response = await fetch(`https://api.deezer.com/search?limit=25&q=${encodeURIComponent(query)}`);
    const body = response.ok ? await response.json() : { error: response.status };
    if (!body.error) return body.data;
    // Mostly the request quota, which is counted over five seconds.
    await wait(5000);
  }
  throw new Error("Deezer keeps refusing; run again later.");
}

const topTracks = new Map<string, Found[]>();
/** What Deezer lists as the artist's hundred best tracks: the track search often misses small or Hungarian names. */
async function artistTop(name: string): Promise<Found[]> {
  const key = plain(name);
  const known = topTracks.get(key);
  if (known) return known;
  const response = await fetch(`https://api.deezer.com/search/artist?limit=3&q=${encodeURIComponent(name)}`);
  const artists: { id: number; name: string }[] = (await response.json()).data ?? [];
  const artist = artists.find(a => plain(a.name) === key);
  let tracks: Found[] = [];
  if (artist) {
    await wait(150);
    tracks = (await (await fetch(`https://api.deezer.com/artist/${artist.id}/top?limit=100`)).json()).data ?? [];
  }
  topTracks.set(key, tracks);
  return tracks;
}

async function main() {
  const scores: Record<string, number> = JSON.parse(fs.readFileSync(target, "utf8"));
  const save = () => fs.writeFileSync(target, JSON.stringify(
    Object.fromEntries(Object.entries(scores).sort(([a], [b]) => a.localeCompare(b))), null, 1) + "\n");
  const rows = await db.select({ artist: songs.artist, title: songs.title }).from(songs);
  const open = rows.filter(song => scores[popularityKey(song)] === undefined).slice(0, limit);
  let found = 0;
  for (const [index, song] of open.entries()) {
    const artist = plain(leadArtist(song.artist)), title = plain(song.title);
    const sameArtist = (hit: Found) => plain(hit.artist.name).includes(artist) || artist.includes(plain(hit.artist.name));
    // Several tries, from the exact name to looser ones; the first that finds the recording counts.
    const tries: [string, (hit: Found) => boolean][] = [
      [`${leadArtist(song.artist)} ${song.title}`, hit => plain(hit.title) === title && sameArtist(hit)],
      [`artist:"${leadArtist(song.artist)}" track:"${song.title.replace(/(.*?)|[.*?]/g, "").trim()}"`, hit => plain(hit.title) === title && sameArtist(hit)],
      [`artist:"${leadArtist(song.artist)}" track:"${song.title.replace(/(.*?)|[.*?]/g, "").trim()}"`,
        hit => (plain(hit.title).startsWith(title) || title.startsWith(plain(hit.title))) && title.length > 3 && sameArtist(hit)],
    ];
    let matches: Found[] = [];
    for (const [query, accept] of tries.slice(0, 2)) {
      matches = (await search(query)).filter(accept);
      if (matches.length) break;
      await wait(150);
    }
    if (!matches.length) {
      matches = (await artistTop(leadArtist(song.artist))).filter(hit => plain(hit.title) === title || (title.length > 3 && plain(hit.title).startsWith(title)));
      await wait(150);
    }
    if (matches.length) {
      scores[popularityKey(song)] = Math.max(...matches.map(hit => hit.rank));
      found++;
    } else console.log(`not found: ${song.artist} - ${song.title}`);
    if (index % 50 === 49) { save(); console.log(`${index + 1}/${open.length}`); }
    await wait(150);
  }
  save();
  console.log(`Done: ${found} of ${open.length} measured, ${Object.keys(scores).length} in the file.`);
}

main().then(() => process.exit(0)).catch(error => { console.error(error); process.exit(1); });
