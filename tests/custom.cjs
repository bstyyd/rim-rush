// A host and a waiting guest share one asymmetric lineup with a chosen CPU.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{once}=require('node:events');
const count=1,cloud=process.argv.includes('--cloud'),peer=cloud||process.argv.includes('--peer');
const ua='Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Mobile Safari/537.36';
async function run(){
 let server,browser,signaling,url=process.env.GAME_URL;
 const errors=[],pages=[],opts={};
 const all=fn=>Promise.all(pages.map(fn));
 try{
  if(!url&&peer){
   server=require('./preview.cjs');url='http://127.0.0.1:38177/rim-rush/'
  }else if(!url){
   server=require('../tools/lan.cjs').openLan('127.0.0.1',0);
   await once(server,'listening');url='http://127.0.0.1:'+server.address().port+'/rim-rush/'
  }
  if(peer&&!cloud){
   const {PeerServer}=require('peer');
   await new Promise(resolve=>PeerServer({host:'127.0.0.1',port:0,path:'/'},s=>{
    signaling=s;Object.assign(opts,{host:'127.0.0.1',port:s.address().port,secure:false,config:{iceServers:[]}});resolve()
   }))
  }
  browser=await chromium.launch({channel:'chrome',args:['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
  const make=async i=>{
   const phone=!i;
   const view=phone?{width:844,height:390}:{width:970,height:545};
   const pg=await browser.newPage({viewport:view,screen:view,deviceScaleFactor:1,isMobile:phone,hasTouch:phone,
    ...(phone?{userAgent:ua}:{}),serviceWorkers:'block'});
   pg.setDefaultTimeout(23000);
   pg.on('pageerror',e=>{errors.push(e.message);if(errors.length<=2)console.error(e.stack)});
   pg.touch=phone;
   pg.pressKey=sel=>phone?pg.tap(sel):pg.click(sel);
   await pg.addInitScript(()=>{
    Object.defineProperty(document,'fullscreenEnabled',{value:false});
    try{localStorage.setItem('rim-rush-settings',JSON.stringify({detail:'economy',muted:true}))}catch{}
   });
   return pg
  };
  pages.push(...await Promise.all(Array.from({length:2*count},(_,i)=>make(i))));
  const load=async(pg,hash='')=>{
   await pg.goto(url+hash,{timeout:180000});
   await pg.waitForSelector('#lobby:visible');
   if(peer&&!cloud)await pg.evaluate(opts=>{
    const open=Rooms.open;Rooms.open=args=>open({...args,peerOptions:opts})
   },opts)
  };
  const [a,g]=pages;
  const snap=async(name)=>{
   if(!process.env.PICS)return;
   await a.waitForTimeout(215);
   await a.screenshot({path:'.check/hoops/'+name+'.png'})
  };
  await load(a);await a.pressKey('#online');await a.pressKey('#customRoom');
  await snap('create340');await a.pressKey('#create');
  await a.waitForSelector('#teamStart',{timeout:45000});
  const code=await a.evaluate(()=>code);
  await a.pressKey('#teamConfig');await snap('config340');
  const countSide=(i,n)=>a.pressKey('[data-side="'+i+'"][data-count="'+n+'"]');
  await a.pressKey('[data-cpu="2"]');await countSide(0,5);await countSide(1,5);await a.pressKey('#applyTeam');
  await a.pressKey('[data-bot="1"]');await a.pressKey('#botPick');
  await a.fill('#lookup','奥尼尔');await a.pressKey('#found button:last-child');
  assert.equal(await a.evaluate(()=>Teams.board.bots[1]),166);
  await a.pressKey('[data-bot="3"]');await a.pressKey('#botRandom');
  await a.pressKey('#teamRandom');
  await snap('both340');
  const fit=async()=>a.evaluate(()=>{
   const bad=[];
   for(const el of document.querySelectorAll('.lineup,.teamBar button,.teamFoot button,.botSlot,#applyTeam,.capacity button')){
    const r=el.getBoundingClientRect();
    if(!r.width||el.disabled||el.closest('#relay')&&document.querySelector('#modal').open)continue;
    if(r.left<0||r.right>innerWidth+.1||r.bottom>innerHeight+.1||r.top<0||
     !el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))||el.scrollWidth>el.clientWidth+2)bad.push(el.id||el.innerText)
   }
   return bad
  });
  for(const [width,height] of [[568,265],[740,320],[844,390]]){
   await a.setViewportSize({width,height});await a.waitForTimeout(135);
   if(width===568)await snap('short340');
   assert.deepEqual(await fit(),[],width+'x'+height);
   await a.pressKey('#teamConfig');await a.waitForTimeout(160);
   if(width===568)await snap('small340');
   assert.deepEqual(await fit(),[],'options '+width+'x'+height);
   await a.pressKey('#applyTeam')
  }
  await a.pressKey('#teamConfig');await countSide(0,2);await countSide(1,1);await a.pressKey('#applyTeam');
  await load(g,'#room='+code);await g.pressKey('#join');await g.waitForSelector('#teamReady');
  assert.deepEqual(await g.evaluate(()=>Teams.board.limits),[2,1]);
  assert.equal(await g.evaluate(()=>Teams.board.level),2);
  assert.equal(await g.evaluate(()=>Relay.locate(Teams.board,Teams.id)),2);
  await g.pressKey('#teamRandom');await g.pressKey('#teamReady');await a.waitForSelector('#teamStart:enabled');
  await a.pressKey('#teamConfig');await a.pressKey('#applyTeam');
  assert.ok(await a.isEnabled('#teamStart'));
  await a.pressKey('#teamConfig');await a.pressKey('[data-cpu="0"]');await a.pressKey('#shuffleAll');await a.pressKey('#applyTeam');
  await g.waitForFunction(()=>!!Teams.board.deal);
  const draw=await a.evaluate(()=>Teams.board.deal);
  assert.deepEqual(draw,await g.evaluate(()=>Teams.board.deal));assert.equal(await a.isEnabled('#teamStart'),false);
  await snap('random340');
  await a.pressKey('#teamConfig');await a.pressKey('#rerollTeam');
  await g.waitForFunction(first=>JSON.stringify(Teams.board.deal)!==JSON.stringify(first),draw);
  await a.pressKey('#teamConfig');await a.pressKey('#shuffleAll');await a.pressKey('#applyTeam');
  await g.waitForSelector('#teamRandom');await snap('custom340');
  assert.equal(await g.evaluate(()=>Teams.board.level),0);
  await g.pressKey('#teamReady');await a.pressKey('#teamStart');
  await all(pg=>pg.waitForFunction(()=>playing&&state.frame>=3));
  assert.deepEqual(await all(pg=>pg.evaluate(()=>state.p[1].pick)),[166,166]);
  assert.equal(await g.evaluate(()=>Teams.bench),true);
  await g.evaluate(()=>{
   const fn=link.watch.bind(link);window.samples=[];
   link.watch=now=>{
    const v=fn(now);if(v&&v.to&&v.k>0&&v.s.phase==='play')samples.push(v.s.frame+(v.to.frame-v.s.frame)*v.k);
    return v
   }
  });
  await a.pressKey('#burst');await a.pressKey('#skill');
  await g.waitForFunction(()=>samples.length>=14&&state.frame>68);
  assert.match(await g.textContent('#teamLive'),/你是下一位/);
  await g.setViewportSize({width:740,height:320});
  await g.pressKey('#teamLive');await g.waitForSelector('#liveQueue:visible');
  assert.equal(await g.locator('#liveQueue .now').count(),2);
  assert.match(await g.textContent('#liveQueue .mine'),/下一位/);
  assert.ok(await g.evaluate(()=>[...document.querySelectorAll('#liveQueue section')].every(el=>{
   const r=el.getBoundingClientRect();
   return r.bottom<=innerHeight&&(r.left>innerWidth*.6||r.right<innerWidth*.4)
  })));
  if(process.env.PICS)await g.screenshot({path:'.check/hoops/line340.png'});
  await g.pressKey('#teamLive');await g.waitForSelector('#liveQueue',{state:'hidden'});
  console.log('Custom seats, assigned CPU, random redraw and spectator in-between frames passed',await g.evaluate(()=>samples.length));
  assert.deepEqual(errors,[])
 }finally{
  if(browser)await browser.close();
  if(signaling)signaling.close();
  if(server?.stop)server.stop();else server?.close()
 }
}
run().catch(e=>{console.error(e);process.exitCode=1});
