/** Spotify links and URIs, shared by the browser (to spot them in pasted text) and the server. */
/** What the app asks Spotify for. The playlist scopes let it read the player's lists and save an exported list as a private one. */
export const spotifyScopes = ["streaming", "user-read-email", "user-read-private", "user-read-playback-state",
  "user-modify-playback-state", "playlist-read-private", "playlist-read-collaborative", "playlist-modify-private"].join(" ");

export type SpotifyRef = { kind: "track" | "playlist" | "album"; id: string };

const pattern = /(?:https?:\/\/open\.spotify\.com\/(?:intl-[a-z]{2,3}(?:-[a-z]{2})?\/)?|spotify:)(track|playlist|album)[/:]([A-Za-z0-9]{22})/;

export function parseSpotifyRef(text: string): SpotifyRef | null {
  const found = text.match(pattern);
  return found ? { kind: found[1] as SpotifyRef["kind"], id: found[2] } : null;
}

/** The 22-character track id of a bare id, link or URI; null if there is none. */
export function spotifyTrackId(value: string | undefined | null) {
  if (!value) return null;
  const ref = parseSpotifyRef(value);
  if (ref) return ref.kind === "track" ? ref.id : null;
  return /^[A-Za-z0-9]{22}$/.test(value.trim()) ? value.trim() : null;
}

/** Splits pasted text: lines that are Spotify links go to `refs`, the other lines stay as they were. */
export function splitSpotifyLines(text: string) {
  const refs: SpotifyRef[] = [];
  const rest: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    const ref = line.trim() ? parseSpotifyRef(line) : null;
    if (ref && !/\s[–—-]\s|\t/.test(line.replace(pattern, ""))) refs.push(ref);
    else rest.push(line);
  }
  return { refs, rest: rest.join("\n") };
}
