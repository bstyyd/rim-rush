// Headless Chrome touch events exercise both native landscape and the rotated fallback.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const base=process.env.GAME_URL||'http://127.0.0.1:38177/rim-rush/';
const server=process.env.GAME_URL?null:require('./preview.cjs');
async function test(){
 const browser=await chromium.launch({channel:'chrome'});
 const errors=[];
 try{
  for(const [width,height] of [[844,390],[390,844],[667,320],[360,740],[915,412],[1024,768],[568,265],[740,280]]){
   const pg=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width,height},deviceScaleFactor:1});
   pg.on('pageerror',e=>errors.push(e.message));pg.setDefaultTimeout(14000);
   await pg.goto(base);
   await pg.evaluate(()=>{Object.defineProperty(document,'fullscreenEnabled',{value:false})});
   const check=async selector=>{
    const r=await pg.locator(selector).boundingBox();
    assert.ok(r&&r.x>=-.5&&r.y>=-.5&&r.x+r.width<=width+1&&r.y+r.height<=height+1,selector+' off screen '+JSON.stringify(r));return r
   };
   await check('#play');await check('#online');await check('.pick:last-child');await check('#mapPick');
   await pg.tap('#mapPick');await check('#randomMap');await check('[data-stage="8"]');await pg.tap('[data-stage="8"]');
   await pg.tap('[aria-label="詹姆斯 · 觉醒"]');await pg.tap('#rival');await pg.tap('[aria-label="汤普森"]');
   assert.deepEqual(await pg.evaluate(()=>[stage,...choices]),[8,10,2]);
   await pg.tap('#play');await pg.waitForFunction(()=>playing&&state?.frame>0);
   const js=await check('#joystick'),skill=await check('#s1');
   for(const k of ['atk','evade','s2','ult'])await check('#'+k);
   const cd=await pg.context().newCDPSession(pg);
   const touch=(type,touchPoints)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints});
   const center=(b,id)=>({x:b.x+b.width/2,y:b.y+b.height/2,id});
   let pos=center(js,1),tap=center(skill,2);
   await touch('touchStart',[pos]);
   const toRight=width>height?'x':'y';
   pos[toRight]+=js.width*.34;
   await touch('touchMove',[pos]);
   await pg.waitForFunction(()=>stickX>.85&&Math.abs(stickY)<.1&&state.p[0].x>400);
   await touch('touchStart',[pos,tap]);
   await pg.waitForFunction(()=>state.p[0].cd[0]>0&&stickX>.8);
   await touch('touchEnd',[]);
   await pg.waitForFunction(()=>stickX===0&&!held.s1);
   const floating=width>height?{x:width*.27,y:height*.62,id:3}:{x:width*.38,y:height*.27,id:3};
   await touch('touchStart',[floating]);
   await pg.waitForFunction(()=>stickId!==null&&joystick.style.transform.includes('translate'));
   const depth=width>height?'y':'x';
   floating[depth]+=(width>height?1:-1)*js.width*.34;await touch('touchMove',[floating]);
   await pg.waitForFunction(()=>stickY>.8&&Math.abs(stickX)<.15);
   await touch('touchEnd',[]);await pg.waitForFunction(()=>stickY===0&&joystick.style.transform==='');
   await pg.tap('#pause');await pg.waitForFunction(()=>paused);
   await check('#resume');await check('#padSize');await pg.tap('#padSize');
   assert.ok((await check('#s1')).width>skill.width);
   for(const k of ['atk','evade','s2','ult','joystick'])await check('#'+k);
   await pg.tap('#padSize');assert.ok((await check('#s1')).width<skill.width);
   await pg.tap('#padSize');assert.equal((await check('#s1')).width,skill.width);
   await pg.tap('#quit');
   await pg.waitForFunction(()=>!playing);
   await pg.tap('#online');await check('#join');await check('#digits button:last-child');
   for(const n of '123456')await pg.tap('#digits button:nth-child('+n+')');
   assert.equal(await pg.inputValue('#number'),'123456');
   await pg.tap('#digits button:last-child');await pg.tap('#digits button:nth-child(11)');
   assert.equal(await pg.inputValue('#number'),'123450');
   await pg.tap('#digits button:nth-child(10)');assert.equal(await pg.inputValue('#number'),'');await pg.tap('.x');
   await pg.tap('#level');await check('[data-level="3"]');await pg.tap('[data-level="3"]');
   await pg.tap('#play');await pg.waitForFunction(()=>training()&&state.frame>1&&state.p[0].energy===4);
   await pg.tap('#ult');await pg.waitForFunction(()=>bestDamage>=50&&state.p[0].energy===4&&state.time===4500);
   await pg.tap('#pause');await check('#quit');await pg.tap('#spar');
   await pg.waitForFunction(()=>!paused&&sparring&&state.frame>1);
   await pg.tap('#pause');await pg.tap('#resetDrill');await pg.waitForFunction(()=>!paused&&state.frame<25);
   await pg.tap('#pause');await pg.tap('#quit');await pg.waitForFunction(()=>!playing);
   assert.equal(await pg.evaluate(()=>document.querySelector('#modal').open),false);
   console.log(width+'x'+height,'passed touch, joystick, skill, practice, keypad, map, pause and lobby');
   await pg.close()
  }
  assert.deepEqual(errors,[])
 }finally{await browser.close();server?.close()}
}
test().catch(e=>{console.error(e);server?.close();process.exitCode=1});
