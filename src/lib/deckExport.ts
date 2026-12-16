import type { Song } from "./store/gameSlice";
import { spotifyTrackId } from "./spotifyLinks";

function cell(value: string | number) {
  const text = String(value);
  // A leading = + - @ would run as a formula when the file is opened in a spreadsheet.
  const safe = /^[=+@]/.test(text) || /^-\D/.test(text) ? "'" + text : text;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** A CSV the list editor can read back: artist, title, year and the Spotify link. The BOM keeps accents right in Excel. */
export function songsToCsv(songs: Pick<Song, "artist" | "title" | "year" | "spotifyId">[]) {
  const rows = songs.map(song => {
    const id = spotifyTrackId(song.spotifyId);
    return [song.artist, song.title, song.year, id ? `https://open.spotify.com/track/${id}` : ""].map(cell).join(",");
  });
  return "\uFEFF" + ["artist,title,year,spotify", ...rows].join("\r\n") + "\r\n";
}

export function downloadCsv(name: string, csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = (name.replace(/[^\p{L}\p{N} _-]+/gu, "").trim() || "dallista") + ".csv";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
