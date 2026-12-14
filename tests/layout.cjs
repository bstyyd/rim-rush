// Compare the editable control centres with the real touch targets. Also run
// against an installed copy via GAME_URL or a different engine via --webkit.
'use strict';
const {chromium,webkit}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),path=require('node:path');
const url=process.env.GAME_URL||pathToFileURL(path.resolve(__dirname,'../index.html')).href;
const safari=process.argv.includes('--webkit');
const ids=['joystick','shoot','skill','heat','post','burst','rush'];
const key=id=>'[data-control="'+id+'"]';
async function run(){
 const browser=await(safari?webkit.launch():chromium.launch({channel:'chrome'}));
 const errors=[];
 try{
  for(const [width,height,notch] of [[844,390,0],[568,265,0],[390,844,0],[852,393,59],[1280,573,0]]){
   const portrait=height>width;
   const pg=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,deviceScaleFactor:1,
    userAgent:'Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 Chrome/137.0.0.0 Mobile Safari/537.36'});
   pg.on('pageerror',e=>errors.push(e.message));pg.setDefaultTimeout(19000);
   await pg.addInitScript(()=>Object.defineProperty(document,'fullscreenEnabled',{value:false}));
   const cd=safari?null:await pg.context().newCDPSession(pg);
   if(cd&&notch)await cd.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:0,right:notch,left:notch,bottom:21}});
   await pg.goto(url,{waitUntil:'commit',timeout:100000});
   await pg.waitForSelector('#settings',{timeout:95000});
   const tap=sel=>pg.tap(sel);
   const get=sel=>pg.locator(sel).boundingBox();
   const point=(r,id=1)=>({x:r.x+r.width/2,y:r.y+r.height/2,id});
   const touch=(type,touchPoints)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints});
   async function slide(rect,x,y){
    const a=point(rect);
    await touch('touchStart',[a]);
    for(let i=1;i<=5;i++)await touch('touchMove',[{x:a.x+(x-a.x)*i/5,y:a.y+(y-a.y)*i/5,id:1}]);
    await touch('touchEnd',[])
   }
   const edit=async()=>{await tap('#layoutButton');await pg.waitForSelector('#layoutSize')};
   const boxes=async editing=>Promise.all(ids.map(id=>get(editing?key(id):'#'+id)));
   const safe=async()=>{
    const list=await boxes(true);
    const border=await get('#layoutPanel .bound');
    for(const [i,r] of list.entries()){
     assert.ok(r.width>=39.9&&r.x>=border.x-.6&&r.y>=border.y-.6&&
      r.x+r.width<=border.x+border.width+.6&&r.y+r.height<=border.y+border.height+.6,ids[i]+' out of bounds '+JSON.stringify(r));
     for(const q of list.slice(0,i))assert.ok(Math.hypot(point(q).x-point(r).x,point(q).y-point(r).y)>(q.width+r.width)/2+4,'overlapping controls')
    }
    assert.ok(await pg.evaluate(()=>modal.scrollHeight<=modal.clientHeight+1&&modal.scrollWidth<=modal.clientWidth+1));
    return list
   };
   await tap('#settings');await edit();
   const initial=await safe();
   if(cd){
    const slider=await get('#layoutSize');
    await slide(slider,portrait?point(slider).x:slider.x+slider.width*.88,portrait?slider.y+slider.height*.88:point(slider).y);
    assert.ok(Number(await pg.inputValue('#layoutSize'))>=120,'slider');
    const after=await safe();assert.ok(after[1].width>initial[1].width);
    assert.equal(after[0].width,initial[0].width);assert.equal(after[5].width,initial[5].width);
    await slide(after[0],portrait?width*.35:width*.27,portrait?height*.27:height*.65);
    const moved=await safe();
    assert.ok(Math.hypot(moved[0].x-initial[0].x,moved[0].y-initial[0].y)>4,'stick did not move');
    await slide(moved[0],1,portrait?1:height-1);await safe();
    // Drag a second control to the upper inward corner, then outside the far edge.
    await slide(moved[3],portrait?width-1:width*.49,portrait?height*.49:1);
    const next=await safe();
    assert.ok(Math.hypot(next[3].x-moved[3].x,next[3].y-moved[3].y)>15,'button did not move');
    await slide(next[2],width-1,portrait?height-1:1);await safe()
   }
   await tap(key('burst'));await tap('#smaller');await tap('#smaller');
   assert.equal(await pg.inputValue('#layoutSize'),'90');
   const saved=await safe();await tap('#layoutSave');await tap('#doneSettings');
   await pg.reload({waitUntil:'domcontentloaded',timeout:95000});
   await tap('#settings');await edit();assert.deepEqual(await safe(),saved);
   await tap('#layoutReset');assert.deepEqual(await safe(),initial);
   await tap('#layoutCancel');await tap('#doneSettings');
   await tap('#level');await tap('[data-level="3"]');await tap('#play');
   await pg.waitForFunction(()=>playing&&state.frame>3);
   assert.deepEqual(await boxes(false),saved);
   assert.equal(await pg.isVisible('#keyHelp'),false);
   if(cd){
    const stick=point(saved[0]),shot=point(saved[1],2);
    await touch('touchStart',[stick]);
    stick[portrait?'y':'x']-=saved[0].width*.37;
    await touch('touchMove',[stick]);
    await pg.waitForFunction(()=>controls.stick.x<-.9&&joystick.classList.contains('boost'));
    await touch('touchStart',[stick,shot]);
    await pg.waitForFunction(()=>!!Hoops.meter(state,0)&&controls.stick.x<-.9);
    await touch('touchEnd',[]);
    await pg.waitForFunction(()=>!document.querySelector('.press')&&controls.stick.x===0)
   }
   await tap('#pause');await edit();assert.deepEqual(await safe(),saved);
   if(width===844){
    await pg.setViewportSize({width:390,height:844});await pg.waitForTimeout(240);await safe();
    await pg.setViewportSize({width,height});await pg.waitForTimeout(240);assert.deepEqual(await safe(),saved)
   }
   await tap('#layoutReset');await tap('#layoutSave');await tap('#resume');
   assert.deepEqual(await pg.evaluate(()=>prefs.layout),{});
   assert.deepEqual(await get('#joystick'),initial[0]);assert.deepEqual(await get('#shoot'),initial[1]);
   await pg.close();console.log(width+'x'+height,'safe bounds, preview, persistence, cancel and restore passed')
  }
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
