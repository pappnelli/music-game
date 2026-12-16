const fs=require('node:fs'), assert=require('node:assert/strict');
const rows=require('./.spotify-all-setup.json');
const links=require('./.spotify-all-meta.json');
const X=require('xlsx');
const raw=fs.readFileSync('C:/Users/PappNelli/Downloads/My Spotify Library (1).csv','utf8').replace(/^\uFEFF/,'');
const workbook=X.read(Buffer.concat([Buffer.from([239,187,191]),Buffer.from(raw)]),{type:'buffer',raw:true});
const csv=X.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]],{defval:''}).filter(t=>t['Playlist name']==='Music Game Full catalog');
const exported=new Map(csv.map(t=>[t['Spotify - id'],{id:t['Spotify - id'],title:t['Track name'],artists:[t['Artist name']],album:t.Album,isrc:t.ISRC,viaExport:true}]));
const resolve=id=>links[id]?.id?links[id]:links[id]&&!links[id].retryable?links[id]:exported.get(id)||links[id];
const fallback=fs.existsSync('.spotify-all-search.json')?require('./.spotify-all-search.json'):{};
const fold=s=>String(s||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase();
const compact=s=>fold(s).replace(/[^\p{L}\p{N}]+/gu,'');
const simple=s=>compact(fold(s).replace(/\s*&\s*|\s+(?:and|és|es)\s+/g,' '));
const master=/\s*[-–]\s*(?:\d{2,4}\s*)?remaster(?:ed)?(?:\s*\d{2,4})?$|\s*\((?:\d{2,4}\s*)?remaster(?:ed)?(?: \d{2,4})?\)$/i;
const guest=/\s*(?:\(|\[|\s+[-–]\s+)(?:feat\.?|featuring|with|ft\.?)\s+([^\])]+)[\])]?$/i;
const base=s=>String(s||'').trim().replace(master,'').replace(guest,'').replace(/\s*[-–]\s*(?:original|\d{4}(?: recording)?)$/i,'').trim();
const titleKey=s=>simple(base(s));
const titleCore=s=>simple(base(s).replace(/\s*\(([^()]*)\)\s*$/,''));
const variant=/\b(?:live|acoustic|demo|re.recorded|karaoke|instrumental|remix|sped.up|slowed|radio edit|extended|alternate|version|mono|stereo|rehearsal|concert|medley|tribute|cover)\b/i;
const versionTail=s=>(base(s).match(/(?:\s+[-–]\s+|\s+\(|\s+\[)(.*)/)?.[1]||'');
const aka={dixiechicks:'chicks',ladyantebellum:'ladya',puffdaddy:'diddy',pdiddy:'diddy',christopherwallace:'notoriousbig',michaeljacksonandthejackson5:'jackson5',jacksonfive:'jackson5',jenniferlopez:'jlo'};
const akey=s=>{const k=simple(fold(s).replace(/^(?:the|az|a)\s+/,'').replace(/\s+(?:featuring|feat\.?|ft\.?)\s+/g,' '));return aka[k]||k;};
const sameArtist=(a,b)=>{
 if(akey(a)===akey(b))return true;
 const aa=fold(a).match(/[\p{L}\p{N}]+/gu)||[], bb=fold(b).match(/[\p{L}\p{N}]+/gu)||[];
 return aa.length===2 && bb.length===2 && aa[0]===bb[1] && aa[1]===bb[0];
};
const names=s=>String(s).split(/\s+(?:&|and|és|es|x|feat\.?|featuring|ft\.?)\s+|,\s+|\s+\/\s+/i).filter(Boolean);
const normalizedAlbum=s=>compact(String(s||'').replace(master,''));
const shouldBePlayable=t=>t?.id&&!t.error&&t.playable!==false&&!t.restriction;
function compare(r,t){
 if(!t?.id)return {strong:false,compatible:false};
 const songGuest=String(t.title).replace(master,'').match(guest)?.[1];
 const existingGuest=String(r.title).replace(master,'').match(guest)?.[1];
 const credits=[...t.artists,...(songGuest?names(songGuest):[])];
 const dbNames=[...names(r.artist),...(existingGuest?names(existingGuest):[])];
 const whole=!existingGuest&&(t.artists.some(a=>sameArtist(a,r.artist))||sameArtist(t.artists.join(' & '),r.artist));
 const full=whole||dbNames.every(n=>credits.some(a=>sameArtist(a,n)));
 const first=t.artists.some(a=>sameArtist(a,dbNames[0]));
 const exact=titleKey(r.title)===titleKey(t.title);
 const sameCore=titleCore(r.title).length>=5&&titleCore(r.title)===titleCore(t.title);
 const safeVersion=(!variant.test(versionTail(r.title))&&!variant.test(versionTail(t.title)))||compact(versionTail(r.title))===compact(versionTail(t.title));
 const cover=/tribute|soundalike|karaoke|cover version/i.test(t.artists.join(' ')+ ' '+t.album)&&!/(tribute|soundalike|karaoke|cover version)/i.test(r.artist+' '+r.album);
 const broadLive=/\b(?:live at|live in|in concert|live from|in arena|concert performance)\b/i.test(t.album||'')&&!/live|concert/i.test(r.title+' '+r.album);
 const year=Number(t.date?.slice(0,4));
 const album=Boolean(r.album)&&normalizedAlbum(r.album)===normalizedAlbum(t.album);
 const titleMatch=exact||(sameCore&&(album||year===r.year));
 return {strong:full&&titleMatch&&safeVersion&&!cover&&!broadLive,
  compatible:(full||first)&&(exact||sameCore)&&!cover&&safeVersion&&!broadLive,
  full,first,exact,sameCore,safeVersion,cover,broadLive,year,album};
}
const url=id=>'https://open.spotify.com/track/'+id;
const renorm=v=>/^(?:spotify:track:|https:\/\/open\.spotify\.com\/intl-[a-z]+\/track\/)/.test(v||'');
const claimed=new Map();
for(const r of rows)if(r.existing){if(!claimed.has(r.existing))claimed.set(r.existing,[]);claimed.get(r.existing).push(r.id);}
const changes=[], report=[], searches=[];
function emit(r,status,current,candidates){
 report.push({id:r.id,year:r.year,artist:r.artist,title:r.title,existing:r.spotify_id,status,current,candidates});
}
for(const r of rows){
 const current=resolve(r.existing), evidence=compare(r,current);
 const supplied=r.proposed.map(id=>({id,t:resolve(id)}));
 const alternate=[...new Map([...supplied,...(fallback[r.id]?.hits||[]).map(t=>({id:t.id,t}))].map(x=>[x.id,x])).values()]
   .filter(x=>shouldBePlayable(x.t)&&compare(r,x.t).strong).map(x=>x.t);
 const good=shouldBePlayable(current)&&evidence.strong;
 const same=alternate.some(t=>t.isrc&&current?.isrc&&t.isrc===current.isrc);
 if(good || (shouldBePlayable(current)&&evidence.compatible&&same)){
  if(renorm(r.spotify_id)){
   changes.push({row:r,link:url(r.existing),reason:'Spotify URL formátum javítva'});
   emit(r,'Formátum javítása',current,alternate);
  }else if(supplied.some(x=>x.id!==r.existing)){
   const others=supplied.filter(x=>x.id!==r.existing&&x.t?.id);
   const allSame=others.length>0&&others.every(x=>x.t.isrc&&current.isrc&&x.t.isrc===current.isrc);
   const distinctValid=others.some(x=>x.t.isrc!==current.isrc&&shouldBePlayable(x.t)&&compare(r,x.t).strong);
   emit(r,allSame?'Ugyanaz a felvétel, meglévő link marad':distinctValid?'Másik kiadás is illik, a meglévő játszható':'A jelenlegi felvétel igazolt',current,alternate);
  }else emit(r,'Igazolt jelenlegi link',current,alternate);
  continue;
 }
 if(r.existing && (!current||current.retryable)){
  if(renorm(r.spotify_id)){
   changes.push({row:r,link:url(r.existing),reason:'Spotify URL formátum javítva'});
   emit(r,'Formátum javítása; a felvétel nem ellenőrizhető',current,alternate);
  }else emit(r,'A Spotify-adat nem volt lekérdezhető, az ID az exportban sincs',current,alternate);
  continue;
 }
 const linkedFrom=r.existing&&current?.id!==r.existing&&shouldBePlayable(current)&&evidence.strong;
 const available=[...new Map(alternate.map(t=>[t.id,t])).values()].filter(t=>t.id!==r.existing && !(claimed.get(t.id)||[]).some(owner=>owner!==r.id));
 if(linkedFrom && !(claimed.get(current.id)||[]).some(owner=>owner!==r.id))available.unshift(current);
 const byRecording=new Map();
 for(const t of available){
  const c=compare(r,t), k=t.isrc||t.id;
  const score=Number(c.album)*12+Number(c.year===r.year)*8+Number(t.albumType!=='compilation')*2;
  if(!byRecording.has(k)||byRecording.get(k).score<score)byRecording.set(k,{t,score});
 }
 const sorted=[...byRecording.values()].sort((a,b)=>b.score-a.score);
 const replacement=sorted.length===1?sorted[0].t:(sorted[0]?.score>=8&&sorted[0]?.score>sorted[1]?.score?sorted[0].t:null);
 const clearlyDifferent=Boolean(current?.id&&!current.viaExport&&(!evidence.exact&&!evidence.sameCore)&&!compact(current.title).includes(compact(r.title))&&!compact(r.title).includes(compact(current.title)));
 const definitelyBad=!r.existing||!shouldBePlayable(current)||evidence.cover||evidence.broadLive||clearlyDifferent;
 const blockedYear=replacement&&Number(replacement.date?.slice(0,4))<r.year-2;
 const questionableUpgrade=Boolean(r.existing && evidence.compatible && shouldBePlayable(current));
 const knownDuplicate=!r.spotify_id?.trim()&&['Omega|Petróleumlámpa','The Prodigy|Firestarter','Big Bang|Bang Bang Bang','Pitbull|Give Me Everything'].includes(r.artist+'|'+r.title);
 if(knownDuplicate)emit(r,'A dalhoz másik katalógusrekord tartozik; külön linket nem választottam',current,alternate);
 else if(replacement&&definitelyBad&&!blockedYear&&!questionableUpgrade){
  changes.push({row:r,link:url(replacement.id),reason:r.spotify_id?.trim()?'Igazolt cserelink':'Igazolt új link'});
  emit(r,'Igazolt javítás',current,[replacement,...available.filter(t=>t.id!==replacement.id)]);
 }else if(r.existing&&evidence.compatible && shouldBePlayable(current))emit(r,'Név- vagy címváltozat; a meglévő link megtartva',current,alternate);
 else {
  const status=available.length?'Több kiadás vagy eltérő év/előadó; ellenőrizendő':!r.spotify_id?.trim()?'A javasolt link nem igazolja az eredeti felvételt':!r.existing?'Érvénytelen Spotify-azonosító':!shouldBePlayable(current)?'A hivatkozás nem elérhető a magyar Spotify-on':'A meglévő link adatai eltérnek a katalógustól';
  emit(r,status,current,[...available,...supplied.filter(x=>x.t?.id&&!available.some(t=>t.id===x.t.id)).map(x=>x.t)].slice(0,5));
  if(!fallback[r.id] && (definitelyBad || !r.existing))searches.push(r);
 }
}
const destinations=new Map();
for(const c of changes)destinations.set(c.link,(destinations.get(c.link)||0)+1);
const accepted=changes.filter(c=>{
 if(destinations.get(c.link)===1||c.reason==='Spotify URL formátum javítva')return true;
 report.find(r=>r.id===c.row.id).status='A javasolt link több katalógusrekordhoz illik';
 return false;
});
assert.equal(report.length,rows.length);
fs.writeFileSync('.spotify-all-plan.json',JSON.stringify({accepted,report,searches}));
const counts={};
for(const r of report)counts[r.status]=(counts[r.status]||0)+1;
const liveRows=rows.filter(r=>r.spotify_id?.trim());
console.log({counts,accepted:accepted.length,searches:searches.length,
 apiResponses:Object.values(links).filter(t=>!t.retryable).length,
 apiExisting:liveRows.filter(r=>links[r.existing]&&!links[r.existing].retryable).length,
 exportExisting:liveRows.filter(r=>resolve(r.existing)?.viaExport).length,
 noEvidenceExisting:liveRows.filter(r=>!resolve(r.existing)||resolve(r.existing)?.retryable).length});
