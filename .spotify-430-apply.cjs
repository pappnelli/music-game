require('@next/env').loadEnvConfig(process.cwd());
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {plan,stats,report,rows} = require('./.spotify-430-report.cjs');
const {trackId} = require('./.spotify-430-index.cjs');
const sql = require('postgres').default(process.env.DATABASE_URL,{max:1,prepare:false,connect_timeout:10});

async function apply() {
  const updated = await sql.begin(async tx => {
    await tx.unsafe("set local lock_timeout = '5s'");
    await tx.unsafe('lock table songs in share row exclusive mode');
    const records = await tx.unsafe('select id,title,artist,year,spotify_id from songs');
    const byId = new Map(records.map(row=>[row.id,row]));
    const owners = Map.groupBy(records.filter(row=>trackId(row.spotify_id)),row=>trackId(row.spotify_id));
    const pending = plan.filter(change=>{
      const current = byId.get(change.id);
      assert.ok(current && current.title===change.title && current.artist===change.artist && current.year===change.year, change.id);
      const same = current.spotify_id===change.next;
      assert.ok(same || !current.spotify_id?.trim(), change.id+' Spotify-mezője időközben változott');
      const id = trackId(change.next);
      assert.ok(id && !(owners.get(id)||[]).some(owner=>owner.id!==change.id), change.id+' Spotify-azonosítója foglalt');
      return !same;
    });
    const result = await tx.unsafe(`
      update songs as s set spotify_id = r.next
      from jsonb_to_recordset($1::text::jsonb) as r(id text,next text)
      where s.id = r.id and nullif(btrim(s.spotify_id),'') is null
      returning s.id,s.spotify_id
    `,[JSON.stringify(pending)]);
    assert.equal(result.length,pending.length);
    return result;
  });
  const current = await sql.unsafe('select id,spotify_id from songs');
  const values = new Map(current.map(row=>[row.id,row.spotify_id]));
  assert.ok(plan.every(change=>values.get(change.id)===change.next),'A mentés visszaellenőrzése eltér.');
  const empty = current.filter(row=>!row.spotify_id?.trim()).length;
  const targetEmpty = rows.filter(row=>!values.get(row.row.id)?.trim()).length;
  const summary = {written:updated.length, verified:plan.length, replacedExport:rows.filter(r=>r.status==='Menthető'&&r.selected!==r.original.id).length,
    total:current.length, empty, targetEmpty, stats, sections:Object.fromEntries([3,1,2].map(n=>[n,rows.filter(r=>r.section===n&&r.status==='Menthető').length]))};
  report(true,current.length,empty);
  fs.writeFileSync('.spotify-430-result.json',JSON.stringify(summary,null,2));
  console.log(summary);
}
apply().catch(error=>{
  console.error(error.code || error.message);
  process.exitCode = 1;
}).finally(()=>sql.end());
