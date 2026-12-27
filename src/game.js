'use strict';
const STEP=Controls.STEP;
let lastTime=0,accum=0,previous=null,link=null,finishTimer=0;
let errors=null,clockAlert=0;
const controls=Controls.install({
 game,joystick,pad:$('#pad'),keyMode:prefs.keyMode,paceMode:prefs.pace,
 paceChanged:mode=>{prefs.pace=mode;remember();sound('tap')},
 ready:()=>playing&&!Teams.bench&&!paused&&!ended&&!modal.open,
 enabled:key=>(state?.mode!=='rack'||key==='shoot')&&(key!=='post'||state?.owner===seat),
 help:()=>{
  if(ended)return false;
  if(modal.open&&$('#guide')){$('#ok').click();return true}
  if(modal.open&&!$('#resume'))return false;
  explain();return true
 },
 escape:()=>{
  if(!playing||ended||modal.open)return false;
  pauseMenu();return true
 },
 unlock:()=>window.Sfx?.unlock(),
 sensitivity:()=>prefs.sensitivity
});
function start(mode){
 if(!Teams.bench)rememberPick(choices[seat]);
 if(prefs.detail==='high')upgradeArt();
 hide();controls.reset();clearTimeout(finishTimer);
 playing=true;paused=ended=false;previous=errors=null;clockAlert=0;
 lobby.hidden=true;game.hidden=false;document.body.classList.add('in-game');
 const now=performance.now();
 link=Teams.active?Teams.begin(now):linked?(seat?new RoomSync.Guest(session,choices,now):new RoomSync.Host(session,now)):null;
 if(linked)mode='duel';
 else mode=mode==='rack'?'rack':training()?'gym':'duel';
 const seed=linked?roundSeed:Math.floor(Math.random()*4294967295);
 state=Hoops.create(...choices,{...matchRules,mode,first:Teams.active?Teams.first:linked?(session-1)%2:0,gym:gymOptions,seed});
 state.cpu=!linked;
 countdown=mode==='gym'?0:108;
 HUD.init(state);TouchLayout.apply();Renderer.reset();
 lastWatch=0;displayClock.reset();
 HUD.update(state,null,0);
 Renderer.paint(Teams.bench?{...state,observing:true}:state,0,seat,countdown);
 accum=0;lastTime=performance.now();sound('start')
}
function home(){
 clearTimeout(finishTimer);playing=paused=ended=false;ready=[false,false];offer=null;
 controls.reset();previous=errors=link=null;Renderer.clearFX();hide();
 lobby.hidden=false;game.hidden=true;document.body.classList.remove('in-game');
 focusPlayer();refresh()
}
function train(opts){
 if(!playing||state.mode!=='gym')return;
 controls.reset();Object.assign(gymOptions,opts);Hoops.resetGym(state,gymOptions);
 previous=errors=null;
 HUD.practiceLabel();Renderer.clearFX();sound('tap')
}
function lessonMenu(){
 if(!playing||state.mode!=='gym'||linked||ended||modal.open)return;
 controls.reset();paused=true;
 popup('专项训练','<div id="lessonGrid">'+lessons.slice(1).map(([name,hint],i)=>
  '<button data-lesson="'+(i+1)+'" aria-pressed="'+(gymOptions.lesson===i+1)+'"><b>'+name+'</b><span>'+hint+'</span></button>').join('')+
  '</div><div class="buttons"><button class="secondary" data-lesson="0">自由练习</button><button class="primary" id="backCourt">继续练习</button></div>',resume);
 for(const button of document.querySelectorAll('[data-lesson]'))button.onclick=()=>{
  train({lesson:Number(button.dataset.lesson)});resume()
 };
 wire('#backCourt',resume)
}
function gameEvent(e){
 const who=e.side===seat;
 switch(e.type){
  case 'bounce':sound('bounce');break;
  case 'release':
   sound(e.perfect?'green':'shot');
   if(who)pulse(e.perfect?19:8);
   break;
  case 'board':case 'loose':sound('catch');if(who)pulse(13);break;
  case 'swipe':case 'leap':case 'takeoff':sound('swing');break;
  case 'pivot':case 'drive':case 'fake':sound('evade');if(who)pulse(9);break;
  case 'heat':sound('ult');if(who)pulse(26);break;
  case 'special':sound('cast');break;
  case 'block':case 'steal':sound('block');pulse(27);break;
  case 'bank':sound('bank');break;
  case 'rim':sound('rim');pulse(10);break;
  case 'slam':sound('land');pulse(36);break;
  case 'basket':sound(e.swish?'swish':'basket',e.three);if(who&&!e.dunk)pulse(22);break;
  case 'overtime':toast('加时 · 领先 2 分获胜');sound('start');break;
  case 'tip':sound('catch');break;
  case 'turn':case 'violation':sound('whistle');break
 }
 Renderer.event(e,state)
}
function recordRack(points){
 const key='rim-rush-best-3';
 try{
  const old=Motion.clamp(Number(localStorage.getItem(key))||0,0,30);
  if(points>old)localStorage.setItem(key,String(points));
  return points>old?'刷新纪录':'个人最佳 '+old+' 分'
 }catch{return '五点投篮'}
}
function finish(){
 if(ended||!playing||state.winner===null)return;
 ended=true;controls.reset();game.classList.add('not-ready');$('#signal').hidden=true;
 if(Teams.active)return Teams.finishRound();
 const rack=state.mode==='rack',win=state.winner;
 const won=win===seat;
 if(linked)series[win]++;
 const best=rack?recordRack(state.score[0]):'';
 sound(won?'win':'lose');
 finishTimer=setTimeout(()=>{
  if(!playing||!ended)return;
  // Reuse the displayed jersey without fetching an opposite view at the buzzer.
  const id=choices[win],{sprite,flip}=matchupArt(id,win,compactArt);
  const photo=sprite.complete&&sprite.naturalWidth?sprite:faceAt(id);
  const text=rack?state.score[0]+' / 30 分':won?'对决胜利':'对决失利';
  const end=rack?'三分挑战':state.extra?'加时决胜':state.score[win]>=state.target?'达标并领先':'终场';
  const score=rack?best+'　'+roster[id].title:linked?scoreline():stages[stage]+'　·　'+modes[difficulty][0];
  const st=state.stats[seat];
  const info=rack?[[st.made+' / '+st.shots,'投中 / 出手'],[st.perfect,'完美出手'],[st.best,'最高连中']]:
   [[st.made+'/'+st.shots,'我的命中'],[st.threes+'/'+st.dunks,'三分 / 扣篮'],[st.blocks+' / '+st.steals+' / '+st.rebounds,'盖帽 / 抢断 / 篮板']];
  const details=rack?
   '<div class="rackcard">'+Array.from({length:5},(_,i)=>'<div><b>'+['左底角','左翼','弧顶','右翼','右底角'][i]+'</b><span>'+Array.from({length:5},(_,j)=>{
    const v=state.rack.marks[i*5+j];return '<i class="'+(v===0?'miss':v?'made':'')+'">'+(v==null?'·':v||'×')+'</i>'
   }).join('')+'</span></div>').join('')+'</div>':
   '<div class="survivors">'+state.p.map((p,i)=>'<span><em>'+(i===seat?'我':linked?'好友':'CPU')+'</em> '+roster[p.pick].title+'　'+state.score[i]+' 分</span>').join('')+'</div>';
  const body='<div id="recap" class="'+(won?'won':'lost')+'" style="--accent:'+roster[id].color+'">'+
   '<div class="podium"><img src="'+photo.getAttribute('src')+'" style="transform:scaleX('+flip+')" alt="">'+
   '<div><small>'+end+(rack?'　/　花球命中 '+st.bonus:('　/　'+state.score.join(' ∶ ')))+'</small>'+
   '<b>'+text+'</b><span>'+score+'</span></div></div>'+details+
   '<div class="figures">'+info.map(([v,n])=>'<div><b>'+v+'</b>'+n+'</div>').join('')+'</div>'+
   '<div class="buttons"><button class="primary" id="again">'+(linked?'回房再战':'再来一局')+'</button><button class="secondary" id="out">'+(linked?'退出房间':'重新选人')+'</button></div></div>';
  popup(text,body,null);
  if(photo!==sprite){
   const card=$('.podium img');
   card.style.height='97%';
   sprite.decode().then(()=>{
    if(card.isConnected){card.src=sprite.src;card.style.height=''}
   }).catch(()=>{})
  }
  wire('#again',()=>{if(linked){conn.send({t:'back',session});home()}else start(rack?'rack':'duel')});
  wire('#out',()=>linked?leaveRoom():home())
 },425)
}
function pauseMenu(){
 if(ended||!playing||modal.open)return;
 controls.reset();paused=!linked;
 const gym=state.mode==='gym',rack=state.mode==='rack';
 const me=roster[choices[seat]];
 const extra=gym?'<div class="drillbar">'+spots.map((s,i)=>'<button data-spot="'+i+'" aria-pressed="'+(gymOptions.spot===i)+'">'+s+'</button>').join('')+
  '<button id="free" aria-pressed="'+gymOptions.free+'"></button><button id="newStats">重置统计</button></div>':
  rack?'<p>60 秒内每个点位投 5 球，花球计 2 分。按住投篮，白线进绿区时松手。</p>':
  '<p class="mySkill"><strong>'+me.off.label+'</strong>　'+me.off.description+'<br><strong>'+me.def.label+'</strong>　'+me.def.description+'</p>';
 popup(linked?'好友对决':gym?'练习场':rack?'三分挑战':'已暂停',
  (Teams.active?'<p>'+Teams.caption()+' · '+ruleText(state)+'。'+(Teams.host?'房主退出将解散房间。':'退出将失去席位。')+'</p>':linked?'<p>'+scoreline()+'　'+latencyText()+'　联机仍在继续，退出将结束双方对局。</p>':'')+extra+settingsRow()+
  '<div class="buttons"><button class="primary" id="resume">继续游戏</button><button class="secondary" id="how">操作按键</button><button class="secondary" id="quit">'+(linked?'退出房间':'返回选人')+'</button></div>',resume);
 feedbackMenu();
 if(gym){
  document.querySelectorAll('[data-spot]').forEach((b,i)=>b.onclick=()=>{train({spot:i,lesson:0});resume()});
  const free=$('#free');
  free.textContent=gymOptions.free?'自动回球':'抢篮板';
  free.onclick=()=>{train({free:!gymOptions.free,lesson:0});resume();toast(gymOptions.free?'已开启自由抢板':'单人投失后自动回球')};
  wire('#newStats',()=>start())
 }
 wire('#how',explain);wire('#resume',resume);wire('#quit',()=>linked?leaveRoom():home())
}
function resume(){paused=false;hide();controls.reset();if(!linked){lastTime=performance.now();accum=0}}
$('#pause').onpointerup=e=>{
 if(e.pointerType==='touch'&&!modal.open){e.preventDefault();pauseMenu()}
};
wire('#pause',pauseMenu);
wire('#keyHelp',()=>{if(playing&&!ended&&!modal.open)explain()});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){
  window.Sfx?.backing?.(false);
  if(playing&&!linked&&!paused&&!ended)pauseMenu()
 }else{lastTime=performance.now();lastWatch=accum=0;displayClock.reset();previous=errors=null}
});

// Interpolate only visual coordinates between fixed ticks. Never smooth the input
// vector, the shot meter, an official score or the simulation's collision bodies.
function capture(s){
 const pose=({x,y,z,drive,cycle,drib,act})=>({x,y,z,drive,cycle,drib,
  act:act&&{kind:act.kind,form:act.form,t:act.t,after:act.after}});
 const {x,y,z,mode}=s.ball;
 return {period:s.period,frame:s.frame,ball:{x,y,z,mode},p:[pose(s.p[0]),pose(s.p[1])]}
}
function delta(a,b,old){
 const x=a.x-b.x+(old?.x||0),y=a.y-b.y+(old?.y||0),z=a.z-b.z+(old?.z||0);
 if(Math.abs(x)>133||Math.abs(y)>100||Math.abs(z)>112)return null;
 return {x,y,z}
}
function correct(a,b){
 if(a.period!==b.period)return null;
 const p=b.p.map((v,i)=>delta(a.p[i],v,errors?.p[i]));
 const ball=b.ball.mode===a.ball.mode?delta(a.ball,b.ball,errors?.ball):null;
 return {p,ball}
}
function present(s,k,dt,from=previous){
 const prev=from?.period===s.period?from:null;
 if(!prev&&!errors)return s;
 const decay=Math.exp(-dt/48);
 function blend(a,b,offset){
  if(!offset&&(!a||k>=1))return b;
  const v={...b};
  for(const key of ['x','y','z']){
   if(a)v[key]=Motion.mix(a[key],b[key],k);
   if(offset){offset[key]*=decay;v[key]+=offset[key]}
  }
  return v
 }
 const p=s.p.map((v,i)=>{
  let a=prev?.p[i];
  if(a&&Math.abs(a.x-v.x)>120)a=null;
  const b=blend(a,v,errors?.p[i]);
  if(!a||b===v)return v;
  b.drive=Motion.mix(a.drive,v.drive,k);
  b.cycle=Motion.mix(a.cycle,v.cycle+(v.cycle<a.cycle-3?Math.PI*2:0),k);
  b.drib=Motion.mix(a.drib,v.drib+(v.drib<a.drib-.5?1:0),k)%1;
  if(v.act&&a.act&&a.act.kind===v.act.kind&&a.act.form===v.act.form&&a.act.t<=v.act.t){
   const d=b.act={...v.act,t:Motion.mix(a.act.t,v.act.t,k)};
   if(v.act.after>0)d.after=Motion.mix(a.act.after||0,v.act.after,k)
  }
  return b
 });
 const ball=blend(prev?.ball.mode===s.ball.mode?prev.ball:null,s.ball,errors?.ball);
 return {...s,p,ball,visualFrame:prev?Motion.mix(prev.frame,s.frame,k):s.frame}
}
function receive(m,from){
 if(!linked||!m||typeof m!=='object')return;
 if(Teams.active)return Teams.receive(m,from);
 if(commonMessage(m))return;
 if(!playing||m.session!==session)return;
 if(m.t==='back'&&ended){home();return}
 if(ended||!link)return;
 const now=performance.now();
 if(!seat){link.receive(m,now);return}
 if(!rulesEqual(m.s,matchRules))return;
 applyWorld(link.enqueue(m,now))
}
function applyWorld(data){
 if(!data)return;
 const before=state;
 state=data.s;
 countdown=Math.min(countdown,data.cd);
 errors=Teams.bench?null:correct(before,state);previous=null;
 for(const ev of data.fx)gameEvent(ev);
 if(state.winner!==null)finish()
}
function step(at){
 const held=Teams.bench?{}:controls.read(at);
 if(Teams.active)return Teams.step(at,held);
 if(countdown>0){
  countdown--;
  if(countdown===72||countdown===36)sound('timer');
  if(countdown===0)controls.rebase?.(at);
  if(linked){
   if(seat){const m=link.sample({},true);if(m)conn.send(m)}
   else{
    link.next(at);
    const m=link.frame(state,countdown,{});
    if(m)conn.send(RoomSync.compact(m))
   }
  }
  return
 }
 previous=capture(state);
 if(!seat){
  const remote=linked?link.next(at):CPU.cpu(state,1,state.mode==='gym'?1:difficulty);
  Hoops.step(state,held,remote);
  for(const e of state.events)gameEvent(e);
  if(linked){
   const m=link.frame(state,0,held);
   if(m)conn.send(RoomSync.compact(m))
  }
 }else{
  const m=link.sample(held,false);
  if(m&&!conn.send(m)||!link)return;
  if(at-link.at<380){
   link.advance(held);
   state=link.view()||state
  }
 }
 if(previous.period!==state.period)errors=null;
 if(!ended&&state.winner!==null)finish()
}
const displayClock=new Controls.DisplayClock();
let lastWatch=0,audioAt=0,drawnOwner,drawnPost;
function loop(stamp){
 requestAnimationFrame(loop);
 const now=performance.now();
 if(now>=audioAt){mixAudio();audioAt=now+50}
 if(!playing||paused||ended&&modal.open)return;
 if(link?.batch&&!ended)applyWorld(link.flush());
 const elapsed=Math.max(0,Math.min(now-lastTime,150));lastTime=now;accum+=elapsed;
 if(Teams.bench&&!Teams.host)accum=0;
 while(accum>=STEP&&!ended&&playing){
  accum-=STEP;
  step(now-accum)
 }
 if(!playing)return;
 if(document.hidden)return;
 const idle=state.phase!=='play'||countdown>0||state.mode==='gym'&&!state.gym.partner&&state.owner===0&&
  !state.p[0].act&&!state.p[0].post&&!state.p[0].drive;
 const waiting=Teams.bench&&!Teams.host&&!ended&&now-link.at>500;
 const hz=waiting?15:Renderer.rate(Teams.bench,idle);
 const post=!!state.p[seat].post;
 if(!displayClock.take(stamp??now,hz)){
  // The action labels change immediately, even between low-power frames.
  if(!Teams.bench&&(drawnOwner!==state.owner||drawnPost!==post)){
   drawnOwner=state.owner;drawnPost=post;
   HUD.update(state,null,link?now-link.at:0)
  }
  return
 }
 drawnOwner=state.owner;drawnPost=post;
 // A waiting guest has no simulation to advance. Sample the buffered
 // timeline only once per actual paint, including on 120 Hz phones.
 const watch=Teams.bench&&!Teams.host&&!ended?link?.watch(now):null;
 if(watch){
  if(countdown>72&&watch.cd<=72||countdown>36&&watch.cd<=36)sound('timer');
  state=watch.s;countdown=watch.cd;
  for(const event of watch.fx)gameEvent(event)
 }
 const drawMs=lastWatch?Math.min(100,now-lastWatch):elapsed;
 lastWatch=now;
 const act=state.p[seat].act;
 let age=null;
 if(!Teams.bench&&act?.kind==='shot'&&!act.released&&act.chosen<0){
  const real=controls.age(act.key,now);
  if(real!=null)age=Math.max(0,real-act.buffer)
 }
 const alert=!Teams.bench&&state.mode==='duel'&&state.owner===seat&&state.phase==='play'?Math.ceil(state.shotClock/60):0;
 if(alert>0&&alert<=3&&alert!==clockAlert)sound('timer');
 clockAlert=alert;
 let s=watch?RoomSync.playback(watch):present(state,Math.min(1,accum/STEP),drawMs);
 if(Teams.bench&&!watch)s={...s,observing:true};
 // Measure available refresh rate without counting intentional skips as lag.
 Renderer.paint(s,drawMs,seat,countdown,ended,age,displayClock.refresh);
 HUD.update(state,age,link?now-link.at:0)
}
if(compactArt)previewIcons(true);
changeMap(stage);refresh();requestAnimationFrame(loop);
const invite=location.hash.match(/^#room=(\d{6})$/);
if(location.hash==='#backdown'){
 try{history.replaceState(null,'',location.href.split('#')[0])}catch{}
 postPractice(false)
}else if(invite||Rooms.lan&&location.hash==='#phones'){
 try{history.replaceState(null,'',location.href.split('#')[0])}catch{}
 if(invite)roomMenu(invite[1]);else phoneWelcome()
}
function setInstallNote(label,action=null){
 offlineNote=label;offlineAction=action;updateOfflineLabel()
}
let packStopped=false,packSerial=0;
try{packStopped=localStorage.getItem('rim-cache-paused')==='1'}catch{}
function askCache(worker,what){
 return new Promise((resolve,reject)=>{
  const pipe=new MessageChannel();
  const close=()=>{clearTimeout(timer);pipe.port1.close()};
  const timer=setTimeout(()=>{close();reject(Error('cache timeout'))},what==='rim:count'?16000:218000);
  pipe.port1.onmessage=e=>{close();resolve(e.data)};
  try{worker.postMessage(what,[pipe.port2])}catch(e){close();reject(e)}
 })
}
function pauseCache(on){
 packStopped=on;
 try{localStorage.setItem('rim-cache-paused',on?'1':'0')}catch{}
 if(on){++packSerial;setInstallNote('继续下载离线包',()=>pauseCache(false))}
 else fillCache()
}
async function fillCache(){
 const worker=navigator.serviceWorker.controller;
 if(!worker)return;
 const key=++packSerial;
 let op='rim:count',failures=0;
 try{
  while(key===packSerial){
   // Leave room for live input on metered links. Resume in the lobby.
   if(op==='rim:more'&&(playing||linked||document.hidden)){
    await new Promise(resolve=>setTimeout(resolve,1200));continue
   }
   const result=await askCache(worker,op);
   if(key!==packSerial)return;
   const {done,total,failed}=result;
   if(!Number.isInteger(total)||!Number.isInteger(done))throw Error('cache unavailable');
   if(done===total){
    setInstallNote('已可离线单人游玩');upgradeArt();return
   }
   const status=done+' / '+total;
   if(packStopped||!navigator.onLine){setInstallNote('继续下载 '+status,()=>pauseCache(false));return}
   if(failed&&++failures>2)throw Error('network failure');
   if(!failed)failures=0;
   setInstallNote('下载中 '+status+' · 点此暂停',()=>pauseCache(true));
   op='rim:more';
   if(failed)await new Promise(resolve=>setTimeout(resolve,1500))
  }
 }catch{
  if(key===packSerial)setInstallNote('继续下载离线包',()=>pauseCache(false))
 }
}
async function installOffline(){
 setInstallNote('正在检查离线包');
 try{
  const sw=await navigator.serviceWorker.register('./sw.js?rr='+Rooms.revision,{updateViaCache:'none'})
   .catch(()=>navigator.serviceWorker.getRegistration());
  if(!sw)throw Error('No active worker');
  function check(){
   if(sw.waiting?.state==='installed'){++packSerial;setInstallNote('新版就绪 · 点此更新',()=>location.assign(updateLink(code)))}
   else if(sw.installing)setInstallNote(sw.active?'正在更新游戏':'正在准备离线包');
   else if(navigator.serviceWorker.controller)fillCache();
   else if(!sw.active)setInstallNote('重试下载离线包',installOffline)
  }
  const watch=()=>{sw.installing?.addEventListener('statechange',check);check()};
  sw.addEventListener('updatefound',watch);
  navigator.serviceWorker.addEventListener('controllerchange',()=>{check();checkedAt=0;checkRelease()});
  watch()
 }catch{setInstallNote('重试下载离线包',installOffline)}
}
window.finishOpening?.();
addEventListener('load',()=>{
 const metered=coldStart&&slowLink();
 if((coldStart&&!metered)||prefs.detail==='high')upgradeArt();
 if(window.rimArt||location.protocol==='file:'||Rooms.lan||!window.isSecureContext||!('serviceWorker' in navigator))return;
 // The full pack is optional on a slow or metered first visit.
 if(metered)setInstallNote('下载离线包 · 约 21 MB',installOffline);
 else installOffline()
},{once:true});
