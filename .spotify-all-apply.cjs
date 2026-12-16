require('@next/env').loadEnvConfig(process.cwd());
const fs=require('node:fs'), assert=require('node:assert/strict');
const {accepted,report}=require('./.spotify-all-plan.json');
const sql=require('postgres').default(process.env.DATABASE_URL,{max:1,prepare:false,connect_timeout:10});
const idOf=v=>String(v||'').trim().match(/(?:^|track[:/])([A-Za-z0-9]{22})(?:$|[?#])/)?.[1];
const plan=accepted.map(x=>({id:x.row.id,old:x.row.spotify_id,next:x.link,artist:x.row.artist,title:x.row.title,year:x.row.year,reason:x.reason}));
const byChange=new Map(plan.map(x=>[x.id,x]));
const info=t=>t?.id?[t.title,(t.artists||[]).join(', '),t.album,t.date,t.isrc,'https://open.spotify.com/track/'+t.id,t.viaExport?'TuneMyMusic export':'Spotify API'].filter(Boolean).join(' | '):t?.error||'';
const good=/^(Igazolt jelenlegi link|A jelenlegi felvétel igazolt|Ugyanaz a felvétel|Másik kiadás is illik|Név- vagy címváltozat)/;
function writeReport(saved,total,empty){
 const result=[...report].sort((a,b)=>a.year-b.year||a.artist.localeCompare(b.artist,'hu')||a.title.localeCompare(b.title,'hu'));
 const summary=['Spotify · katalóguslinkek ellenőrzése',saved+' javítás mentve, '+total+' katalógusrekord, '+empty+' üres Spotify-mező.',
 'A Spotify API korlátja miatt a teljes élő ellenőrzés még nem futott végig. Az exportot is felhasználtam; ez a korábbi export idején kapott linket igazolja.',
 '', '1. Elvégzett javítások'];
 for(const r of result.filter(r=>byChange.has(r.id))){const c=byChange.get(r.id);summary.push([r.year,r.artist,r.title,c.reason,c.old||'—',c.next].join(' | '));}
 summary.push('','2. Ellenőrzendő linkek és rekordok');
 for(const r of result.filter(r=>!good.test(r.status)&&!byChange.has(r.id))){
  summary.push([r.year,r.artist,r.title,r.status,r.existing||'—'].join(' | '));
  if(r.current?.id)summary.push('  Jelenlegi: '+info(r.current));
  for(const t of r.candidates)summary.push('  Jelölt: '+info(t));
 }
 summary.push('','3. Megtartott linkek');
 for(const r of result.filter(r=>good.test(r.status)&&!byChange.has(r.id)))summary.push([r.year,r.artist,r.title,r.status,r.existing||'—',info(r.current)].join(' | '));
 fs.writeFileSync('Spotify-teljes-linkellenorzes.txt',summary.join('\n')+'\n');
}
(async()=>{try{
 if(process.argv.includes('--preview')){writeReport(0,4721,849);console.log(plan.length);return;}
 const written=await sql.begin(async tx=>{
  await tx.unsafe('lock table songs in share row exclusive mode');
  const live=await tx.unsafe('select id,title,artist,year,spotify_id from songs');
  const lookup=new Map(live.map(r=>[r.id,r]));
  const ids=new Map();
  for(const row of live){const id=idOf(row.spotify_id);if(id){if(!ids.has(id))ids.set(id,[]);ids.get(id).push(row.id);}}
  for(const change of plan){
   const row=lookup.get(change.id), id=idOf(change.next);
   assert.ok(row&&row.title===change.title&&row.artist===change.artist&&row.year===change.year&&row.spotify_id===change.old&&id,change.title);
   if(id!==idOf(change.old)){assert.ok(!(ids.get(id)||[]).some(owner=>owner!==change.id),change.title);ids.set(id,[change.id]);}
  }
  const updated=await tx.unsafe('update songs s set spotify_id=r.next from jsonb_to_recordset($1::text::jsonb) as r(id text,old text,next text) where s.id=r.id and s.spotify_id is not distinct from r.old returning s.id,s.spotify_id',[JSON.stringify(plan)]);
  assert.equal(updated.length,plan.length);return updated;
 });
 const rows=await sql.unsafe('select id,spotify_id from songs');
 const verify=new Map(rows.map(r=>[r.id,r.spotify_id]));
 assert.ok(written.every(r=>verify.get(r.id)===r.spotify_id));
 const empty=rows.filter(r=>!r.spotify_id?.trim()).length;
 writeReport(written.length,rows.length,empty);
 console.log({saved:written.length,total:rows.length,empty});
}catch(e){console.error(e.code||e.message);process.exitCode=1;}finally{await sql.end();}})();
