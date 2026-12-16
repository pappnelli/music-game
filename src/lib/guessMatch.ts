/** Loose comparison of a typed answer with the song, for a hint at the reveal. The table still decides. */

function plain(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("hu")
    .replace(/&/g, " es ").replace(/[^\p{L}\p{N}]+/gu, " ").trim().replace(/^(the|a|az) /, "");
}

export function titleMatches(typed: string, title: string): boolean {
  const guess = plain(typed);
  if (!guess) return false;
  // "Song (Live)" and "Song - Remastered 2011" are still that song.
  const bare = title.replace(/[([].*?[)\]]/g, "").split(/\s[-–—]\s/)[0];
  return guess === plain(title) || guess === plain(bare);
}

export function artistMatches(typed: string, artist: string): boolean {
  const guess = plain(typed);
  if (!guess) return false;
  const names = [artist, ...artist.split(/\s*(?:,|;|&|\/|\bfeat\.?|\bft\.?|\bés\b|\band\b|\bx\b)\s*/i)];
  return names.some(name => guess === plain(name));
}
