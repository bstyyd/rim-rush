// Check touch targets at the edges of notched screens in both orientations.
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),path=require('node:path');
const assert=require('node:assert/strict');
const url=process.env.GAME_URL||pathToFileURL(path.resolve(__dirname,'../index.html')).href;
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 const failures=[];
 try{
 for(const [width,height,top,right,bottom,left] of [[852,393,0,59,21,59],[844,300,0,47,21,47],[780,290,0,44,21,44],[736,280,0,32,15,32],[390,844,47,0,34,0],[375,812,44,0,34,0],[915,412,0,0,0,40]]){
  const pg=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width,height},deviceScaleFactor:2});
  pg.setDefaultTimeout(15000);
  const cdp=await pg.context().newCDPSession(pg);
  await pg.goto(url);
  await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top,right,bottom,left}});
  await pg.evaluate(()=>Object.defineProperty(document,'fullscreenEnabled',{value:false}));
  await pg.waitForTimeout(240);
  const check=async(sel,stage)=>{
   const out=await pg.evaluate(({top,right,bottom,left,width,height,sel})=>{
    const data=[];
    for(const el of document.querySelectorAll(sel)){
     const r=el.getBoundingClientRect();
     const d=Math.min(r.x-left,r.y-top,width-right-r.right,height-bottom-r.bottom);
     if(d<-1)data.push((el.id||el.className)+' '+Math.round(d))
    }
    if(modal.open&&modal.scrollHeight>modal.clientHeight+1)data.push('scroll '+(modal.scrollHeight-modal.clientHeight));
    return data
   },{top,right,bottom,left,width,height,sel});

   if(out.length)failures.push([width,stage,out])
  };
  await check('#level,#play,#online,#mapPick,#full,nav button,.pick,#random','lobby');
  await pg.tap('#mapPick');await check('#randomMap,.mapCard,.x','map');await pg.tap('.x');
  await pg.tap('#online');await check('#digits button,#join,#create,.x','room');await pg.tap('.x');
  await pg.tap('.plate:not(.right) .moves');await check('#drill,#demo,#ok,.x','moves');
  await pg.tap('#demo');await pg.waitForFunction(()=>demonstrating&&demoTick>0);
  await check('#coach,#pad button,#joystick,#pause,.meter','arena');
  await pg.tap('#pause');await check('#repeatDemo,#resume,#quit,.x','pause');
  await pg.tap('#padSize');await pg.tap('#resume');
  await check('#coach,#pad button,#joystick,#pause,.meter','large');
  await pg.tap('#pause');await pg.tap('#quit');
  console.log('Checked',width,height,await pg.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--pad')));
  await pg.close()
 }
 console.log(JSON.stringify(failures));assert.equal(failures.length,0)
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
