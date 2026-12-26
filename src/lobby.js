'use strict';
const lobby=$('#lobby'),game=$('#game'),modal=$('#modal'),sheet=$('#sheet'),notice=$('#notice');
let choices=[0,1], editSide=0, difficulty=0, muted=false, toastTimer;

let roundSeed=1;
const newSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0]||1;
let series=[0,0],matchRules=Hoops.rules(),savedRules=null;
const rulesEqual=(a,b)=>Relay.validRules(a)&&Relay.validRules(b)&&a.target===b.target&&a.timed===b.timed;
const ruleText=r=>'目标 '+r.target+' 分 · 赢 2 分'+(r.timed?' · 90 秒':' · 不限时');
let conn=null, seat=0, linked=false, code='', ready=[false,false], cpuPick=1, session=0;
let playing=false, paused=false, ended=false, state=null, countdown=0;
const sound=(k,three=false)=>window.Sfx?.play(k,three);
document.addEventListener('pointerdown',()=>window.Sfx?.unlock(),{capture:true});
document.addEventListener('keydown',()=>window.Sfx?.unlock(),{capture:true});
function toast(msg){
 clearTimeout(toastTimer);notice.textContent=msg;notice.classList.add('show');
 toastTimer=setTimeout(()=>notice.classList.remove('show'),2300);
}
function wire(sel,fn){$(sel).onclick=fn}
function hide(){stopPreview();modal.close()}
function popup(title,html,exit=hide){
 stopPreview();
 sheet.innerHTML='<h2>'+title+'</h2>'+ (exit?'<button class="x" aria-label="关闭">'+icon('close')+'</button>':'')+html;
 if(exit)wire('.x',exit);
 modal.oncancel=e=>{e.preventDefault();if(exit)exit()};
 if(!modal.open)modal.showModal();
 modal.scrollTop=0;
}

const rateNames=[['three','三分'],['mid','中投'],['finish','终结'],['dunk','扣篮'],['block','盖帽'],['board','篮板'],['steal','抢断'],['handle','控球'],['pace','速度'],['perimeter','外防'],['interior','内防']];
const spots=['弧顶三分','侧翼中投','篮下扣篮','近筐上篮','底角三分','超远三分'];
const infoOf=p=>p.team+(p.no!==''?' · '+p.no+' 号':'')+'　'+p.cm+' cm';
let drawing=0,previewCleanup=null;
function stopPreview(){
 if(drawing)cancelAnimationFrame(drawing);
 drawing=0;previewCleanup?.();previewCleanup=null
}
function preview(id){
 const p=roster[id],canvas=$('#model'),ctx=canvas.getContext('2d');
 const startTime=performance.now();
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const w=canvas.width=462,h=canvas.height=668;
 const s=Hoops.create(id,0,{mode:'gym',gym:{spot:2}});
 const frame=now=>{
  if(!modal.open||!canvas.isConnected)return;
  const t=reduced?0:(now-startTime)*.06;
  const a=s.p[0];a.drib=(t/28+.04)%1;
  ctx.clearRect(0,0,w,h);
  ctx.save();ctx.translate(230,575);ctx.scale(2.05,2.05);
  ctx.fillStyle='#03091b99';ctx.beginPath();ctx.ellipse(0,1,78,12,0,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle=p.color;ctx.lineWidth=1.6;ctx.stroke();
  Athletes.draw(ctx,a,t,faceAt(id),true);ctx.restore();
  drawing=requestAnimationFrame(frame)
 };
 drawing=requestAnimationFrame(frame)
}
function comparePlayers(side){
 const pair=choices.map(id=>roster[id]);
 const back=()=>moves(choices[side],side);
 const delta=Math.abs(pair[0].cm-pair[1].cm);
 const title=delta?'身高相差 '+delta+' 厘米':'两人身高相同';
 popup(title,'<canvas id="scale" aria-label="'+pair.map(p=>p.name+p.cm+'厘米').join('，')+'"></canvas>'+
  '<div class="buttons"><button id="backCompare" class="secondary">返回资料</button>'+
  '<button id="stance" class="primary">看运球姿势</button></div>',back);
 wire('#backCompare',back);
 const canvas=$('#scale'),ctx=canvas.getContext('2d');
 const w=620,h=291,ground=247;
 canvas.width=w*3;canvas.height=h*3;
 ctx.scale(3,3);ctx.textAlign='center';ctx.textBaseline='middle';
 const s=Hoops.create(pair[0].id,pair[1].id);
 let live=false;
 const draw=now=>{
  if(!modal.open||!canvas.isConnected)return;
  ctx.clearRect(0,0,w,h);
  const f=now*.06;
  ctx.lineWidth=1;
  for(let cm=0;cm<=240;cm+=10){
   const y=ground-cm;
   ctx.fillStyle=cm%20?'#ffffff08':'#c4d6ff23';
   ctx.fillRect(14,y,w-28,.7);
   if(cm>0&&cm%20===0){
    ctx.fillStyle='#252538';ctx.fillRect(w*.5-19,y-6,38,12);
    ctx.font='bold 11px Arial';ctx.fillStyle='#bbc4dd';ctx.fillText(cm,w*.5,y)
   }
  }
  for(let i=0;i<2;i++){
   const a=pair[i],p=s.p[i],x=i?465:155,groundLine=ground-a.cm,tint=i?'#c99aff':'#ff9064';
   p.drib=((f+i*7)/29)%1;
   ctx.fillStyle=tint;ctx.fillRect(i?340:39,groundLine,241,1.35);
   ctx.fillStyle='#100e1dda';ctx.beginPath();ctx.ellipse(x,ground,77,6,0,0,Math.PI*2);ctx.fill();
   ctx.save();ctx.translate(x,ground);
   Athletes.draw(ctx,p,f,faceAt(p.pick),live,live?null:Athletes.standing(p));
   ctx.restore();
   ctx.fillStyle=tint;ctx.font='italic 900 24px Arial';ctx.fillText(a.cm,i?545:74,groundLine+17);
   ctx.font='bold 12px Arial';ctx.fillText('cm',i?546:74,groundLine+35);
   ctx.fillStyle='#fff8e6';ctx.font='900 16px Microsoft YaHei, sans-serif';ctx.fillText(a.title,x,ground+20,245);
   ctx.fillStyle='#cfd6f0';ctx.font='bold 11px Microsoft YaHei, sans-serif';ctx.fillText(a.role+'  ·  '+a.kg+' kg',x,ground+36)
  }
  if(live)drawing=requestAnimationFrame(draw)
 };
 const update=()=>{if(!canvas.isConnected)return;stopPreview();draw(performance.now())};
 for(const a of pair)faceAt(a.id).ready.then(ok=>{if(ok)update()});
 update();
 wire('#stance',()=>{live=!live;$('#stance').textContent=live?'看直立身高':'看运球姿势';update()})
}
function moves(id,side=editSide){
 const p=roster[id];
 const stat=rateNames.map(([key,name])=>'<div><label>'+name+'</label><i style="--rating:'+p[key]+'%"></i><b>'+p[key]+'</b></div>').join('');
 const kit=p.profile?.id??id;
 const crest='<i class="heatMark '+(kit>=12?'extra':'')+'" style="--pos:'+heatPosition(kit)+'"></i>';
 const skill=(tag,label,desc,cd)=>'<div class="ability"><span>'+tag+'</span><div>'+(tag==='热手'?crest:'')+'<b>'+label+'</b>'+(cd?'<small>'+cd+' 秒</small>':'')+'<p>'+desc+'</p></div></div>';
 const practice=!linked?'<button id="tryPlayer" class="primary">用他练习</button>':'';
 popup(p.full+(p.prime?' · 巅峰觉醒':p.mask?' · '+p.mask:''),'<div class="bio" style="--team:'+p.color+'">'+
  '<div class="playerModel"><b>'+p.role+'</b><canvas id="model"></canvas><div>'+infoOf(p)+'</div></div>'+
  '<div class="insight"><div class="ratings">'+stat+'</div>'+
  (p.chain?skill('觉醒',p.chain.label,'变向后接招牌 · '+p.chain.description):skill('天赋',p.passive,p.tip))+skill('进攻',p.off.label,p.off.description,p.off.cd)+
  skill('防守',p.def.label,p.def.description,p.def.cd)+skill('热手',p.heat.label,p.heat.description,9)+'</div></div>'+
  '<div class="buttons"><button class="secondary" id="backBio">返回选人</button><button class="secondary" id="compare">身高对比</button><button class="secondary" id="watchPlay">'+icon('play')+'招牌演示</button>'+practice+'</div>');
 wire('#backBio',hide);wire('#compare',()=>comparePlayers(side));
 wire('#watchPlay',()=>Showcase.watch(id,side));
 if(!linked)wire('#tryPlayer',()=>Showcase.trainWith(id));
 preview(id)
}
function postPractice(fromClick=true){
 if(linked||playing)return;
 hide();difficulty=3;
 Object.assign(gymOptions,{lesson:2,partner:1,free:false});
 if(fromClick)landscape();
 start()
}
function explain(){
 const match=playing&&!ended;
 if(match){controls.reset();paused=!linked}
 const done=match?resume:hide;
 const k=(key,word)=>'<kbd>'+key+'</kbd> '+word;
 const rows=[
  ['WASD','移动 · Shift 冲刺','方向键也能移动。手机摇杆轻推走、外圈冲。上方图标从左到右是行走、自动、冲刺。'],
  ['J','投篮 / 盖帽','也可用空格。轻点自动投，按住在绿区松手。扣将近筐空位强扣，后拉上篮。等收球再盖。'],
  ['K','变向 / 盯防','点按摆脱，起跳前可虚晃。按住盯防能封路。被过后松开方向，继续按住会消耗体力追防。'],
  ['L','背打 / 背身护球','持球点按背打，大个能顶开小个。K 转身，J 翻身或近筐勾手。压力高时及时出手或转身。'],
  ['U','冲筐 / 抢断','体力足、近筐、路线空才能扣，强起可能扣飞。防守绕到侧面，等低运球或失衡再掏。'],
  ['I','招牌动作','觉醒球员持球变向后 1.5 秒内接招牌可连招，共用进攻冷却。防守招牌独立。'],
  ['O','热手','金色能量满后开启 9 秒。青条显示体力 / 上限，走动能回气。消耗越多，上限越低，后段回得越慢。'],
  ['K + J','篮板','K 卡位，J 摘板。收球后松开再按 J 投篮。进攻篮板可用 U 尝试补扣。']
 ];
 const title=match&&linked?'按键 · 联机中':'操作按键';
 const rack=match&&state.mode==='rack';
 const item=([key,n,t])=>'<div><b>'+k(key,n)+'</b><p>'+t+'</p></div>';
 const me=roster[choices[seat]];
 const rules=rack?'三分挑战不用移动。每点 5 球，花球 2 分，60 秒挑战满分 30 分。':
  ruleText(match&&state.mode==='duel'?state:matchRules)+'。每次进攻 14 秒，投篮碰筐后抢到前板有 10 秒。内防影响顶防、护筐，外防影响跟防、干扰。球在筐上、圆柱内或仍可入筐的下落球被触碰，守方干扰判给投篮分值，攻方干扰换球权。';
 const extra=!rack?'<p class="nowSkill"><strong>'+me.name+' · '+me.passive+'</strong>　'+me.tip+'</p>':'';
 const tabs=rack?'':'<nav id="guideTabs" aria-label="指南分类">'+['移动与背打','技能与篮板','赛制与天赋'].map((n,i)=>
  '<button data-guide="'+i+'" aria-pressed="'+(i===0)+'">'+n+'</button>').join('')+'</nav>';
 popup(title,tabs+'<div id="guide" data-view="0">'+(rack?[['J / 空格','投篮','按住投篮，白线进入绿区时松手。轻点会自动出手。']]:rows).map(item).join('')+'</div>'+extra+
  '<p class="keys">'+k('H','按键说明')+'　'+k('Esc',linked?'房间菜单':'暂停')+'　'+rules+'</p>'+
  '<div class="buttons">'+(!match&&!linked?'<button id="tryNow" class="primary">去练习场</button><button id="tryPost" class="secondary">练背打</button>':'')+'<button id="ok" class="'+(match?'primary':'secondary')+'">'+(match?'继续游戏':'知道了')+'</button></div>',done);
 document.querySelectorAll('[data-guide]').forEach(tab=>tab.onclick=()=>{
  const page=tab.dataset.guide;
  $('#guide').dataset.view=page;
  document.querySelectorAll('[data-guide]').forEach(t=>t.setAttribute('aria-pressed',String(t===tab)));
  modal.scrollTop=0
 });
 wire('#ok',done);
 if(!match&&!linked)wire('#tryPost',()=>postPractice());
 if(!match&&!linked)wire('#tryNow',()=>{hide();difficulty=3;landscape();start()})
}
function paintBackdrop(){
 const id=stage;
 const small=stagePreview(id),scene=$('.scene');
 scene.style.backgroundImage='url("'+small.src+'")';
 small.ready.then(ok=>{
  if(ok&&stage===id&&(compactArt||!stageArt[id]?.naturalWidth))scene.style.backgroundImage='url("'+small.src+'")'
 });
 if(compactArt)return;
 const art=getStage(id);
 const reveal=()=>{if(stage===id)scene.style.backgroundImage='url("'+art.src+'")'};
 if(art.complete&&art.naturalWidth)reveal();
 else art.addEventListener('load',reveal,{once:true})
}
function upgradeArt(){
 if(!compactArt)return;
 compactArt=false;previewIcons(false);
 paintBackdrop();
 document.querySelectorAll('.star img').forEach(el=>{
  const i=el.parentNode.classList.contains('right')?1:0;
  const large=matchupArt(choices[i],i).sprite;
  if(large.src!==el.src)large.ready.then(ok=>{if(ok&&el.isConnected)el.src=large.src})
 })
}
function pickArt(id){
 id=roster[id].source??id;
 if(!compactArt||id>=39)return '<img src="'+mediaUrl('h'+id)+'" alt="">';
 // One strip per page. On slow links this leaves the court and selected
 // players free to fetch without queuing every full-resolution portrait.
 const sheet=Math.floor(id/10);
 stripAt(sheet);
 return '<span class="thumb" style="background-image:var(--strip'+sheet+');background-position:'+(id%10*100/9)+'% 0"></span>'
}
function changeMap(id,send=false){
 if(!Number.isInteger(id)||!stages[id])return;
 stage=id;
 const file=mediaUrl('c'+stage);
 $('#mapPick img').src=file;
 $('#mapPick span').textContent=stages[stage];
 paintBackdrop();
 if(send&&Teams.active)Teams.change({map:stage});
 else if(send&&linked&&!seat)sendSetup()
}
function maps(){
 if(linked&&(Teams.active?!Teams.host:seat))return toast('球场由房主选择');
 if(ready[seat])return toast('请先取消准备');
 popup('选择球场','<div id="maps">'+stages.map((name,i)=>'<button class="mapCard '+(stage===i?'chosen':'')+'" data-stage="'+i+'"><img alt="" src="'+mediaUrl('c'+i)+'"><b>'+name+'</b></button>').join('')+'</div>'+
 '<button id="randomMap" class="secondary">'+icon('shuffle')+'随机球场</button>');
 const set=id=>{changeMap(id,true);sound('select');hide()};
 document.querySelectorAll('.mapCard').forEach((b,i)=>b.onclick=()=>set(i));
 wire('#randomMap',()=>set((stage+1+Math.floor(Math.random()*(stages.length-1)))%stages.length))
}
wire('#mapPick',maps);

const groups=[
 ['全部',p=>true],
 ['射手',p=>p.three>=90],
 ['后卫',p=>p.position?p.position==='卫':[1,2,5,7,11,12,13,16,17,19,20,28,29,30,31,32,33,34,38].includes(p.profile?.id??p.id)],
 ['锋线',p=>p.position?p.position==='锋':[0,4,8,10,12,17,18,21,22,23,26,27,35,36,38].includes(p.profile?.id??p.id)],
 ['内线',p=>p.position?p.position==='内':[3,6,9,14,15,23,24,25,26,36,37].includes(p.profile?.id??p.id)],
 ['觉醒',p=>p.mask||p.prime]
];
let page=0,filter=0;
const pageSize=10;
const pool=()=>roster.filter(groups[filter][1]);
const pages=()=>Math.ceil(pool().length/pageSize);
function focusPlayer(){
 if(!groups[filter][1](roster[choices[editSide]]))filter=0;
 page=Math.floor(pool().findIndex(p=>p.id===choices[editSide])/pageSize);
 if(page<0)page=0
}
function cards(){
 const tags=linked?['1P','2P']:['1P','CPU'];
 const rows=pool(),n=pages();
 page=Math.max(0,Math.min(n-1,page));
 $('#categories').innerHTML=groups.map(([g],i)=>'<button aria-pressed="'+(filter===i)+'">'+g+'</button>').join('')+
  '<small>'+(page+1)+' / '+n+'</small>';
 document.querySelectorAll('#categories button').forEach((el,i)=>el.onclick=()=>{filter=i;page=0;cards();sound('tap')});
 $('#roster').innerHTML=rows.slice(page*pageSize,page*pageSize+pageSize).map(p=>{
  const a=choices[0]===p.id,b=choices[1]===p.id;
  const name=({3:'阿德',5:'亚历山大',14:'姚明',17:'麦迪',24:'大梦',26:'诺维茨基',32:'威少'})[p.id]||p.name;
  const mark=a?'<i>1P</i>':'';
  return '<button data-id="'+p.id+'" aria-label="'+p.title+'" aria-pressed="'+(choices[editSide]===p.id)+'" class="pick '+(a||b?'active ':'')+
    (a&&b?'mirror ':'')+(p.mask||p.prime?'special':'')+'" style="--glow:'+(a?'#ff542e':'#a46aff')+'">'+
    '<span class="crop">'+pickArt(p.id)+'<b>'+name+'</b></span>'+
    (p.mask||p.prime?'<span class="awake">觉醒</span>':'')+mark+(b?'<i class="com" style="--glow:#9750ef">'+tags[1]+'</i>':'')+'</button>'
 }).join('');
 document.querySelectorAll('.pick').forEach(el=>el.onclick=()=>{
  if(performance.now()<ignorePress)return;
  const id=+el.dataset.id;
  if(id===choices[editSide])moves(id);
  else select(id)
 });
 $('#prev').disabled=$('#next').disabled=n===1
}
let swipeStart=null,ignorePress=0;
function pageBy(d){
 page=(page+pages()+d)%pages();cards();sound('tap')
}
wire('#prev',()=>pageBy(-1));wire('#next',()=>pageBy(1));
$('#roster').addEventListener('pointerdown',e=>{
 swipeStart={id:e.pointerId,axis:matchMedia('(orientation:portrait)').matches?'clientY':'clientX'};
 swipeStart.x=e[swipeStart.axis]
});
window.addEventListener('pointerup',e=>{
 if(!swipeStart||swipeStart.id!==e.pointerId)return;
 const d=e[swipeStart.axis]-swipeStart.x;swipeStart=null;
 if(Math.abs(d)>44){ignorePress=performance.now()+320;pageBy(d<0?1:-1)}
});
window.addEventListener('pointercancel',()=>swipeStart=null);
function refresh(){
 if(!compactArt||!slowLink())choices.forEach(faceAt);
 const tags=linked?['1P','2P']:['1P','CPU'];
 $('#heroes').innerHTML=choices.map((id,i)=>{
  const {sprite,flip}=matchupArt(id,i,compactArt);
  if((roster[id].source??id)>=39)return '<div class="star '+(i?'right ':'')+(roster[id].prime?'elite':'')+'"><canvas data-hero="'+i+'" width="600" height="570"></canvas></div>';
  return '<div class="star '+(i?'right':'')+'" style="--flip:'+flip+'"><img src="'+sprite.getAttribute('src')+'" alt=""></div>'
 }).join('');
 document.querySelectorAll('#heroes canvas[data-hero]').forEach(canvas=>{
  const i=+canvas.dataset.hero,id=choices[i],p=Hoops.create(id,0).p[0],face=faceAt(id);
  p.face=i?-1:1;p.drib=.13;p.drive=.48;
  const draw=()=>{
   if(!canvas.isConnected)return;
   const c=canvas.getContext('2d'),size=4.24/starOf(p).height;
   c.clearRect(0,0,600,570);c.save();c.translate(i?346:254,916);c.scale(size,size);
   Athletes.draw(c,p,9,face,true);c.restore()
  };
  draw();if(!face.naturalWidth)face.ready.then(draw)
 });
 $('#plates').innerHTML=choices.map((id,i)=>{
  const p=roster[id];return '<div class="plate '+(i?'right':'')+'"><button class="identity" aria-label="选择'+tags[i]+'球员"><i>'+tags[i]+'</i><b>'+p.name+'</b></button>'+
  '<div class="ename"><strong>'+(p.no!==''?'#'+p.no:p.team)+'</strong>'+p.en+'</div>'+
  '<div class="editionTools"><button class="edition" aria-label="切换'+p.name+'形态" aria-pressed="'+!!p.chain+'"'+(linked&&i!==seat?' disabled':'')+'>'+(p.chain?'★ 觉醒':'⇄ 常规')+'</button>'+
  '<button class="moves" aria-label="'+p.title+'技能">'+icon('bolt')+p.off.label+' ›</button></div></div>';
 }).join('');
 document.querySelectorAll('.plate').forEach((el,i)=>{
  el.querySelector('.identity').onclick=()=>chooseSide(i);
  el.querySelector('.edition').onclick=()=>{
   if(linked&&i!==seat)return;
   editSide=i;select(otherEdition(choices[i]));focusPlayer();cards()
  };
  el.querySelector('.moves').onclick=()=>moves(choices[i],i);
 });
 cards();
 $('#shootout').hidden=linked;
 $('#mine').classList.toggle('on',!editSide);$('#rival').classList.toggle('on',!!editSide);
 $('#mine').textContent=linked?(seat?'房主':'我方 1P'):'我方';
 $('#rival').textContent=linked?(seat?'我方 2P':'好友'):'对手';
 $('#level span').textContent=modes[difficulty][0];
 $('#level').hidden=linked;
 $('#rules').hidden=training()&&!linked;
 $('#rules').textContent=matchRules.target+' 分';
 $('#rules').title=ruleText(matchRules);
 $('.actions').classList.toggle('practice',!linked&&training());
 $('.actions').classList.toggle('linked',linked);
 $('#play').innerHTML=icon('play')+(linked?(ready[seat]?'取消准备':'准备开球'):training()?'进入练习':'单人开球');
 $('#online').innerHTML=icon(linked?'close':'duo')+(linked?'退出房间':'好友联机');
 if(offer)$('#play').textContent='正在同步…';
 if(linked)$('#roomFlag').textContent=(session?scoreline():code)+'　'+(ready[1-seat]?'对手已准备':'等待对手准备');
 $('#roomFlag').hidden=!linked
}
function chooseSide(side){
 if(linked&&side!==seat)return toast('好友自行选人');
 editSide=side;focusPlayer();sound('tap');refresh()
}
function select(id){
 if(ready[seat])return toast('请先取消准备');
 if(!linked&&choices[1-editSide]===id)choices[1-editSide]=choices[editSide];
 rememberPick(id);choices[editSide]=id;sound('select');refresh();
 document.querySelectorAll('.star')[editSide].classList.add('next');
 if(linked)conn.send({t:'pick',id})
}
wire('#help',explain);
wire('#full',async()=>{
 try{
  if(document.fullscreenElement){screen.orientation?.unlock?.();await document.exitFullscreen()}
  else if(document.documentElement.requestFullscreen){
   await document.documentElement.requestFullscreen();
   if(navigator.maxTouchPoints)await screen.orientation?.lock?.('landscape').catch(()=>{});
  }
  else toast('请使用浏览器菜单进入全屏')
 }catch{toast('当前浏览器不允许全屏')}
});

const joystick=$('#joystick');
const prefs={music:true,track:-1,musicVolume:47,fxVolume:84,haptic:false,pad:0,sensitivity:1,detail:'auto',assist:true,keyMode:'auto',pace:'auto'};
const keyModes={auto:'自动',on:'常显',off:'隐藏'};
const padSizes=['标准','大','小'];
const canBuzz=typeof navigator.vibrate==='function'&&navigator.maxTouchPoints>0;
try{
 const saved=JSON.parse(localStorage.getItem('rim-rush-settings')||'{}');
 if(Relay.validRules(saved.rules))matchRules=Hoops.rules(saved.rules);
 if(['auto','walk','sprint'].includes(saved.pace))prefs.pace=saved.pace;
 muted=saved.muted===true;prefs.music=saved.music!==false;prefs.haptic=canBuzz&&saved.haptic===true;

  if(Number.isInteger(saved.track)&&Deck.tracks[saved.track])prefs.track=saved.track;
  for(const k of ['musicVolume','fxVolume']){
   if(Number.isInteger(saved[k])&&saved[k]>=0&&saved[k]<=100)prefs[k]=saved[k]
  }
  if([.8,1,1.25].includes(saved.sensitivity))prefs.sensitivity=saved.sensitivity;
  if(['auto','economy','high'].includes(saved.detail))prefs.detail=saved.detail;
  if(saved.assist===false)prefs.assist=false;
 if(['on','off'].includes(saved.keyMode))prefs.keyMode=saved.keyMode;
 if([1,2].includes(saved.pad))prefs.pad=saved.pad
}catch{}
if(new URLSearchParams(location.search).get('keys')==='1'){
 prefs.keyMode='on';remember();
 // Apply a shared keyboard link once, then respect changes made in settings.
 const here=new URL(location.href);here.searchParams.delete('keys');
 try{history.replaceState(history.state,'',here.href)}catch{}
}
game.dataset.pad=String(prefs.pad);
function remember(){
 try{localStorage.setItem('rim-rush-settings',JSON.stringify({...prefs,rules:savedRules||matchRules,track:prefs.track===-2?-1:prefs.track,muted}));return true}catch{return false}
}
function setMute(value){
 muted=value;window.Sfx?.mute(muted);
 $('#sound').innerHTML=icon(muted?'mute':'sound');
 $('#sound').setAttribute('aria-pressed',String(!muted));
 Deck.onchange?.();
 remember()
}
if(muted)setMute(true);
wire('#sound',()=>{setMute(!muted);sound('tap')});
let nextPulse=0;
function pulse(duration){
 if(!prefs.haptic||Teams.bench||document.hidden||performance.now()<nextPulse)return;
 nextPulse=performance.now()+75;
 try{navigator.vibrate(duration)}catch{}
}

Renderer.tune(prefs.detail);
function settingsRow(){
 return '<div id="feedback"><button id="allSound"></button><button id="bgm"></button><button id="tunes">选曲 / 音量</button>'+
  (canBuzz?'<button id="buzz"></button>':'')+
  '<button id="padSize"></button><button id="joystickSpeed"></button><button id="quality"></button><button id="helpTip"></button><button id="keyMode"></button></div>'
}
function feedbackMenu(){
 const head=sheet.querySelector('h2');
 head.insertAdjacentHTML('beforeend','<button id="layoutButton">'+icon('gear')+'自定义按键</button>');
 wire('#layoutButton',()=>TouchLayout.open());
 const update=(key,label,on)=>{
  const b=$(key);
  b.textContent=label+'　'+(on?'开':'关');b.setAttribute('aria-pressed',String(on))
 };
 function sync(){
  update('#allSound','声音',!muted);update('#bgm','音乐',prefs.music&&!muted);
  if(canBuzz)update('#buzz','震感',prefs.haptic);

   update('#helpTip','提示',prefs.assist);
   $('#keyMode').textContent='键位 '+keyModes[prefs.keyMode];
   $('#keyMode').title='切换电脑键位显示方式';
   $('#keyMode').setAttribute('aria-pressed',String(game.classList.contains('keyboard')));
   $('#joystickSpeed').textContent='摇杆 '+(prefs.sensitivity===1?'标准':prefs.sensitivity>1?'灵敏':'细腻');
   $('#quality').textContent='画质 '+({auto:'自动',economy:'流畅',high:'高清'})[prefs.detail];
  if($('#padSize')){
   const v=padSizes[prefs.pad];
   $('#padSize').textContent='按键 '+v;
   $('#padSize').setAttribute('aria-label','当前按键尺寸'+v+'，点按切换尺寸')
  }
 }
 wire('#allSound',()=>{setMute(!muted);sync();sound('tap')});
 wire('#bgm',()=>{prefs.music=muted||!prefs.music;if(prefs.music&&muted)setMute(false);remember();sync();Deck.onchange?.();sound('tap')});
 wire('#tunes',()=>musicMenu(()=>{
  hide();
  if(playing&&!ended)pauseMenu();else if(!playing)settingsMenu()
 }));
 if($('#padSize'))wire('#padSize',()=>{
  prefs.pad=(prefs.pad+1)%padSizes.length;
  game.dataset.pad=String(prefs.pad);TouchLayout.apply();
  remember();sync();sound('tap')
 });
 if(canBuzz)wire('#buzz',()=>{prefs.haptic=!prefs.haptic;remember();sync();pulse(32)});

 wire('#quality',()=>{prefs.detail=({auto:'economy',economy:'high',high:'auto'})[prefs.detail];Renderer.tune(prefs.detail);if(prefs.detail==='high')upgradeArt();remember();sync()});
 wire('#joystickSpeed',()=>{prefs.sensitivity=prefs.sensitivity===1?1.25:prefs.sensitivity>1?.8:1;remember();sync()});
 wire('#keyMode',()=>{
  prefs.keyMode=({auto:'on',on:'off',off:'auto'})[prefs.keyMode];
  controls.setKeyMode(prefs.keyMode);remember();sync();sound('tap')
 });
 wire('#helpTip',()=>{prefs.assist=!prefs.assist;remember();sync()});
 sync()
}
let offlineNote=window.rimArt?'单文件版':Rooms.lan?'局域网版':'本地预览';
let offlineAction=null;
function updateOfflineLabel(){
 const label=$('#offlineNote');
 if(!label)return;
 label.textContent=offlineNote;label.disabled=!offlineAction;label.onclick=offlineAction
}
function settingsMenu(){
 popup('游戏设置',settingsRow()+'<p>摇杆上方从左到右是行走、自动、冲刺。自动档轻推走、外圈冲。自动画质不改变判定速度。<br>'+$('#releaseVersion').textContent+'　·　<button id="offlineNote"></button></p><button class="primary" id="doneSettings">完成</button>');
 feedbackMenu();updateOfflineLabel();wire('#doneSettings',hide)
}
wire('#settings',settingsMenu);
wire('#mine',()=>chooseSide(0));wire('#rival',()=>chooseSide(1));
// Pair the two editions without depending on the order of the card strip.
const primes=new Map([[0,10],[1,11]]);
for(const p of roster)if(p.prime)primes.set(p.source,p.id);
const regular=new Map([...primes].map(([a,b])=>[b,a]));
const basePick=id=>regular.get(id)??id;
const otherEdition=id=>regular.get(id)??primes.get(id);
function savedPicks(key){
 try{
  const list=JSON.parse(localStorage.getItem('rim-'+key));
  if(Array.isArray(list))return [...new Set(list.filter(id=>primes.has(id)))]
 }catch{}
 return []
}
const favorites=new Set(savedPicks('stars')),recent=savedPicks('recent');
function storePicks(key,items){
 try{localStorage.setItem('rim-'+key,JSON.stringify([...items]))}catch{}
}
function rememberPick(id){
 id=basePick(id);
 if(!primes.has(id))return;
 const idx=recent.indexOf(id);if(idx>=0)recent.splice(idx,1);
 recent.unshift(id);recent.length=Math.min(16,recent.length);
 storePicks('recent',recent)
}
wire('#find',()=>findPlayer(choices[editSide],id=>{select(id);focusPlayer();cards()}));
function findPlayer(active,choose,exit=hide){
 const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f\s·.'’#-]/g,'').toLowerCase();
 const aliases={0:'老詹 詹皇 LBJ',1:'黑曼巴',2:'克莱 佛祖',3:'阿德',4:'泡椒 PG13',5:'SGA',6:'浓眉 AD',9:'狼王',
  12:'飞人 MJ',13:'萌神 小学生',14:'大姚',15:'大鲨鱼',16:'答案 AI',17:'麦迪 TMac',18:'死神 KD',19:'大胡子',
  23:'大虫',24:'大梦',25:'石佛',26:'司机',29:'闪电侠',30:'CP3',31:'玫瑰',32:'威少',35:'小卡',37:'约老师',
  39:'华子',40:'斑马',44:'胖虎',56:'利指导',60:'大帝',65:'蜘蛛',85:'甜瓜',86:'魔兽',88:'跑车',
  89:'妖刀',94:'阿联',95:'大郅',107:'手套',123:'海军上将',125:'邮差',127:'飞猪',129:'滑翔机'};
 const list=roster.filter(p=>primes.has(p.id)).map(p=>{
  const prime=roster[primes.get(p.id)];
  const terms=[p.name,p.full,p.en,p.team,p.off.label,p.def.label,p.passive,p.heat.label,
   prime.off.label,prime.def.label,prime.passive,prime.chain.label,aliases[p.id]||''];
  return [p,terms.map(normalize).join('|')]
 });
 const filters=[
  ['全部',()=>true],['★ 收藏',p=>favorites.has(p.id)],['最近',p=>recent.includes(p.id)],
  ['射手',groups[1][1]],['扣将',p=>p.dunk>=92],['后卫',groups[2][1]],['锋线',groups[3][1]],
  ['内线',groups[4][1]],['防守',p=>p.perimeter>=90||p.interior>=92]
 ];
 const sorts=[['','默认排序'],['dunk','扣篮'],['three','三分'],['mid','中投'],['board','篮板'],['block','盖帽'],
  ['handle','控球'],['pace','速度'],['interior','内防'],['perimeter','外防'],['cm','身高']];
 popup('球星库','<div id="library">'+
  '<header><strong>球星库 <i></i></strong><input id="lookup" type="search" placeholder="球员 / 球队 / 号码 / 招式" autocomplete="off" aria-label="搜索球星">'+
  '<button id="drawPick" aria-label="随机预览球员">'+icon('shuffle')+'随机</button>'+
  '<select aria-label="排序" id="order">'+sorts.map(([key,label])=>'<option value="'+key+'">'+label+(key?' ↓':'')+'</option>').join('')+'</select></header>'+
  '<div class="catalog"><div id="browseTabs">'+filters.map(([name],i)=>'<button data-tab="'+i+'">'+name+'</button>').join('')+'</div>'+
  '<div id="gridPlayers" aria-label="球员名单"></div></div>'+
  '<aside id="scout"><div class="profileHead"><span><b></b><small></small></span><button id="favorite" aria-label="收藏球员"></button></div>'+
  '<div id="scoutArt"><i></i><canvas width="324" height="388"></canvas><section></section></div>'+
  '<div id="skillPair"></div><div id="found"></div></aside></div>',exit);
 const input=$('#lookup'),order=$('#order'),grid=$('#gridPlayers'),pane=$('#scout'),results=$('#found'),tabs=$('#browseTabs');
 const star=$('#favorite'),art=$('#scoutArt'),canvas=art.querySelector('canvas'),ctx=canvas.getContext('2d');
 let category=0,focus=basePick(active),actor=null,prior=0;
 const lazy='IntersectionObserver' in window?new IntersectionObserver(entries=>{
  for(const e of entries)if(e.isIntersecting&&grid.contains(e.target)){
   e.target.src=faceAt(+e.target.dataset.head).src;lazy.unobserve(e.target)
  }
 },{root:grid,rootMargin:'40px'}):null;
 const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
 // One dribbling model at a time. Grid cards use only visible head thumbnails.
 function draw(t){
  if(!canvas.isConnected||!actor)return;
  const h=starOf(actor).height;
  actor.drib=(t/28+.045)%1;
  ctx.clearRect(0,0,324,388);ctx.save();ctx.translate(151,361);ctx.scale(1.79/h,1.79/h);
  ctx.fillStyle='#0908129e';ctx.beginPath();ctx.ellipse(0,-2,78,11,0,0,Math.PI*2);ctx.fill();
  Athletes.draw(ctx,actor,t,faceAt(focus),true);ctx.restore()
 }
 function animate(now){
  if(!canvas.isConnected)return;
  if(!document.hidden&&now-prior>48){draw(now*.06);prior=now}
  drawing=requestAnimationFrame(animate)
 }
 function highlight(p){
  focus=p.id;const peak=roster[primes.get(focus)],chain=peak.chain;
  grid.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
  grid.querySelector('[data-player="'+focus+'"]')?.setAttribute('aria-pressed','true');
  pane.hidden=false;pane.style.setProperty('--club',p.color);
  $('.profileHead b').textContent=p.full;
  $('.profileHead small').textContent=infoOf(p);
  star.textContent=favorites.has(focus)?'★':'☆';star.setAttribute('aria-pressed',String(favorites.has(focus)));
  art.querySelector('i').textContent=p.no!==''?p.no:'PG';
  const traits=[['three','三分'],['mid','中投'],['dunk','扣篮'],['pace','速度'],['interior','内防'],['perimeter','外防'],['board','篮板'],['block','盖帽']];
  if(order.value&&!traits.some(t=>t[0]===order.value))traits.push(sorts.find(t=>t[0]===order.value));
  traits.sort(([a],[b])=>a===order.value?-1:b===order.value?1:p[b]-p[a]);
  art.querySelector('section').innerHTML=traits.slice(0,3).map(([k,l])=>'<div><span>'+l+'</span><b>'+p[k]+'</b></div>').join('');
  $('#skillPair').innerHTML='<div><span>招牌</span>'+p.off.label+'<small> / '+p.def.label+'</small></div>'+
   '<div><span>觉醒</span>'+chain.label+'<em>变向 → 招牌</em></div><p>'+chain.description+'</p>';
  const option=(id,kind)=>'<button data-card="'+id+'" aria-label="'+roster[id].title+'上场" aria-pressed="'+(active===id)+'">'+kind+'上场</button>';
  results.innerHTML=option(p.id,'常规')+option(peak.id,'觉醒');
  actor=Hoops.create(focus,0).p[0];draw(0);
  if(still)faceAt(focus).ready.then(()=>{if(focus===p.id)draw(0)})
 }
 function update(first=false){
  const query=normalize(input.value),sort=order.value;
  const rows=list.filter(([p,key])=>filters[category][1](p)&&(/^\d+$/.test(query)?String(p.no)===query:key.includes(query))).map(([p])=>p);
  if(sort)rows.sort((p,q)=>q[sort]-p[sort]);
  else if(category===2)rows.sort((p,q)=>recent.indexOf(p.id)-recent.indexOf(q.id));
  tabs.querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===category)));
  $('#library header i').textContent=rows.length;
  lazy?.disconnect();
  grid.innerHTML=rows.map(p=>'<button class="scoutCard" data-player="'+p.id+'" style="--club:'+p.color+'" aria-label="'+p.full+'">'+
    '<i>'+(sort?p[sort]:p.no!==''?'#'+p.no:'PG')+'</i><img draggable="false" alt="" data-head="'+p.id+'"'+(lazy?'':' loading="lazy" src="'+mediaUrl('h'+p.id)+'"')+'>'+
    '<b>'+p.name+'</b>'+(favorites.has(p.id)?'<em>★</em>':'')+'</button>').join('')||
    '<div class="noStars">'+(query?'没找到球员，换个关键词试试':category===1?'点球员名字旁的星星收藏球员':'选过的球员会出现在这里')+'</div>';
  grid.scrollTop=0;
  if(!rows.length){actor=null;pane.hidden=true;results.innerHTML='';return}
  if(lazy)grid.querySelectorAll('img').forEach(img=>lazy.observe(img));
  const selected=first?rows.find(p=>p.id===focus)||rows[0]:rows[0];
  highlight(selected);
  if(first){
   const node=grid.querySelector('[data-player="'+selected.id+'"]');
   if(node)grid.scrollTop=Math.max(0,node.offsetTop-grid.clientHeight/3)
  }
 }
 wire('#drawPick',()=>{
  const pool=[...grid.querySelectorAll('[data-player]')].filter(b=>+b.dataset.player!==focus);
  if(!pool.length)return;
  const tile=pool[Math.floor(Math.random()*pool.length)];
  highlight(roster[+tile.dataset.player]);
  grid.scrollTop=Math.max(0,tile.offsetTop-grid.clientHeight/3);sound('tap')
 });
 grid.onclick=e=>{
  const b=e.target.closest('[data-player]');if(!b)return;
  highlight(roster[+b.dataset.player]);sound('tap')
 };
 star.onclick=()=>{
  if(favorites.has(focus))favorites.delete(focus);else favorites.add(focus);
  storePicks('stars',favorites);
  if(category===1)return update();
  const tile=grid.querySelector('[data-player="'+focus+'"]');
  tile.querySelector('em')?.remove();if(favorites.has(focus))tile.insertAdjacentHTML('beforeend','<em>★</em>');
  star.textContent=favorites.has(focus)?'★':'☆';star.setAttribute('aria-pressed',String(favorites.has(focus)))
 };
 tabs.onclick=e=>{if(e.target.dataset.tab!=null){category=+e.target.dataset.tab;input.value='';update()}};
 results.onclick=e=>{
  const target=e.target.closest('[data-card]');if(!target)return;
  const next=+target.dataset.card;hide();choose(next)
 };
 input.oninput=()=>{category=0;update()};order.onchange=()=>update();
 update(true);
 if(!still)drawing=requestAnimationFrame(animate);
 previewCleanup=()=>lazy?.disconnect();
 if(!navigator.maxTouchPoints)input.focus()
}
wire('#random',()=>{
 const ids=pool().filter(p=>p.id!==choices[editSide]);
 if(!ids.length)return;
 const id=ids[Math.floor(Math.random()*ids.length)].id;
 select(id);focusPlayer();cards()
});
const modes=[
 ['入门','对手反应较慢，适合熟悉投篮时机。'],
 ['标准','对手会盯防、抢篮板和使用招牌动作。'],
 ['高手','对手会逼抢和追帽，注意变向和假动作。'],
 ['练习场','不限时，换点位练投篮、扣篮或盖帽。']
];
const training=()=>!linked&&difficulty===3;
const gymOptions={spot:0,partner:0,free:false,lesson:0};
const lessons=[
 ['自由练习','选择点位和陪练，自由练习出手。'],
 ['摆脱抢断','对手伸手时背身护球，或用变向拉开距离。'],
 ['背身得分','背身推向篮筐，翻身出手，或转身过人再得分。'],
 ['冲刺追帽','从后方追向左筐，对手收球后起跳封盖。'],
 ['干扰三分','按住盯防缩短距离，在出手时形成强干扰或盖帽。']
];
function levelMenu(){
 popup('单人模式','<div class="modes">'+modes.map(([name,hint],i)=>
  '<button data-level="'+i+'" aria-pressed="'+(difficulty===i)+'"><b>'+name+'</b><span>'+hint+'</span></button>').join('')+'</div>');
 document.querySelectorAll('.modes button').forEach((b,i)=>b.onclick=()=>{
  difficulty=i;hide();sound('select');refresh()
 })
}
wire('#level',levelMenu);
function sendSetup(){
 ready=[false,false];offer=null;
 conn.send({t:'setup',stage,rules:matchRules});refresh()
}
function openRules(){
 const locked=linked&&(Teams.active?!Teams.host:seat!==0);
 if(locked)return toast('房主设置 · '+ruleText(matchRules));
 if(offer)return toast('正在同步本场规则');
 const list=[3,5,7,11,15,21];
 popup(Teams.active?'每轮抢分':'对局规则','<div id="ruleForm">'+
  '<div class="ruleChoices">'+list.map(n=>'<button data-goal="'+n+'">'+n+' 分</button>').join('')+'</div>'+
  '<label>自定义目标　<span>1 – 99 分</span><input type="number" step="1" inputmode="numeric" min="1" max="99" id="goal" value="'+matchRules.target+'"></label>'+
  '<label for="timed">90 秒限时<input type="checkbox" id="timed"></label>'+
  '<p id="ruleInfo"></p><button class="primary" id="applyRules">确认赛制</button></div>');
 const input=$('#goal'),time=$('#timed'),apply=$('#applyRules');
 time.checked=matchRules.timed;
 const show=()=>{
  const n=input.valueAsNumber;
  apply.disabled=!Hoops.validTarget(n);
  for(const b of sheet.querySelectorAll('[data-goal]'))b.setAttribute('aria-pressed',Number(b.dataset.goal)===n);
  $('#ruleInfo').textContent=apply.disabled?'请输入 1 到 99 之间的整数。':
   '达到 '+n+' 分且领先至少 2 分获胜。'+(time.checked?'到时分差不足 2 分则加时。':'每次进攻 14 秒。')+
   (linked?'修改后需重新准备。':'')
 };
 input.oninput=()=>{time.checked=false;show()};
 for(const b of sheet.querySelectorAll('[data-goal]'))b.onclick=()=>{
  input.value=b.dataset.goal;time.checked=false;show()
 };
 time.onchange=show;show();
 apply.onclick=()=>{
  if(!Hoops.validTarget(input.valueAsNumber))return;
  const r=Hoops.rules({target:input.valueAsNumber,timed:time.checked});
  hide();sound('select');
  if(Teams.active)return Teams.change({rules:r});
  const changed=!rulesEqual(matchRules,r);
  matchRules=r;
  if(linked&&changed)sendSetup();else refresh();
  if(!linked)remember()
 };
 input.onkeydown=e=>{if(e.key==='Enter')apply.click()}
}
wire('#rules',openRules);
function landscape(){
 if(!navigator.maxTouchPoints||!document.fullscreenEnabled||document.fullscreenElement)return;
 document.documentElement.requestFullscreen({navigationUI:'hide'}).then(()=>screen.orientation?.lock?.('landscape')).catch(()=>{});
}
wire('#play',()=>{landscape();if(linked)toggleReady();else start()});

wire('#shootout',()=>{landscape();start('rack')});
wire('#online',()=>{if(linked)leaveRoom();else roomMenu()});
// Fetch the QR encoder only when a room can display one.
let qrLibrary;
function requestQR(){
 if(window.qrcode)return Promise.resolve(true);
 if(!qrLibrary)qrLibrary=new Promise(resolve=>{
  const script=document.createElement('script');
  script.src=$('script[data-qr]').dataset.qr;
  script.onload=script.onerror=()=>{
   if(!window.qrcode){script.remove();qrLibrary=null}
   resolve(!!window.qrcode)
  };
  document.head.appendChild(script)
 });
 return qrLibrary
}
async function drawCode(box,link,label){
 if(!await requestQR()||!box.isConnected)return;
 const qr=qrcode(0,'M');qr.addData(link);qr.make();
 box.hidden=false;
 box.innerHTML=qr.createSvgTag({cellSize:5,margin:20,scalable:true})+'<b></b>';
 box.querySelector('b').textContent=label
}
function phoneWelcome(){
 const base=new URL('.',location.href).href;
 popup('手机扫码开玩','<div id="phones"><div class="column">'+
  '<p><strong>两部手机对战</strong><br>两台手机和电脑连同一个 Wi-Fi，扫右侧二维码进入游戏。</p>'+
  '<p>点「好友联机」。一人建房，另一人输房间号。双方点准备后开球。</p>'+
  '<div id="wifiAddress"></div>'+
  '<button class="primary" id="wifiHost">电脑当房主</button>'+
  '<button class="secondary" id="wifiHere">进入选人页</button></div>'+
  '<div id="inviteQR"></div></div>');
 $('#wifiAddress').textContent=base;
 drawCode($('#inviteQR'),base,'请保持启动窗口打开');
 wire('#wifiHost',()=>connect(''));wire('#wifiHere',hide)
}
// Keep the public signaling library off the initial path. The local relay
// never uses it. A cancelled join must stay cancelled if loading finishes late.
// Keep the relay UI off the first-paint path on metered mobile links.
globalThis.Teams={active:false,bench:false};
let teamLibrary=null;
function requestTeams(){
 if(Teams.enter)return Promise.resolve(true);
 if(!teamLibrary)teamLibrary=new Promise(resolve=>{
  const script=document.createElement('script');
  script.src=$('script[data-room]').dataset.room;
  script.onload=script.onerror=()=>{
   if(!Teams.enter){script.remove();teamLibrary=null}
   resolve(!!Teams.enter)
  };
  document.head.appendChild(script)
 });
 return teamLibrary
}
let peerLibrary=null;
function requestPeer(){
 if(Rooms.lan||window.Peer)return Promise.resolve(true);
 if(!peerLibrary)peerLibrary=new Promise(resolve=>{
  const script=document.createElement('script');
  script.src='vendor/peerjs.min.js';script.fetchPriority='high';
  script.onload=script.onerror=()=>{
   if(!window.Peer){script.remove();peerLibrary=null}
   resolve(!!window.Peer)
  };
  document.head.appendChild(script)
 });
 return peerLibrary
}
function roomMenu(initial='',msg=''){
 requestPeer();if(location.protocol!=='file:')requestQR();
 const touch=navigator.maxTouchPoints>0;
 const numberPad=touch?'<div id="digits" aria-label="房间号键盘">'+
   ['1','2','3','4','5','6','7','8','9','清空','0','退格'].map(k=>'<button type="button">'+k+'</button>').join('')+'</div>':'';
 popup(Rooms.lan?'同一 Wi-Fi 联机':'好友联机','<div id="roomForm"><div class="column"><p id="hint"></p>'+
  '<div id="format" aria-label="房间类型"><button data-size="1" aria-pressed="true">快速单挑</button><button id="customRoom" data-size="5" aria-pressed="false">自定义房间</button></div>'+
  '<button class="primary" id="create">创建房间</button><label for="number">已有房间号</label>'+
  '<input id="number" aria-label="六位房间号" inputmode="'+(touch?'none':'numeric')+'" maxlength="6" placeholder="输入 6 位房间号" autocomplete="off">'+
  '<button class="secondary" id="join">加入房间</button></div>'+numberPad+'</div>');
 const field=$('#number');
 const hint=Rooms.lan?'同一 Wi-Fi 下，打开同一个网址，凭房间号加入。':
  location.protocol==='file:'?'打开同一版本，联网后用 6 位房间号加入。':'选赛制开房，或用房间号加入。可扫码或分享链接。';
 $('#hint').textContent=msg||(initial?'收到房间邀请，点击「加入房间」即可进入。':hint);
 if(msg&&/版本不同|更新游戏/.test(msg)&&!Rooms.lan){
  const refreshBuild=document.createElement('a');
  refreshBuild.textContent='检查更新';refreshBuild.href=updateLink(initial);
  $('#hint').append(' ',refreshBuild)
 }
 field.value=initial;
 const show=()=>$('#join').classList.toggle('ready',field.value.length===6);
 field.oninput=()=>{field.value=field.value.replace(/\D/g,'').slice(0,6);show()};
 field.onpaste=e=>{
  const n=e.clipboardData?.getData('text')?.trim().match(/(?:^|#room=)(\d{6})$/);
  if(n){e.preventDefault();field.value=n[1];show()}
 };
 for(const b of document.querySelectorAll('#digits button'))b.onclick=()=>{
  const k=b.textContent;
  field.value=k==='清空'?'':k==='退格'?field.value.slice(0,-1):(field.value+k).slice(0,6);
  sound('tap');show()
 };
 show();
 let size=1;
 for(const b of document.querySelectorAll('#format button'))b.onclick=()=>{
  size=Number(b.dataset.size);
  if(size>1)requestTeams();
  for(const el of document.querySelectorAll('#format button'))el.setAttribute('aria-pressed',el===b);
  $('#hint').textContent=size===1?hint:'每队 1–5 人，创建后可设置人数、电脑和全员随机。'
 };
 wire('#create',()=>connect('',size));
 wire('#join',()=>{
  const n=field.value.trim();
  if(!/^\d{6}$/.test(n)){$('#hint').textContent='请输入 6 位数字';if(!touch)field.focus();return}
  connect(n)
 });
 field.onkeydown=e=>{if(e.key==='Enter')$('#join').click()};
 if(initial)$('#join').focus()
}
let probe=0,roundtrip=0,netTimer=0;
function latencyText(){
 return roundtrip?Math.min(9999,Math.round(roundtrip))+' ms':''
}
function ping(){
 if(!linked||!conn)return;
 probe=performance.now();
 conn.send({t:'ping',probe})
}
function meterPing(stamp){
 if(stamp!==probe||!probe)return;
 const time=Math.max(1,performance.now()-probe);probe=0;
 roundtrip=roundtrip?roundtrip*.65+time*.35:time;
 const el=$('#delay');el.textContent=latencyText();
 el.dataset.level=roundtrip>220?'poor':roundtrip>100?'fair':'good'
}
function leaveRoom(msg){
 clearInterval(netTimer);probe=roundtrip=0;$('#delay').hidden=true;$('#delay').textContent='';
 conn?.close();conn=null;
 const room=seat?code:'';
 const mine=Teams.active?Teams.exit():choices[seat];
 if(savedRules)matchRules=savedRules;
 savedRules=null;
 if(linked){choices=[mine,cpuPick];if(choices[1]===choices[0])choices[1]=choices[0]?0:1}
 linked=false;seat=editSide=0;ready=[false,false];code='';
 home();if(msg)roomMenu(room,msg)
}
function invitation(){
 if(location.protocol==='file:')return code;
 if(!Rooms.lan)return updateLink(code);
 const url=new URL('./',location.href);
 url.search='';url.hash='room='+code;
 return url.href
}
async function connect(n,size=1){
 const form=$('#roomForm');
 if(form){
  if(form.inert)return;
  form.inert=true;
  const updating=await checkRelease(form,n);
  form.inert=false;
  if(updating||!form.isConnected||!modal.open)return
 }
 const localFile=location.protocol==='file:';
 code=n;seat=n?1:0;cpuPick=choices[1];
 const roomLink=invitation;
 popup(n?'加入房间':'创建房间','<div id="waiting"><div class="column"><div id="roomCode" class="big"></div><p id="linkStatus">正在连接房间服务…</p>'+
  '<button id="copy" hidden class="primary">'+icon('copy')+(localFile?'复制房间号':'复制邀请链接')+'</button><button id="cancel" class="secondary">取消</button>'+
  '</div><div id="inviteQR" hidden></div></div>',()=>leaveRoom());
 wire('#cancel',()=>leaveRoom());
 wire('#copy',async()=>{
  const v=roomLink();
  try{
   if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(v);
   else{
    const field=document.createElement('input');field.readOnly=true;field.value=v;
    field.style.cssText='opacity:0;position:absolute;left:0;top:0';
    sheet.appendChild(field);field.select();field.setSelectionRange(0,v.length);
    const ok=document.execCommand('copy');field.remove();if(!ok)throw Error('copy')
   }
   if($('#copy'))$('#copy').textContent=localFile?'房间号已复制':'邀请链接已复制'
  }catch{if($('#linkStatus'))$('#linkStatus').textContent='复制失败，请分享上方房间号'}
 });
 if((!Rooms.lan&&!window.Peer)||((size>1||n)&&!Teams.enter)){
  const entry=$('#waiting');
  $('#linkStatus').textContent='正在载入联机模块…';
  const loaded=await Promise.all([requestPeer(),size>1||n?requestTeams():true]);
  if(!entry.isConnected||!modal.open)return;
  if(!loaded.every(Boolean)){leaveRoom(Teams.stale?'游戏版本不同，请更新游戏后再开房':'联机模块载入失败，请检查网络后重新建房或加入');return}
 }
 let handle;
 try{
  handle=Rooms.open({code:n,size,onStatus(msg,num){
   if(!$('#linkStatus'))return;
   $('#linkStatus').textContent=msg;
   if(num&&!n){
    code=num;$('#roomCode').textContent=num;$('#copy').hidden=false;
    if(!localFile)drawCode($('#inviteQR'),roomLink(),'好友扫码加入')
   }
  },onOpen(num,count,id){
   code=num;linked=true;editSide=seat;ready=[false,false];session=0;series=[0,0];
   savedRules=matchRules;
   if(count>1){Teams.enter(count,id);return}
   if(seat)choices=[0,choices[0]];
   hide();focusPlayer();refresh();sound('select');
   clearInterval(netTimer);netTimer=setInterval(ping,2400);queueMicrotask(ping);
   queueMicrotask(()=>{handle.send({t:'pick',id:choices[seat]});if(!seat)sendSetup()})
  },onJoin:id=>Teams.join(id),onPart:id=>Teams.part(id),onClose(msg){if(!handle||conn===handle)leaveRoom(msg)},onData:receive});
  conn=handle
 }catch{leaveRoom('联机模块未能启动，请用新版浏览器重试')}
}
// Commit a round only after the guest acknowledges the exact picks. A last
// moment cancellation can otherwise leave one browser on the selection screen.
let offer=null, offerNo=0;
function toggleReady(){
 if(offer)return;
 ready[seat]=!ready[seat];
 conn.send({t:'ready',on:ready[seat],id:choices[seat],rules:matchRules,stage});
 refresh();sound('tap');checkStart()
}
function checkStart(){
 if(seat||!ready.every(Boolean)||playing||offer)return;
 offer={no:++offerNo,pair:choices.slice(),session:session+1,stage,rules:matchRules,seed:newSeed()};
 $('#play').textContent='正在同步…';
 conn.send({t:'offer',...offer})
}
function startMessage(m){
 if(seat&&m.t==='offer'&&Number.isSafeInteger(m.no)&&m.session===session+1){
  const ok=ready[1]&&Array.isArray(m.pair)&&m.pair.length===2&&m.pair.every(validId)&&
   Number.isInteger(m.seed)&&m.seed>0&&m.seed<=4294967295&&rulesEqual(m.rules,matchRules)&&m.stage===stage&&m.pair[1]===choices[1]&&Number.isInteger(m.stage)&&!!stages[m.stage];
  if(ok){offer=m;$('#play').textContent='正在同步…'}
  conn.send({t:'ack',no:m.no,ok,session:m.session,id:choices[1],ready:ready[1]});
 }
 if(!offer||m.session!==offer.session||m.no!==offer.no)return;
 if(!seat&&m.t==='ack'){
  if(!m.ok||!ready.every(Boolean)){
   if(!m.ok){
    const changed=validId(m.id)&&m.id!==offer.pair[1];
    ready[1]=changed&&m.ready===true;
    if(changed)choices[1]=m.id
   }
   offer=null;refresh();checkStart();return
  }
  if(!conn.send({t:'start',no:offer.no,session:offer.session}))return
 }else if(!seat||m.t!=='start')return;
 roundSeed=offer.seed;choices=offer.pair;matchRules=Hoops.rules(offer.rules);session=offer.session;changeMap(offer.stage);offer=null;start()
}

const validId=v=>Number.isInteger(v)&&v>=0&&v<roster.length;
function commonMessage(m){
 if(m.t==='ping'&&Number.isFinite(m.probe)){conn.send({t:'pong',probe:m.probe});return true}
 if(m.t==='pong'){meterPing(m.probe);return true}
 if(!playing){
  if(seat&&m.t==='setup'&&Relay.validRules(m.rules)&&Number.isInteger(m.stage)&&stages[m.stage]){
   ready=[false,false];offer=null;matchRules=Hoops.rules(m.rules);changeMap(m.stage);refresh()
  }
  if((m.t==='pick'||m.t==='ready'&&rulesEqual(m.rules,matchRules)&&m.stage===stage)&&validId(m.id)){
   choices[1-seat]=m.id;ready[1-seat]=m.t==='ready'&&m.on===true;refresh();checkStart()
  }
  if(['offer','ack','start'].includes(m.t))startMessage(m);
  return true
 }
 return false
}
function scoreline(){return '系列赛　'+series[0]+' ∶ '+series[1]}
