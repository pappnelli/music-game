const fs = require('node:fs');
const assert = require('node:assert/strict');
const {indexed, owner, live, normalize} = require('./.spotify-430-index.cjs');
const reviewed = require('./.spotify-430-reviewed.cjs');
const pages = require('./.spotify-430-pages.json');
const api = require('./.spotify-all-meta.json');
const url = id => 'https://open.spotify.com/track/' + id;
const albumRows = new Set(['1980-4508','1992-4538','1994-4540','2001-4520','2001-4548','2003-4522','2005-4524','2009-4526','2026-4049']);
const specialDuplicates = {
  '1990-1014':'A rövidített cím a Tankcsapda 1999-es „Mennyország Tourist” dalára mutat, amely már a 1999-1398 sorban szerepel.',
  '2021-4427':'A Hungária Hotel Mentol / Hotel Menthol című felvétele az 1981-3390 sorban már szerepel.',
  '1972-4359':'Az exportlink az 1997-1277 sorban már szereplő „Hogyan tudnék élni nélküled” koncertfelvétele.',
  '2018-4405':'A „Részegen ki visz majd haza” a „Ki visz haza” szövegrészlete, az exportlink a 1991-1022 sorban már szerepel.',
  '2012-4529':'A Majka, Curtis és BLR felvételéhez a 2012-2170 sorban már szerepel a link.',
};
const recordedIssues = {
  '1963-0263':'Az azonos című Jazz Samba felvételen Charlie Byrd játszik Stan Getz mellett. Astrud Gilberto itt nem szerepel.',
  '2006-4500':'A 2023-as KKevin–L.L. Junior közös szám érdemben eltér a 2006-ra jelölt szólódaltól.',
  '1966-4355':'A szerző és Koncz Zsuzsa is szerepel a Spotify-krediten, de ez az „Így volt szép” kiadáson van. A korabeli és a későbbi felvétel azonossága nincs igazolva.',
  '1967-4356':'Koncz Zsuzsa is szerepel a Spotify-krediten. A 2019-es kiadásból önmagában nem következik az 1967-re jelölt felvétel.',
  '1969-4400':'Az export a Presser-duettalbum változatára mutat, közreműködő Koncz Zsuzsa és Zorán. A sorban jelölt korábbi verzió nem igazolt.',
  '1944-0046':'Az előadó és főcím illik. A „korai változat” évét a 2006-os kiadás nem támasztja alá.',
  '1958-3203':'A kétoldalas kislemezből a Spotify-link az „I Beg of You” oldalt tartalmazza; a sor két dalt nevez meg.',
  '1981-0678':'A Spotify-oldal címe „Computer Game (Theme from the Circus)”. A Billboard-sláger név a „Firecracker”-rel közös számra is vonatkozhat.',
  '1996-3491':'A Todd Terry Club Mix a dal egyik változata, a katalógussor nem jelöli, hogy a remixre vagy az eredeti felvételre utal.',
  '1998-3509':'A link a Wyclef Jean-féle „Pt. 2” remix. A ballada „Pt. 1” külön felvétel.',
  '2004-3569':'Az eredeti lemez Club Mix és Radio Edit változata különböző hosszúságú. A sor nem nevezi meg a verziót.',
  '2015-2427':'A „Vida” 2014-es kislemezének több nyelvi változata van. Az export a teljesen különálló „Livin’ la Vida Loca” dalra mutat.',
  '1979-0598':'M Robin Scott művészneve. A link digitalizált kiadása 2022-es, az eredeti verzióhoz a felvétel forrását még egyeztetni kell.',
  '2002-4054':'Az export a Nótár Mary és Márió közös lemezén szereplő duett. A 2002-re jelölt szólófelvétel azonossága nem igazolt.',
  '2020-4426':'Az exporton „Remake” szerepel. A válogatáson szereplő másik P. Mobil-verzió felvételi éve nincs igazolva.',
};

function originalFinding(x) {
  const {row, page, credits, titleMatch, artistMatch, original, isrc} = x;
  const title = normalize(row.title), spotifyTitle = normalize(page.title);
  const closeTitle = title.length > 4 && (spotifyTitle.startsWith(title) || title.startsWith(spotifyTitle));
  const version = page.title.match(/\b(?:live|remake|remix|rework|instrumental|acoustic|karaoke|mashup|club mix|radio edit|radio version|edit|medley|vocal mix|demo)\b/i)?.[0];
  if (recordedIssues[row.id]) return recordedIssues[row.id];
  if (/tribute|karaoke/i.test(credits + ' ' + x.release)) return 'Feldolgozás, tribute vagy karaoke. A felvétel előadója eltér.';
  if (albumRows.has(row.id)) return 'A megadott név albumcím lehet. A link egy külön sávra mutat, a megfelelő dalcím még tisztázandó.';
  if (reviewed[row.id]?.[1] && reviewed[row.id][1] !== original.id) {
    if (version) return 'Ugyanahhoz a dalhoz kapcsolódó, külön Spotify-verzió (' + version + ').';
    if (!titleMatch && !closeTitle) return 'A Spotify-oldal címe eltér. A forráslink másik sávra vagy változatra mutat.';
    if (!artistMatch) return 'A felvétel előadói eltérnek a katalógusban megadottaktól.';
    return 'A Spotify-link más kiadás vagy eltérő felvétel.';
  }
  if (reviewed[row.id]) return reviewed[row.id][0];
  if (specialDuplicates[row.id]) return specialDuplicates[row.id];
  if (!titleMatch && !closeTitle && !artistMatch) return 'Eltér a Spotify-cím és az előadói kredit.';
  if (titleMatch && !artistMatch) return 'A cím egyezik, a Spotify előadója eltér. Az eredeti előadóhoz nem igazolt.';
  if (version && (titleMatch || closeTitle || artistMatch)) return 'A Spotify külön változatot jelöl (' + version + '). Az eredeti felvétel azonossága nem igazolt.';
  if (!titleMatch && !closeTitle) return 'Az előadó szerepel a kreditekben, de a Spotify-cím másik dalra utal.';
  if (!titleMatch) return 'A cím szövegezése eltér, a rövidebb cím alapján a felvétel azonossága nem dönthető el.';
  if (x.section === 2 || x.localPeers.length) return 'A cím és az előadói kredit illik. A katalógusban több rekord is szóba jön.';
  if (String(isrc).length === 12) return 'A cím és az előadói kredit illik. A kiadás vagy felvétel pontos azonossága még tisztázandó.';
  return 'A cím és az előadói kredit illik. Az első kiadás vagy felvétel adata hiányzik.';
}

const rows = indexed.map(x => {
  const [evidence, replacement, source] = reviewed[x.row.id] || [];
  const id = replacement || x.original.id;
  const conflicts = (x.section === 2 || x.localPeers.length || specialDuplicates[x.row.id]) && x.row.id !== '2006-3584';
  const occupied = (owner.get(id) || []).filter(r => r.id !== x.row.id);
  const check = api[id];
  const playable = check?.playable === false || check?.restriction ? 'A korábbi API-adat lejátszási korlátozást jelzett.' : '';
  const proven = evidence && pages[id]?.status === 200 && pages[id]?.description && !playable;
  const status = conflicts || (proven && occupied.length)
    ? 'Katalógusütközés / több lehetséges rekord'
    : proven ? 'Menthető' : (albumRows.has(x.row.id) ? 'Katalógusadat tisztázandó'
      : (x.titleMatch && x.artistMatch || /eredeti felvétel azonossága|másik változat|változatot jelöl|változata különböző|külön Spotify-verzió/i.test(originalFinding(x)))
        ? 'Pontos felvétel vagy kiadás tisztázandó' : 'Az exportlink elutasítva, eredeti link keresendő');
  return {...x,status,selected:proven?id:null,source,occupied,playable,
    conclusion:originalFinding(x),evidence};
});

const reused = Map.groupBy(rows.filter(r=>r.status==='Menthető'),r=>r.selected);
for(const affected of reused.values()) {
  if(affected.length>1) for(const row of affected) row.status='Katalógusütközés / több lehetséges rekord';
}
const plan = rows.filter(r=>r.status==='Menthető').map(r=>({...r.row,next:url(r.selected)}));
assert.equal(rows.length,430);
assert.equal(new Map(rows.map(r=>[r.row.id,r])).size,430);
const headings = {3:'A korábban hibásnak jelölt 310 találat',1:'A 83 verzió- vagy kiadáskérdés',2:'A 37 lehetséges katalógusütközés'};
const stats = Object.fromEntries([...Map.groupBy(rows,r=>r.status)].map(([key,v])=>[key,v.length]));

function report(saved,total,empty,path='Spotify-430-teteles-ellenorzes.txt') {
  const lines = [
    'Spotify – 430 katalógusrekord tételes ellenőrzése | 2026. december 6.',
    '', 'A TuneMyMusic 316 különböző Spotify-daloldala mind megnyílt a 430 rekordhoz.',
    'A vizsgálat a daloldalak címét, minden feltüntetett előadóját, a kiadást, a játékidőt és ahol rendelkezésre állt, az ISRC-t használja.',
    'A Spotify-oldal dátuma a megjelenített kiadásé. Ez újrakiadás esetén eltérhet az eredeti felvétel évétől.',
    'A nyilvános daloldal megnyílása a magyarországi fiókos lejátszást nem igazolja. A felvételek hangját nem hasonlítottam össze.',
    '', (saved ? 'Mentve az élő adatbázisba: ' : 'Mentésre előkészítve: ') + plan.length,
    'Katalógusütközés / több lehetséges rekord: ' + (stats['Katalógusütközés / több lehetséges rekord'] || 0),
    'Pontos felvétel vagy kiadás tisztázandó: ' + (stats['Pontos felvétel vagy kiadás tisztázandó'] || 0),
    'Katalógusadat tisztázandó: ' + (stats['Katalógusadat tisztázandó'] || 0),
    'Elutasított exportlink, eredeti link keresendő: ' + (stats['Az exportlink elutasítva, eredeti link keresendő'] || 0),
    'Az adatbázisban ' + total + ' rekord van, ebből ' + empty + ' Spotify-mező üres.',
  ];
  lines.push('', 'Katalógusütközések rövid listája', '');
  for (const x of rows.filter(r=>r.status==='Katalógusütközés / több lehetséges rekord')) {
    const peers = [...new Set([...x.localPeers,...x.linked].map(r=>r.id))].join(', ');
    lines.push([x.row.id, x.row.artist, x.row.title, peers, url(x.original.id)].filter(Boolean).join(' | '));
  }
  for (const section of [3,1,2]) {
    lines.push('', headings[section], '');
    for (const x of rows.filter(r=>r.section===section)) {
      const {row, page} = x;
      lines.push(row.id+' | '+row.year+' | '+row.artist+' | '+row.title);
      lines.push('  Eredmény – '+(saved && x.status==='Menthető'?'Mentve':x.status));
      lines.push('  Exportlink – '+url(x.original.id));
      lines.push('  Spotify – '+[page.title, x.credits, x.release, page.releaseDate, page.duration? page.duration+' mp':'', x.isrc?'ISRC '+x.isrc:''].filter(Boolean).join(' | '));
      lines.push('  Ellenőrzés – '+x.conclusion);
      if (x.selected && x.selected !== x.original.id) {
        lines.push('  Eredeti felvétel – '+url(x.selected)+' | '+pages[x.selected].description);
        lines.push('  Indoklás – '+x.evidence);
      }
      if (x.source) lines.push('  Forrás – '+x.source);
      if (x.playable) lines.push('  '+x.playable);
      const refs = [...x.peers, ...x.localPeers.map(r=>[r.id,r.year,r.artist,r.title,r.spotify_id].filter(Boolean).join(' | '))];
      if (x.occupied.length && (x.section===2||x.selected)) {
        for(const r of x.occupied) refs.push([r.id,r.year,r.artist,r.title,r.spotify_id].join(' | '));
      }
      for (const peer of new Set(refs)) lines.push('  Kapcsolódó rekord – '+peer);
      for (const candidate of x.candidates.filter(c=>c.id!==x.selected&&c.id!==x.original.id)) {
        lines.push('  Másik exporttalálat – '+[candidate.artist,candidate.title,candidate.album,url(candidate.id)].join(' | '));
      }
      lines.push('');
    }
  }
  fs.writeFileSync(path,'\uFEFF'+lines.join('\n')+'\n');
}
if(require.main===module){
  report(false,live.length,live.filter(r=>!r.spotify_id?.trim()).length);
  console.log(stats);
}
module.exports = {rows,plan,stats,report};
