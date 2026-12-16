const fs = require('node:fs');
const XLSX = require('xlsx');
const live = require('./.spotify-430-live.json');
const targets = require('./.spotify-430-targets.json');
const pages = require('./.spotify-430-pages.json');
const normalize = value => String(value ?? '').toLowerCase().normalize('NFD')
  .replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]/gu, '');
const trackId = value => String(value ?? '').trim().match(/(?:^|track[:/])([A-Za-z0-9]{22})(?:$|[?#])/)?.[1];
const aliases = new Map([
  ['johncougar', 'johnmellencamp'], ['johncougarmellencamp', 'johnmellencamp'],
  ['terencetrentdarby', 'sanandamaitreya'], ['txt', 'tomorrowxtogether'],
  ['gidle', 'idle'], ['lgt', 'locomotivgt'], ['illésensemble', 'illes'],
  ['illesensemble', 'illes'], ['notarmary', 'marynotar'], ['potyimuzsikas', 'muzsikas'],
  ['viktorvarga', 'vargaviktor'], ['viktorkiraly', 'kiralyviktor'],
  ['gaborheincz', 'heinczgaborbiga'], ['nagyferoesabeatrice', 'beatrice'],
  ['olagatanon', 'olgatanon'], ['mrobinscott', 'm'], ['robinscott', 'm']
]);
function artists(value) {
  const parts = value.split(/\s+(?:feat(?:uring)?\.?|ft\.?|with)\s+|,\s+|\s+&\s+/i);
  return [...new Set([value, ...parts].map(normalize).map(name => aliases.get(name) || name))].filter(Boolean);
}
const matchArtist = (a, b) => artists(a).some(name => artists(b).includes(name));
const csv = fs.readFileSync('C:/Users/PappNelli/Downloads/My Spotify Library (1).csv');
const workbook = XLSX.read(Buffer.concat([Buffer.from([239,187,191]),Buffer.from(csv.toString('utf8').replace(/^\uFEFF/,''))]), {type:'buffer',raw:true});
const tracks = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], {defval:''}).map(r => ({
  id: trackId(r['Spotify - id']), title: r['Track name'], artist: r['Artist name'], album: r.Album, isrc: r.ISRC,
})).filter(row => row.id && row.title && row.artist);
const byTitle = Map.groupBy(tracks, r => normalize(r.title));
const byId = new Map(tracks.map(r => [r.id, r]));
const local = Map.groupBy(live, r => normalize(r.title));
const owner = Map.groupBy(live.filter(r => trackId(r.spotify_id)),r => trackId(r.spotify_id));
const indexed = targets.map(x => {
  const page = pages[x.original.id];
  const [artist, ...desc] = page.description.split(' · ');
  const credits = artist;
  const linked = owner.get(x.original.id) || [];
  const peers = (local.get(normalize(x.row.title)) || []).filter(r => r.id !== x.row.id && matchArtist(x.row.artist,r.artist));
  const candidates = [...new Map((byTitle.get(normalize(x.row.title)) || []).filter(r => matchArtist(x.row.artist,r.artist)).map(r => [r.id,r])).values()];
  return {...x, page, credits, release:desc.slice(0,-2).join(' · '), candidates, linked, localPeers:peers,
    isrc:byId.get(x.original.id)?.isrc || '', titleMatch:normalize(x.row.title) === normalize(page.title),
    artistMatch:matchArtist(x.row.artist,credits)};
});
if (require.main === module) {
  for (const x of indexed.filter(r => r.candidates.some(t=>t.id!==r.original.id))) {
    console.log(x.row.id, x.row.artist, x.row.title, '=>', x.candidates.filter(t=>t.id!==x.original.id)
      .map(t=>[t.id,t.artist,t.title,t.album,(owner.get(t.id)||[]).map(r=>r.id).join(',')].join(' / ')).join(' | '));
  }
}
module.exports = { indexed, normalize, artists, trackId, owner, live, matchArtist, byId };
