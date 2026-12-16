const root=process.cwd();require(root+'/node_modules/@next/env').loadEnvConfig(root);
const fs=require('fs'),dir=__dirname;
const rows=require(dir+'/songs.json');
const cacheFile=dir+'/search.json';
const cache=fs.existsSync(cacheFile)?JSON.parse(fs.readFileSync(cacheFile)):{};
const save=()=>fs.writeFileSync(cacheFile,JSON.stringify(cache));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let token,expires=0;
async function auth(){if(Date.now()<expires)return;
 const a=Buffer.from(process.env.SPOTIFY_CLIENT_ID+':'+process.env.SPOTIFY_CLIENT_SECRET).toString('base64');
 const l=await (await fetch('https://accounts.spotify.com/api/token',{method:'POST',headers:{Authorization:'Basic '+a,'Content-Type':'application/x-www-form-urlencoded'},body:'grant_type=client_credentials'})).json();
 token=l.access_token;expires=Date.now()+3000e3;}
async function search(q){
 if(cache[q])return cache[q];
 for(let n=0;n<5;n++){
  await auth();
  let r;try{r=await fetch('https://api.spotify.com/v1/search?type=track&market=HU&limit=10&q='+encodeURIComponent(q),{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(15000)});}catch{await sleep(2000);continue;}
  if(r.status===429){const w=Number(r.headers.get('retry-after')||5);if(w>120)throw Error('LIMIT '+w+'s');await sleep((w+1)*1000);continue;}
  if(!r.ok){console.log('HTTP',r.status,q);return [];}
  const v=await r.json();
  await sleep(350);
  return cache[q]=v.tracks.items.filter(Boolean).map(t=>({id:t.id,title:t.name,artists:t.artists.map(a=>a.name),album:t.album.name,date:t.album.release_date,type:t.album.album_type,isrc:t.external_ids?.isrc,playable:t.is_playable}));
 }
 return [];
}
const bare=s=>s.replace(/\s*[([][^)\]]*[)\]]/g,'').replace(/\s+-\s+.*$/,'').replace(/\s+(feat\.?|ft\.|featuring)\s.*$/i,'').trim()||s;
const main=s=>s.split(/\s+(?:feat(?:uring)?\.?|ft\.?|with|és|and|x)\s+|\s*[,&\/]\s*/i)[0];
module.exports={search,bare,main,cache};
if(require.main===module)(async()=>{
 const empty=rows.filter(r=>!r.spotify_id?.trim());let n=0;
 try{for(const r of empty){
  const res=await search(`track:${bare(r.title)} artist:${main(r.artist)}`);
  await search(`${main(r.artist)} ${bare(r.title)}`);
  if(++n%50===0){save();console.log(n,'/',empty.length);}
 }}catch(e){console.log(e.message,'at',n);}
 save();console.log('done',n,Object.keys(cache).length);
})();
