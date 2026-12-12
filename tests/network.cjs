// Delay both directions, then cross "cancel" and "ready" messages during
// the pre-match handshake. Launches two mobile browser contexts on loopback.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {openLan}=require('../tools/lan.cjs');
const server=openLan('127.0.0.1',0);
async function run(){
 const browser=await chromium.launch({channel:'chrome'});
 const pages=[],errors=[];
 try{
  const url='http://127.0.0.1:'+server.address().port+'/rim-rush/';
  for(let i=0;i<2;i++){
   const pg=await browser.newPage({isMobile:true,hasTouch:true,viewport:i?{width:390,height:844}:{width:844,height:390}});
   pages.push(pg);pg.on('pageerror',e=>errors.push(e.message));pg.setDefaultTimeout(15000);
   await pg.addInitScript(()=>{
    window.WebSocket=class Delayed extends WebSocket{
     send(data){
      if(typeof data==='string'&&data.startsWith('["play"')){
       setTimeout(()=>{if(this.readyState===1)super.send(data)},90)
      }else super.send(data)
     }
    };
    Object.defineProperty(document,'fullscreenEnabled',{value:false})
   })
  }
  const [a,b]=pages;
  const both=(fn)=>Promise.all(pages.map(fn));
  await a.goto(url+'#phones');
  assert.equal(await a.textContent('#wifiAddress'),url);
  assert.equal(await a.locator('#inviteQR svg').count(),1);
  await a.tap('#wifiHost');
  await a.waitForFunction(()=>document.querySelector('#roomCode')?.textContent.length===6);
  const code=await a.textContent('#roomCode');
  await b.goto(url+'#room='+code);
  await b.tap('#join');
  await both(pg=>pg.waitForFunction(()=>linked&&roundtrip>150));
  await a.tap('#play');await b.waitForFunction(()=>ready[0]);
  await b.evaluate(()=>{toggleReady();toggleReady()});
  await a.waitForFunction(()=>offer!==null);
  await a.waitForFunction(()=>offer===null&&!ready[1]);
  await both(pg=>pg.waitForFunction(()=>!playing&&ready[0]&&!ready[1]));
  console.log('Cancellation before guest confirmation was respected.');
  // A second sequence replaces the fighter before a stale offer arrives.
  await b.evaluate(()=>{toggleReady();toggleReady();select(2);toggleReady()});
  await both(pg=>pg.waitForFunction(()=>playing&&state.frame>0&&session===1&&choices[1]===2));
  // The guest should see the first step before the delayed authoritative round trip.
  await b.evaluate(()=>{
   const original=Renderer.paint;
   window.startX=state.p[1].x;
   window.earlyStep=false;
   Renderer.paint=(s,...args)=>{
    if(s.p[1].x<window.startX-1&&state.p[1].x===window.startX)window.earlyStep=true;
    window.seenX=s.p[1].x;
    original(s,...args)
   }
  });
  await b.keyboard.down('a');
  await b.waitForFunction(()=>window.earlyStep);
  await b.waitForFunction(()=>state.p[1].x<window.startX-22);
  await b.keyboard.up('a');
  await both(pg=>pg.waitForFunction(()=>state.p[1].pose==='idle'&&state.p[1].x<864));
  await b.waitForFunction(()=>Math.abs(window.seenX-state.p[1].x)<.2);
  assert.equal(await a.evaluate(()=>state.p[1].x),await b.evaluate(()=>state.p[1].x));
  console.log('Local movement was visible before the authoritative update and converged after release.');
  await b.tap('#s1');
  await both(pg=>pg.waitForFunction(()=>state.p[1].cd[0]>0&&state.p[0].hp<state.p[0].maxHp));
  await b.tap('#pause');await b.tap('#quit');
  await a.waitForFunction(()=>!linked&&!playing);
  await both(pg=>pg.waitForFunction(()=>!linked&&!playing&&offer===null&&!ready.some(Boolean)));
  console.log('Passed rapid repick, 180 ms simulated RTT, guest shot, and return to lobby.');
  assert.deepEqual(errors,[])
 }catch(e){
   for(const pg of pages)console.log(await pg.evaluate(()=>[linked,ready,session,offer,choices,playing,state?.frame,roundtrip]).catch(()=>null));
   throw e
 }finally{server.stop();await browser.close()}
}
run().catch(e=>{console.error(e.message);server.stop();process.exitCode=1})
