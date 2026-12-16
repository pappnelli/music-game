require('@next/env').loadEnvConfig(process.cwd());
const fs = require('node:fs');
const assert = require('node:assert/strict');
const XLSX = require('xlsx');
const snapshot = require('./TuneMyMusic-teszt-20-parositas.json');
const input = fs.readFileSync('C:/Users/PappNelli/Downloads/My Spotify Library.csv');
const utf8Bom = Buffer.from([239,187,191]);
const csv = input.subarray(0,3).equals(utf8Bom) ? input : Buffer.concat([utf8Bom,input]);
const book = XLSX.read(csv,{type:'buffer',raw:true});
const tracks = XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]]);
const key = s=>s.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g,'');
const idOf = value=>value?.match(/^(?:https:\/\/open\.spotify\.com\/track\/)?([A-Za-z0-9]{22})(?:\?.*)?$/)?.[1];
const aliases = new Map([
  ['gondolszemajdram','istvanvarannai'],
  ['iskolataska','demjenferenc'],
]);
assert.equal(tracks.length,20);
assert.equal(snapshot.length,20);
const used = new Set();
const pairs = snapshot.map(row=>{
  const matches = tracks.filter(t=>{
    const title = key(t['Track name'].replace(/ - Remastered \d{4}$| \((?:feat\.|with) [^)]+\)$/i,''));
    const artist = key(t['Artist name']);
    return key(row.title)===title && (key(row.artist).startsWith(artist) || aliases.get(title)===artist);
  });
  assert.equal(matches.length,1,row.title);
  const t = matches[0];
  assert.equal(t['Playlist name'],'My playlist test 2');
  const id = idOf(t['Spotify - id']);
  assert.ok(id && !used.has(id),row.title);
  used.add(id);
  return {...row,proposedId:id,isrc:t.ISRC};
});
if (process.argv.includes('--preview')) {
  console.log({matched:pairs.length,empty:pairs.filter(r=>!r.spotify_id).length,changes:pairs.filter(r=>r.spotify_id&&idOf(r.spotify_id)!==r.proposedId).map(r=>r.title)});
  process.exit(0);
}
const sql = require('postgres').default(process.env.DATABASE_URL,{max:1,prepare:false});
(async()=>{
  try{
    const result = await sql.begin(async tx=>{
      await tx.unsafe('lock table songs in share row exclusive mode');
      const current = await tx.unsafe('select id,title,artist,year,spotify_id from songs');
      const out = {added:[],same:[],conflicts:[]};
      for (const pair of pairs) {
        const row = current.find(r=>r.id===pair.id);
        assert.ok(row && row.title===pair.title && row.artist===pair.artist && row.year===pair.year,pair.title);
        const target = 'https://open.spotify.com/track/'+pair.proposedId;
        if (row.spotify_id?.trim()) {
          if(idOf(row.spotify_id)===pair.proposedId) out.same.push(row.title);
          else out.conflicts.push({title:row.title,artist:row.artist,existing:row.spotify_id,proposed:target,isrc:pair.isrc});
          continue;
        }
        const other = current.find(r=>r.id!==row.id && idOf(r.spotify_id)===pair.proposedId);
        if(other) {
          out.conflicts.push({title:row.title,artist:row.artist,alreadyAssignedTo:other.artist+' – '+other.title,proposed:target});
          continue;
        }
        const saved = await tx.unsafe("update songs set spotify_id = $1 where id = $2 and coalesce(btrim(spotify_id),'') = '' returning id,artist,title,spotify_id",[target,row.id]);
        assert.equal(saved.length,1,row.title);
        out.added.push(saved[0]);
        row.spotify_id = target;
      }
      return out;
    });
    const verified = await sql.unsafe('select id,spotify_id from songs where id = any($1::text[])',[pairs.map(r=>r.id)]);
    for (const row of result.added) assert.equal(verified.find(r=>r.id===row.id)?.spotify_id,row.spotify_id);
    console.log(JSON.stringify(result));
  }catch(e){console.error(e.code||e.message);process.exitCode=1}
  finally{await sql.end()}
})();
