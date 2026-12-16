const root=process.cwd();
const fs=require('fs'),dir=__dirname;
const XLSX=require(root+'/node_modules/xlsx');
const rows=require(dir+'/songs.json'),cache=require(dir+'/search.json'),meta=require(root+'/.spotify-all-meta.json');
const idOf=v=>String(v||'').match(/(?:^|track[:/])([A-Za-z0-9]{22})(?:$|[?#])/)?.[1];
const norm=s=>String(s??'').toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/&/g,'and').replace(/[^\p{L}\p{N}]/gu,'');
const pool=new Map();
for(const list of Object.values(cache))for(const t of list)pool.set(t.id,{...t,src:'search'});
for(const [id,t] of Object.entries(meta))if(t.id&&!pool.has(id))pool.set(id,{...t,type:t.albumType,src:'meta'});
const harmless=/\s*(?:-\s+|[([])\s*(?:\d{4}\s+)?(?:digital(?:ly)?\s+)?(?:remaster(?:ed)?(?:\s+\d{4})?(?:\s+version)?|single(?:\s+(?:version|edit))?|mono(?:\s+version)?|stereo|radio edit|original(?:\s+(?:version|mix))?|album version|from [^)\]]*|(?:feat|ft|with)[. ][^)\]]*)\s*[)\]]?\s*$/i;
const clean=s=>{let p;do{p=s;s=s.replace(harmless,'').trim()||p;}while(s!==p);return s.replace(/\s+(feat\.?|ft\.|featuring)\s.*$/i,'');};
const bad=/\b(karaoke|tribute|made famous|originally performed|instrumental|re-?recorded|cover version|sped ?up|slowed|nightcore|8-?bit|lullaby)\b/i;
const person=s=>{const v=norm(String(s).split(/\s+/).map(norm).sort().join(''));return v==='daddypuff'?'diddy':v;};
const main=s=>s.split(/\s+(?:feat(?:uring)?\.?|ft\.?|with|és|and|x)\s+|\s*[,&\/]\s*/i)[0].replace(/^the\s+/i,'');
const artistOk=(a,list)=>list.some(x=>{const y=x.replace(/^the\s+/i,'');return norm(y)===norm(a.replace(/^the\s+/i,''))||person(y)===person(a.replace(/^the\s+/i,''))||person(y)===person(main(a));});
const variant=/live|remix|mix|acoustic|demo|version|edit|remake|unplugged|karaoke|instrumental|tribute|parod|átirat|koncert/i;
const subless=s=>{const m=s.match(/^(.*?)\s*\(([^)]*)\)\s*$/);return m&&!variant.test(m[2])?m[1]:s;};
const key=s=>norm(subless(clean(s)));
const owners=new Map();for(const r of rows){const k=idOf(r.spotify_id);if(k)(owners.get(k)??owners.set(k,[]).get(k)).push(r);}
const byTitle=new Map();for(const t of pool.values()){const k=key(t.title);(byTitle.get(k)??byTitle.set(k,[]).get(k)).push(t);}
const taken=new Set(owners.keys());
const out={sure:[],listen:[],duplicate:[],none:[],unsearched:[]};
for(const r of rows.filter(r=>!r.spotify_id?.trim()).sort((a,b)=>a.year-b.year)){
 const c=(byTitle.get(key(r.title))||[]).filter(t=>artistOk(r.artist,t.artists)&&t.playable!==false&&!(bad.test(t.title+' '+t.album)&&!bad.test(r.title)));
 const free=c.filter(t=>!taken.has(t.id));
 const year=t=>Number(String(t.date||'9999').slice(0,4));
 free.sort((a,b)=>year(a)-year(b)||(a.type==='compilation')-(b.type==='compilation'));
 const good=free.find(t=>Math.abs(year(t)-r.year)<=1&&t.type!=='compilation');
 const info=t=>({id:t.id,title:t.title,artists:t.artists.join(', '),album:t.album,date:t.date});
 if(good){out.sure.push({row:r,pick:info(good)});taken.add(good.id);}
 else if(free.length)out.listen.push({row:r,pick:free.slice(0,3).map(info)});
 else if(c.length)out.duplicate.push({row:r,other:(owners.get(c[0].id)||[]).map(x=>`${x.id} ${x.year} ${x.artist} - ${x.title}`),id:c[0].id});
 else if(cache[`${main(r.artist)} ${r.title}`]||Object.keys(cache).some(q=>norm(q).includes(norm(r.title))))out.none.push({row:r});
 else out.unsearched.push({row:r});
}
fs.writeFileSync(dir+'/eval.json',JSON.stringify(out,null,1));
console.log(Object.fromEntries(Object.entries(out).map(([k,v])=>[k,v.length])),'pool',pool.size);
for(const x of out.sure.filter((_,i)=>i%12==0))console.log(x.row.year,x.row.artist,'|',x.row.title,'=>',x.pick.artists,'|',x.pick.title,'|',x.pick.album,x.pick.date);
console.log('--dup');for(const x of out.duplicate)console.log(x.row.id,x.row.artist,'-',x.row.title,'=>',x.other.join(' ; '));
