// Desktop, touch laptop, two-thumb landscape and rotated-phone fallback.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const base=process.env.GAME_URL||'http://127.0.0.1:38177/rim-rush/';
const server=process.env.GAME_URL?null:require('./preview.cjs');
async function exercise(){
 const browser=await chromium.launch({channel:'chrome'}),errors=[];
 try{
  for(const [width,height,device] of [[1366,768,'pc'],[1175,724,'hybrid'],[844,390,'phone'],[375,812,'phone'],[568,265,'phone']]){
   const phone=device==='phone',touch=device!=='pc';
   const pg=await browser.newPage({viewport:{width,height},screen:{width,height},hasTouch:touch,isMobile:phone,deviceScaleFactor:1,serviceWorkers:'block'});
   pg.setDefaultTimeout(13000);
   pg.on('pageerror',e=>errors.push(e.message));
   await pg.addInitScript(()=>Object.defineProperty(document,'fullscreenEnabled',{value:false}));
   await pg.goto(base,{timeout:120000});
   const press=sel=>phone?pg.tap(sel):pg.click(sel);
   const kb=pg.keyboard;
   if(phone)await press('#help');else await kb.press('h');
   await pg.waitForSelector('#guide');
   assert.match(await pg.textContent('#guide'),/背身/);
   await press('#tryNow');
   await pg.waitForFunction(()=>playing&&state.mode==='gym'&&state.frame>=3);
   assert.equal(await pg.isVisible('#keyHelp'),!phone);
   const keys=await pg.evaluate(()=>Array.from(document.querySelectorAll('#pad button'),el=>
    [el.dataset.key,getComputedStyle(el,':before').display!=='none']));
   assert.deepEqual(keys,['J','K','U','I','O','L'].map(k=>[k,!phone]));
   assert.equal(await pg.textContent('.team .fuel b'),'100');
   if(!phone){
    await kb.down('Shift');await kb.down('d');
    await pg.waitForFunction(()=>state.p[0].sprinting&&state.p[0].stamina<96);
    await kb.up('Shift');
    await pg.waitForFunction(()=>!state.p[0].sprinting&&state.p[0].vx>0);
    await kb.up('d');await pg.waitForFunction(()=>state.p[0].vx===0);
    await kb.press('l');await pg.waitForFunction(()=>state.p[0].post>0);
    assert.equal(await pg.textContent('#burst span'),'转身');
    await kb.press('Space');
    await pg.waitForFunction(()=>state.p[0].act?.backdown);
    assert.equal(await pg.evaluate(()=>state.p[0].act.key),'shoot');
    await kb.press('h');await pg.waitForFunction(()=>paused&&modal.open&&!!$('#guide'));
    const tick=await pg.evaluate(()=>state.frame);await pg.waitForTimeout(100);
    assert.equal(await pg.evaluate(()=>state.frame),tick);
    await kb.press('h');await pg.waitForFunction(()=>!paused&&!modal.open);
    await kb.press('Escape');await press('#how');await pg.waitForSelector('#guide');await press('#ok');
    await press('#keyHelp');await press('#ok')
   }else{
    const cd=await pg.context().newCDPSession(pg);
    const input=(type,touchPoints)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints});
    const center=(el,id)=>({x:el.x+el.width/2,y:el.y+el.height/2,id});
    const stick=await pg.locator('#joystick').boundingBox(),tip=center(stick,1);
    const axis=width>height?'x':'y',origin=tip[axis];
    const move=distance=>{tip[axis]=origin+stick.width*distance;return input('touchMove',[tip])};
    await input('touchStart',[tip]);await move(.34);
    await pg.waitForFunction(()=>state.p[0].vx>3);
    assert.equal(await pg.evaluate(()=>state.p[0].sprinting),false);
    await move(.485);await pg.waitForFunction(()=>state.p[0].sprinting&&state.p[0].stamina<98);
    await move(.37);assert.equal(await pg.locator('#joystick').evaluate(el=>el.classList.contains('boost')),true);
    await move(.29);await pg.waitForFunction(()=>!state.p[0].sprinting);
    await move(.49);await pg.waitForFunction(()=>state.p[0].sprinting);
    await input('touchStart',[tip,center(await pg.locator('#post').boundingBox(),2)]);
    await pg.waitForFunction(()=>state.p[0].post>0&&!state.p[0].sprinting&&state.p[0].vx>0);
    await input('touchEnd',[]);
    await pg.waitForFunction(()=>controls.stick.x===0&&!document.querySelector('.press'));
    await press('#burst');await pg.waitForFunction(()=>state.p[0].act?.form==='spin'||state.p[0].turn>0);
    await pg.waitForFunction(()=>state.p[0].post===0&&state.p[0].turn>0);
    await press('#pause');await press('#how');
    for(const tab of [0,1,2]){
     await press('[data-guide="'+tab+'"]');
     assert.equal(await pg.getAttribute('#guide','data-view'),String(tab));
     assert.ok(await pg.evaluate(()=>modal.scrollHeight-modal.clientHeight<=2),'guide should fit '+width+' tab '+tab)
    }
    await press('#ok')
   }
   await pg.waitForFunction(()=>!paused&&!modal.open);
   await press('#repeat');await pg.waitForFunction(()=>state.p[0].stamina===100&&state.p[0].vx===0&&!state.p[0].post);
   await press('#lab');await pg.waitForSelector('#lessonGrid');
   assert.ok(await pg.evaluate(()=>modal.scrollHeight-modal.clientHeight<=1),'training overlay '+width);
   await press('[data-lesson="1"]');
   await pg.waitForFunction(()=>state.gym.lesson===1&&state.frame-state.gym.begin>=33);
   if(phone)await pg.tap('#post');else await kb.press('l');
   await pg.waitForFunction(()=>state.gym.passes>=1);
   for(const id of [2,3,4]){
    await press('#lab');await press('[data-lesson="'+id+'"]');
    await pg.waitForFunction(n=>state.gym.lesson===n&&state.gym.tries===0&&state.owner===(n>=3?1:0),id);
    assert.equal(await pg.locator('#lab').isVisible(),true)
   }
   await press('#partner');
   await pg.waitForFunction(()=>!state.gym.lesson&&state.gym.partner===0&&state.owner===0);
   await pg.close();console.log(width+'x'+height,device,'stamina, post, follow-up, keycaps and guided practice passed')
  }
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
}
exercise().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server?.close());
