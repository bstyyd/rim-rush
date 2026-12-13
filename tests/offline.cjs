// Chrome's service worker must serve every court and both sides of every jersey.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const base=process.env.GAME_URL||'http://127.0.0.1:38177/rim-rush/';
const server=process.env.GAME_URL?null:require('./preview.cjs');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 const errors=[];
 try{
  const pg=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
  pg.on('pageerror',err=>errors.push(err.message));pg.setDefaultTimeout(30000);pg.setDefaultNavigationTimeout(180000);
  await pg.goto(base);
  const bundle=base.startsWith('file:');
  if(!bundle){
   const heads=await pg.evaluate(()=>performance.getEntriesByType('resource').filter(e=>/\/h\d+\.webp/.test(e.name)).length);
   assert.ok(heads<=12,'Unselected roster pages loaded '+heads+' faces');
   if(await pg.evaluate(()=>!!offlineAction)){
    await pg.tap('#settings');await pg.tap('#offlineNote');await pg.tap('#doneSettings')
   }
   await pg.waitForFunction(()=>navigator.serviceWorker.controller!==null,{},{timeout:process.env.GAME_URL?1800000:75000});
   const count=await pg.evaluate(async()=>{const list=await caches.keys();return (await (await caches.open(list.find(k=>k.startsWith('rim-rush:')))).keys()).length});
   assert.ok(count>=187);
   console.log(count,'cached assets')
  }
  await pg.context().setOffline(true);
  await pg.reload({waitUntil:'load'});
  if(!bundle){
   const result=await pg.evaluate(async()=>{
    const ranges=['bytes=0-1','bytes=-128','bytes=9999999-'];
    return Promise.all(ranges.map(async range=>{
     const r=await fetch('assets/music3.mp3',{headers:{Range:range}});
     return [r.status,(await r.arrayBuffer()).byteLength]
    }))
   });
   assert.deepEqual(result,[[206,2],[206,128],[416,0]])
  }
  const report=await pg.evaluate(async()=>{
   await Promise.all([document.fonts.ready,...Array.from(document.images,im=>im.decode())]);
   const kits=new Set(),courts=new Set();
   for(let i=0;i<stages.length;i++){
    changeMap(i);
    await getStage(i).decode();await document.querySelector('#mapPick img').decode();
    courts.add(getStage(i).getAttribute('src'))
   }
   for(let i=0;i<roster.length;i++){
    choices=[i,(i+1)%roster.length];refresh();
    await Promise.all(Array.from(document.querySelectorAll('.star img'),im=>im.decode()));
    for(const img of document.querySelectorAll('.star img'))kits.add(img.src);
    if(!roster[i].title||!roster[i].full||![roster[i].off,roster[i].def,roster[i].heat].every(m=>m.label&&m.description))throw Error('missing player details')
   }
   choices=[0,1];refresh();
   return [kits.size,courts.size,document.querySelectorAll('.pick').length]
  });
  assert.deepEqual(report,[77,9,10]);
  await pg.tap('#jukebox');await pg.tap('[data-track="9"]');
  await pg.waitForFunction(()=>Deck.info().playing&&Deck.info().active===9&&Sfx.audience);
  await pg.tap('.x');
  await pg.tap('#level');await pg.tap('[data-level="3"]');await pg.tap('#play');
  await pg.tap('#skill');await pg.waitForFunction(()=>state.stats[0].dunks===1);
  assert.equal(await pg.evaluate(()=>navigator.onLine),false);
  assert.deepEqual(errors,[]);
  console.log('Passed offline reload, 39 picks, 77 directional images, 9 venues, music and a signature dunk')
 }finally{server?.close();await browser.close()}
})().catch(e=>{console.error(e);server?.close();process.exitCode=1});
