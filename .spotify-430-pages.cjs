const fs=require('node:fs');
const rows=require('./.spotify-430-targets.json');
const ids=[...new Set([...rows.map(r=>r.original.id),...process.argv.slice(2)])];
const file='.spotify-430-pages.json';
const out=fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):{};
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const decode=s=>(s||'').replace(/&(?:amp|quot|apos|lt|gt|#\d+|#x[0-9a-f]+);/gi, token=>{
 const k=token.slice(1,-1).toLowerCase();
 if(k.startsWith('#'))return String.fromCodePoint(k.startsWith('#x')?parseInt(k.slice(2),16):Number(k.slice(1)));
 return {amp:'&',quot:'"',apos:"'",lt:'<',gt:'>'}[k];
});
let next=0,count=0,stopped='';
const save=()=>fs.writeFileSync(file,JSON.stringify(out));
const pending=ids.filter(id=>!out[id]);
(async()=>{
 await Promise.all(Array.from({length:4},async()=>{while(!stopped){
  const id=pending[next++];if(!id)return;
  try{
   const r=await fetch('https://open.spotify.com/track/'+id,{signal:AbortSignal.timeout(12000)});
   if(r.status===429||r.status===403){stopped='Spotify oldalak HTTP '+r.status;return;}
   if(!r.ok)out[id]={status:r.status};
   else{
    const h=await r.text();
    const tags={};
    for(const m of h.matchAll(/<meta\s+(?:property|name)="([^"]+)"\s+content="([^"]*)"\s*\/?\s*>/g))tags[m[1]]=decode(m[2]);
    out[id]={status:r.status,title:tags['og:title'],description:tags['og:description'],pageTitle:decode(h.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1]),duration:tags['music:duration'],album:tags['music:album'],releaseDate:tags['music:release_date']};
   }
  }catch(e){out[id]={error:e.name};}
  if(++count%40===0){save();console.log('Megnyitott Spotify-oldalak:',count);}
  await pause(120);
 }}));
 save();console.log({pending:pending.length,checked:count,stopped,pages:Object.keys(out).length});
})().catch(e=>{console.error(e.message);save();process.exitCode=1;});
