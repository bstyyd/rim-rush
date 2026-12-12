// Chrome's service worker must serve every court and both sides of every jersey.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const base=process.env.GAME_URL||'http://127.0.0.1:38177/rim-rush/';
const server=process.env.GAME_URL?null:require('./preview.cjs');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 const errors=[];
 try{
  const pg=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
  pg.on('pageerror',err=>errors.push(err.message));pg.setDefaultTimeout(14000);
  await pg.goto(base);
  const bundle=base.startsWith('file:');
  if(!bundle){
   await pg.waitForFunction(()=>navigator.serviceWorker.controller!==null,{},{timeout:75000});
   const count=await pg.evaluate(async()=>{const list=await caches.keys();return (await (await caches.open(list.find(k=>k.startsWith('rim-rush:')))).keys()).length});
   assert.ok(count>=60);
   console.log(count,'cached assets')
  }
  await pg.context().setOffline(true);
  await pg.reload({waitUntil:'load'});
  const report=await pg.evaluate(async()=>{
   await Promise.all([document.fonts.ready,...Array.from(document.images,im=>im.decode())]);
   const kits=new Set(),courts=new Set();
   for(let i=0;i<stages.length;i++){
    changeMap(i);
    await getStage(i).decode();await document.querySelector('#mapPick img').decode();
    courts.add(getStage(i).getAttribute('src'))
   }
   for(let i=0;i<12;i++){
    choices=[i,(i+1)%12];refresh();
    await Promise.all(Array.from(document.querySelectorAll('.star img'),im=>im.decode()));
    for(const img of document.querySelectorAll('.star img'))kits.add(img.src);
    if(!roster[i].title||!roster[i].full||!Fight.skills[i].every(m=>m.name&&m.desc))throw Error('missing player details')
   }
   return [kits.size,courts.size,document.querySelectorAll('.pick').length]
  });
  assert.deepEqual(report,[23,9,12]);
  await pg.tap('#level');await pg.tap('[data-level="3"]');await pg.tap('#play');
  await pg.tap('#ult');await pg.waitForFunction(()=>bestDamage>0);
  assert.equal(await pg.evaluate(()=>navigator.onLine),false);
  assert.deepEqual(errors,[]);
  console.log('Passed offline reload, 12 picks, 23 directional images, 9 venues and playable ultimate')
 }finally{server?.close();await browser.close()}
})().catch(e=>{console.error(e);server?.close();process.exitCode=1});
