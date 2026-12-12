// Two independent browsers. Select SECOND_BROWSER=webkit for a WebKit opponent. Set GAME_URL to test a live GitHub Pages deployment.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const lan = process.argv.includes('--lan');
const url = process.env.GAME_URL || 'http://127.0.0.1:'+(lan?'38178':'38177')+'/rim-rush/';
const local = process.env.GAME_URL ? null : lan ? require('../tools/lan.cjs').openLan() : require('./preview.cjs');
const sleep = n => new Promise(resolve=>setTimeout(resolve,n));
async function verify(){
 const errors=[],browsers=[], pages=[];
 try {
  for(let i=0;i<2;i++){
   const target=i&&process.env.SECOND_BROWSER||'chrome';
   const b=await (target==='webkit'?webkit.launch():chromium.launch({channel:target}));browsers.push(b);
   const pg=await b.newPage({viewport:i?{width:844,height:390}:{width:1220,height:680},isMobile:!!i,hasTouch:!!i});
   pages.push(pg);pg.setDefaultTimeout(23000);
   pg.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
   pg.on('response',r=>{if(r.status()>=400&&r.url().startsWith(url))errors.push(r.url())});
  }
  const [host,guest]=pages;
  await host.goto(url);
  await host.click('#mapPick');await host.click('[data-stage="3"]');
  await host.click('[aria-label="詹姆斯 · 觉醒"]');
  await host.click('#online');await host.click('#create');await host.waitForFunction(()=>document.querySelector('#roomCode')?.textContent.length===6||document.querySelector('#hint'));
  const number=await host.locator('#roomCode').textContent({timeout:1000});
  assert.match(number,/^[0-9]{6}$/);console.log('Room created and invite loaded');
  await guest.goto(url+'#room='+number);
  assert.equal(await guest.inputValue('#number'),number);await guest.tap('#join');
  const both=fn=>Promise.all(pages.map(fn));
  await both(pg=>pg.waitForFunction(()=>linked&&roundtrip>0));
  await guest.tap('[aria-label="科比 · 觉醒"]');
  await both(pg=>pg.waitForFunction(()=>stage===3&&choices[0]===10&&choices[1]===11));
  await host.click('#mapPick');await host.click('[data-stage="8"]');
  await both(pg=>pg.waitForFunction(()=>stage===8));
  console.log('Both player selections and venue synchronized');
  await guest.tap('#play');await host.waitForFunction(()=>ready[1]);
  await host.click('#play');
  await both(pg=>pg.waitForFunction(()=>state?.frame>0));
  await guest.tap('#s1');await sleep(950);
  await both(pg=>pg.waitForFunction(()=>state.p[1].cd[0]>0&&state.p[0].hp<state.p[0].maxHp));
  await host.keyboard.down('d');await host.keyboard.down('j');await host.keyboard.press('u');
  await both(pg=>pg.waitForFunction(()=>state.p[1].hp<state.p[1].maxHp));
  console.log('Mutual damage confirmed');
  let used=false;
  for(let t=0;t<150;t++){
   const v=await host.evaluate(()=>[state.frame,state.p[0].hp,state.p[1].hp,state.p[0].energy,state.winner]);
   if(t%20===0)console.log('Match state',v);
   if(v[4]!==null)break;
   if(v[3]>=4){await host.keyboard.press('o');used=true}
   else if(t%5===1)await host.keyboard.press('i');
   else if(t%7===1)await host.keyboard.press('u');
   await sleep(330)
  }
  await both(pg=>pg.waitForSelector('#again',{timeout:50000}));
  const report=await both(pg=>pg.evaluate(()=>({hp:state.p.map(p=>p.hp),frame:state.frame,winner:state.winner,stage,results,series})));
  assert.deepEqual(report[0],report[1]);assert(used);
  assert.deepEqual(report[0].series,[1,0]);assert.equal(report[0].results[0].damage,322);
  console.log('Result on both clients',report[0]);
  await host.keyboard.up('d');await host.keyboard.up('j');await guest.tap('#again');
  await both(pg=>pg.waitForFunction(()=>!playing&&linked));
  await host.click('[aria-label="汤普森"]');await guest.tap('[aria-label="汤普森"]');
  await both(pg=>pg.waitForFunction(()=>choices[0]===2&&choices[1]===2&&document.querySelector('.mirror')));
  await host.click('[aria-label="加内特"]');
  await both(pg=>pg.waitForFunction(()=>choices[0]===9&&choices[1]===2));
  await host.click('#play');await guest.tap('#play');
  await both(pg=>pg.waitForFunction(()=>playing&&session===2&&state.frame>=1));
  await guest.tap('#pause');await guest.tap('#quit');
  await host.waitForFunction(()=>!linked&&!playing);
  assert.deepEqual(errors,[]);console.log('Rematch and disconnect handling passed.')
 }catch(e){
  for(const pg of pages)console.log(await pg.evaluate(()=>document.querySelector('#sheet')?.innerText).catch(()=>null));
  throw e
 }finally{if(local?.stop)local.stop();else local?.close();await Promise.all(browsers.map(b=>b.close()))}
}
verify().catch(e=>{console.error(e.message);process.exitCode=1});
