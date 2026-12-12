// Draw all signatures with the shipped pose rig and the two directional kits.
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),path=require('node:path'),assert=require('node:assert/strict');
const source=process.env.GAME_URL||pathToFileURL(path.resolve(__dirname,'../index.html')).href;
async function run(){
 const browser=await chromium.launch({channel:'chrome'});
 const errors=[];
 try{
  const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:667,height:320}});
  page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000);
  await page.goto(source);
  await page.evaluate(()=>Object.defineProperty(document,'fullscreenEnabled',{value:false}));
  await page.tap('#rival');await page.tap('[aria-label="亚历山大"]');await page.tap('.plate.right .moves');
  await page.tap('#drill');await page.waitForFunction(()=>training()&&state.p[0].id===5);
  await page.tap('#pause');
  await page.tap('#bgm');assert.equal(await page.getAttribute('#bgm','aria-pressed'),'true');
  await page.tap('#resume');await page.waitForTimeout(1450);
  await page.tap('#pause');await page.tap('#allSound');
  assert.equal(await page.getAttribute('#allSound','aria-pressed'),'false');
  await page.tap('#quit');
  const verification=await page.evaluate(async()=>{
   await Promise.all([...stages.map((s,i)=>getStage(i)),...faces,...roster.flatMap(p=>[matchupArt(p.id,0).sprite,matchupArt(p.id,1).sprite])].map(im=>im.decode()));
   const misfit=[];
   for(const p of roster){
    moves(p.id);
    if(modal.scrollHeight>modal.clientHeight+1||document.querySelectorAll('.tech').length!==3)misfit.push(p.title)
   }
   hide();difficulty=1;
   start();paused=true;
   return misfit
  });
  assert.deepEqual(verification,[]);
  for(let id=0;id<12;id++){
   const report=await page.evaluate(id=>{
    const shots=[];
    const side=id%2;
    choices=side?[0,id]:[id,1];stage=id%stages.length;
    setupControls();
    for(const [slot,move] of Fight.skills[id].entries()){
     state=Fight.create(...choices);
     const p=state.p[side],q=state.p[1-side];
     const dist=move.pose==='block'?109:240;
     p.x=side?640+dist*.5:640-dist*.5;q.x=1280-p.x;p.energy=4;
     Renderer.reset();let hit=false;
     const key=['s1','s2','ult'][slot];
     for(let n=0;n<94;n++){
      const act=[{},{}];act[side][key]=!n;
      if(move.pose==='block')act[1-side].atk=n===4;
      Fight.step(state,...act);
      const wire=JSON.parse(JSON.stringify(worldPacket(state.events)));
      if(!validWorld(wire))throw Error('Invalid room frame for player '+id+' slot '+slot+' at '+n+' pose '+p.pose);
      for(const ev of state.events){
       if(ev.type==='hit'&&ev.side===side)hit=true;
       Renderer.event(ev,state);
       if(ev.type==='ult')for(let i=0;i<12;i++)Renderer.paint(state,48,side,0,false)
      }
      if(n%3===0){Renderer.paint(state,48,side,0,false);updateHUD()}
     }
     shots.push(hit)
    }
    return shots
   },id);
   assert.deepEqual(report,[true,true,true],'unreachable move '+id);
   console.log('Rendered',id,report);
  }
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e.message);process.exitCode=1})
