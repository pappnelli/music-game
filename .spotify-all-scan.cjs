require('@next/env').loadEnvConfig(process.cwd());
const fs=require('node:fs');
const catalog=require('./.spotify-all-live.json');
const idOf=v=>String(v||'').trim().match(/^(?:https:\/\/open\.spotify\.com\/(?:intl-[a-z]+\/)?track\/|spotify:track:)?([a-zA-Z0-9]{22})(?:[?#].*)?$/)?.[1];
const rowKey=r=>JSON.stringify([Number(r.year),r.artist,r.title]);
const refs = new Map(), put=(k,id)=>{if(!id)return;if(!refs.has(k))refs.set(k,new Set());refs.get(k).add(id);};
const rpt=fs.readFileSync('Spotify-import-ellenorzes.txt','utf8').split('Eltérő meglévő linkek')[1].split('Ellenőrzendő rekordok')[0];
for(const l of rpt.split(/\r?\n/).slice(1)){
 const [year,artist,title,,link]=l.split(' | '); put(rowKey({year,artist,title}),idOf(link));
}
for(const [file,start,end] of [
 ['Spotify-masodik-ellenorzes.txt','1. Ezekhez','2. Másodpéldányok'],
 ['Spotify-570-ellenorzes.txt','1. Meghallgatással','2. Másodpéldánygyanús']
]){
 const body=fs.readFileSync(file,'utf8').split(start)[1].split(end)[0];
 let k;
 for(const l of body.split(/\r?\n/)){
  if(/^\d{4} · /.test(l)){const [year,artist,title]=l.split(' | ')[0].split(' · ');k=rowKey({year,artist,title});}
  else if(l.startsWith('  ')&&!l.startsWith('  Másik rekord:')&&k)put(k,idOf(l.split(' | ').at(-1)));
 }
}
const setup=catalog.filter(r=>r.spotify_id?.trim()||refs.has(rowKey(r))).map(r=>({...r,existing:idOf(r.spotify_id),proposed:[...(refs.get(rowKey(r))||[])]}));
fs.writeFileSync('.spotify-all-setup.json',JSON.stringify(setup));
const all=[...new Set(setup.flatMap(r=>[r.existing,...r.proposed]).filter(Boolean))];
const cache='.spotify-all-meta.json';
const metadata=fs.existsSync(cache)?JSON.parse(fs.readFileSync(cache)): {};
const save=()=>fs.writeFileSync(cache,JSON.stringify(metadata));
const pending=all.filter(id=>!metadata[id]||metadata[id].retryable);
console.log({catalog:catalog.length,considered:setup.length,spotifyIds:all.length,pending:pending.length});
const pause=ms=>new Promise(r=>setTimeout(r,ms));
let paused=0, fatal='', count=0;
const normalized=t=>t?.id?{id:t.id,title:t.name,artists:(t.artists||[]).map(a=>a.name),artistIds:(t.artists||[]).map(a=>a.id),album:t.album?.name,date:t.album?.release_date,albumType:t.album?.album_type,isrc:t.external_ids?.isrc,playable:t.is_playable,restriction:t.restrictions?.reason,duration:t.duration_ms}: {error:'Spotify nem adott vissza rekordot'};
async function main(){
 const auth=Buffer.from(process.env.SPOTIFY_CLIENT_ID+':'+process.env.SPOTIFY_CLIENT_SECRET).toString('base64');
 const login=await fetch('https://accounts.spotify.com/api/token',{method:'POST',headers:{Authorization:'Basic '+auth,'Content-Type':'application/x-www-form-urlencoded'},body:'grant_type=client_credentials',signal:AbortSignal.timeout(15000)});
 if(!login.ok)throw Error('Spotify token HTTP '+login.status);
 const token=(await login.json()).access_token;
 async function request(path,probe=false){
  for(let n=0;n<3;n++){
   if(fatal)return {error:fatal,retryable:true};
   if(paused>Date.now())await pause(paused-Date.now());
   try {
    const r=await fetch('https://api.spotify.com/v1/'+path,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(10000)});
    if(r.status===429){const wait=Number(r.headers.get('retry-after')||5);if(wait>90){fatal='Spotify limit, '+wait+' s';return {error:fatal,retryable:true};}paused=Math.max(paused,Date.now()+1000*(wait+1));continue;}
    if(r.status===401||(!probe&&r.status===403)){fatal='Spotify HTTP '+r.status;return {error:fatal,retryable:true};}
    if(!r.ok)return {error:'HTTP '+r.status,retryable:r.status>=500};
    return {value:await r.json()};
   }catch(e){if(n===2)return {error:e.name,retryable:true};}
  }
  return {error:'Spotify limit',retryable:true};
 }
 if(!pending.length)return;
 const probe=await request('tracks?market=HU&ids='+pending.slice(0,2).join(','),true);
 const chunk=probe.value?.tracks?50:1;
 console.log('Spotify lekérdezésenként:',chunk);
 let next=0;
 await Promise.all(Array.from({length:chunk===50?3:7},async()=>{while(!fatal){
  const start=next;next+=chunk;
  const ids=pending.slice(start,start+chunk);if(!ids.length)return;
  const result=await request(chunk===50?'tracks?market=HU&ids='+ids.join(','):'tracks/'+ids[0]+'?market=HU');
  for(const [i,id] of ids.entries())metadata[id]=result.value?normalized(chunk===50?result.value.tracks[i]:result.value):result;
  count+=ids.length;
  if(count%100===0){save();console.log('Ellenőrizve:',count);}
 }}));
 save();console.log({checked:count,fatal,cached:Object.keys(metadata).length});
}
main().catch(e=>{console.error(e.message);save();process.exitCode=1;});
