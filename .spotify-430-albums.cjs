const albums = {
  jorja:'00pFpPvvzBOe6ZMNmM6OIB', ossian:'0NcNEsZVJpB63Djskk7Lga',
  pmobil:'1Ce2RLRSJ8MHw1ibILTcPl', jayz:'1AoeV2p2S3OMLulsszLKoA',
  r3hab:'1ItxfUvQVlH7sAybyJ1SpB', crosby:'6APFyabQl2w6j7eb19abyW',
  rush:'3eBrvZnagmIDbdgse7cjI6',
  chicago:'1I5t0om003Ikyhs8Ks3t8C',
  ...Object.fromEntries(process.argv.slice(2).map((id,i)=>['extra'+i,id])),
};
(async () => {
  for (const [name,id] of Object.entries(albums)) {
    const r = await fetch('https://open.spotify.com/embed/album/'+id,{signal:AbortSignal.timeout(12000)});
    const h = await r.text();
    const data = h.match(/<script id="__NEXT_DATA__" type="application\/json">(.*?)<\/script>/s);
    if (!data) { console.log(name,r.status); continue; }
    const item = JSON.parse(data[1]).props?.pageProps?.state?.data?.entity;
    console.log(name, r.status, item?.name, JSON.stringify(item?.trackList?.map(t=>[t.title,t.uri,t.duration])));
  }
})();
