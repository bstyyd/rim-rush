// Play every teaching route through the real practice loop and then take over.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const url=process.env.GAME_URL||'http://127.0.0.1:38177/rim-rush/';
const server=process.env.GAME_URL?null:require('./preview.cjs');
async function verify(){
 const browser=await chromium.launch({channel:'chrome'});
 const errors=[];
 try{
  const pg=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:844,height:390}});
  pg.setDefaultTimeout(16000);
  pg.on('pageerror',e=>errors.push(e.message));
  await pg.goto(url);
  await pg.evaluate(()=>{
   Object.defineProperty(document,'fullscreenEnabled',{value:false});
   const step=Fight.step;
   Fight.step=(...args)=>{
    const s=step(...args);
    if(demonstrating)window.peak=Math.max(window.peak,s.p[0].combo);
    return s
   }
  });
  for(let i=0;i<12;i++){
   if(i===2)await pg.setViewportSize({width:568,height:265});
   if(i===4)await pg.setViewportSize({width:390,height:844});
   if(i===7)await pg.setViewportSize({width:915,height:412});
   if(i===10)await pg.setViewportSize({width:1024,height:768});
   const expected=await pg.evaluate(id=>{window.peak=0;return Drills.routes[id].hits},i);
   await pg.locator('.pick').nth(i).tap();await pg.tap('.plate:not(.right) .moves');
   await pg.tap('#demo');
   await pg.waitForFunction(()=>demonstrating&&demoTick>4);
   const overlap=await pg.evaluate(()=>{
    const rect=el=>el.getBoundingClientRect(),r=rect(coach);
    return [...document.querySelectorAll('#pad button,#joystick')].filter(btn=>{
     const b=rect(btn);return r.bottom>b.top&&r.right>b.left&&r.top<b.bottom&&r.left<b.right
    }).map(b=>b.id)
   });
   assert.deepEqual(overlap,[],'control overlay at player '+i);
   if(process.env.DRILL_CAPTURES)await pg.screenshot({path:'.check/teach'+i+'.png'});
   await pg.waitForFunction(()=>!demonstrating&&!coach.hidden&&coach.textContent.includes('轮到你了'));
   assert.deepEqual(await pg.evaluate(()=>[state.p[0].id,window.peak,bestHits,bestDamage]),[i,expected,0,0]);
   if(i===6){
    await pg.tap('#s1');await pg.waitForFunction(()=>bestDamage===32&&!challenge);
    console.log('Davis counter drill responded to manual input')
   }
   if(i===0||i===11){
    await pg.tap('#pause');await pg.tap('#repeatDemo');
    await pg.waitForFunction(()=>demonstrating&&demoTick<0);
    await pg.tap('#s1');
    await pg.waitForFunction(()=>!demonstrating&&coach.hidden&&state.p[0].skill===0);
   }
   await pg.tap('#pause');await pg.tap('#quit');
   console.log('Player',i,expected,'hits, reset to practice OK')
  }
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
}
verify().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server?.close());
