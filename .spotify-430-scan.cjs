require('@next/env').loadEnvConfig(process.cwd());
const fs=require('node:fs'),assert=require('node:assert/strict');
const catalog=require('./.spotify-430-live.json');
const report=fs.readFileSync('Spotify-sorrendi-ellenorzes.txt','utf8');
const idOf=v=>String(v||'').trim().match(/(?:^|track[:/])([A-Za-z0-9]{22})(?:$|[?#])/)?.[1];
const targets=[];
let section=0,item;
for(const line of report.split(/\r?\n/)){
 if(/^[1-4]\. /.test(line)){section=Number(line[0]);item=null;}
 if(section<1||section>3)continue;
 if(/^\d{4} · /.test(line)){
  const [label,reason]=line.split(' | ');
  const [year,artist,title]=label.split(' · ');
  const rows=catalog.filter(r=>r.year===Number(year)&&r.artist===artist&&r.title===title);
  assert.equal(rows.length,1,label);
  item={row:rows[0],section,reason,peers:[]};
  targets.push(item);
 }else if(line.startsWith('  Export: ')){
  const [artist,title,album,link]=line.slice(10).split(' | ');
  item.original={artist,title,album,id:idOf(link)};
 }else if(line.startsWith('  Másik rekord: '))item.peers.push(line.trim());
}
assert.equal(targets.length,430);
assert.ok(targets.every(x=>x.original?.id));
fs.writeFileSync('.spotify-430-targets.json',JSON.stringify(targets));
if(process.argv.includes('--targets')){console.log(targets.length);process.exit(0);}
const prior=fs.existsSync('.spotify-all-meta.json')?require('./.spotify-all-meta.json'):{};
const file='.spotify-430-api.json';
const state=fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):{tracks:{},search:{}};
const ids=[...new Set(targets.map(x=>x.original.id))];
const short=t=>t?.id?{id:t.id,title:t.name,artists:t.artists?.map(a=>a.name)||[],album:t.album?.name,date:t.album?.release_date,albumType:t.album?.album_type,isrc:t.external_ids?.isrc,playable:t.is_playable,restriction:t.restrictions?.reason,duration:t.duration_ms}:null;
const pause=ms=>new Promise(r=>setTimeout(r,ms));
let fatal='', hold=0;
const save=()=>fs.writeFileSync(file,JSON.stringify(state));
async function main(){
 const auth=Buffer.from(process.env.SPOTIFY_CLIENT_ID+':'+process.env.SPOTIFY_CLIENT_SECRET).toString('base64');
 const login=await fetch('https://accounts.spotify.com/api/token',{method:'POST',headers:{Authorization:'Basic '+auth,'Content-Type':'application/x-www-form-urlencoded'},body:'grant_type=client_credentials',signal:AbortSignal.timeout(15000)});
 if(!login.ok)throw Error('Spotify token HTTP '+login.status);
 const token=(await login.json()).access_token;
 async function get(path){
  for(let n=0;n<3;n++){
   if(fatal)return;
   if(hold>Date.now())await pause(hold-Date.now());
   try{
    const r=await fetch('https://api.spotify.com/v1/'+path,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(12000)});
    if(r.status===429){const wait=Number(r.headers.get('retry-after')||5);if(wait>45){fatal='Spotify limit: '+wait+' másodperc';return;}hold=Math.max(hold,Date.now()+1000*(wait+1));continue;}
    if(r.status===401||r.status===403){fatal='Spotify HTTP '+r.status;return;}
    if(!r.ok)return {error:'HTTP '+r.status};
    return {value:await r.json()};
   }catch(e){if(n===2)return {error:e.name};}
  }
 }
 async function run(items,label,work){
  let next=0,count=0;
  await Promise.all(Array.from({length:5},async()=>{while(!fatal){const i=next++;if(i>=items.length)return;await work(items[i]);if(++count%50===0){save();console.log(label,count);}}}));
  save();console.log(label,count,fatal);
 }
 await run(ids.filter(id=>!state.tracks[id]&&!prior[id]?.id),'Linkenként megnyitva:',async id=>{
  const v=await get('tracks/'+id+'?market=HU');if(v)state.tracks[id]=v.error?v:short(v.value);
 });
 if(fatal)return;
 await run(targets.filter(x=>!state.search[x.row.id]&&x.section!==2),'Eredetire rákeresve:',async ({row})=>{
  const q=row.title.replace(/\s*\((?:early version|live|cover)\)\s*$/i,'')+' '+row.artist.replace(/\s+(?:feat\.?|featuring|ft\.?)\s+.*$/i,'');
  const v=await get('search?'+new URLSearchParams({q,type:'track',limit:'10',market:'HU'}));
  if(v)state.search[row.id]=v.error?v:{hits:(v.value.tracks?.items||[]).map(short).filter(Boolean)};
 });
}
main().catch(e=>{console.error(e.message);save();process.exitCode=1;});
