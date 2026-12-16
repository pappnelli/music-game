// Futtatás a projekt gyökeréből: node outputs/spotify-2026-12-14/apply.cjs
const root=process.cwd();
require(root+'/node_modules/@next/env').loadEnvConfig(root);
const assert=require('node:assert/strict');
const plan=require('./plan.json');
const postgres=require('module').createRequire(root+'/x.js')('postgres');
const sql=(postgres.default||postgres)(process.env.DATABASE_URL,{max:1,prepare:false,connect_timeout:15});
(async()=>{
 await sql.begin(async tx=>{
  await tx.unsafe("set local lock_timeout='5s'");
  await tx.unsafe('lock table songs in share row exclusive mode');
  for(const p of plan){
   const taken=await tx.unsafe('select id from songs where spotify_id=$1 and id<>$2',[p.next,p.id]);
   assert.equal(taken.length,0,p.id+' linkje már foglalt');
   const done=await tx.unsafe('update songs set spotify_id=$1 where id=$2 and spotify_id is not distinct from $3 returning id',[p.next,p.id,p.old]);
   assert.equal(done.length,1,p.id+' időközben megváltozott');
  }
 });
 const [{empty}]=await sql.unsafe("select count(*)::int as empty from songs where nullif(btrim(spotify_id),'') is null");
 console.log({saved:plan.length,empty});
})().catch(e=>{console.error(e.code||e.message);process.exitCode=1;}).finally(()=>sql.end());
