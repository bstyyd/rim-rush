'use strict';
const lobby=$('#lobby'),game=$('#game'),modal=$('#modal'),sheet=$('#sheet'),notice=$('#notice');
let choices=[0,1], editSide=0, difficulty=0, muted=false, toastTimer;

let results=[],series=[0,0];
let conn=null, seat=0, linked=false, code='', ready=[false,false], cpuPick=1, session=0;
let playing=false, paused=false, ended=false, state=null, countdown=0;
const sound=k=>window.Sfx?.play(k);
document.addEventListener('pointerdown',()=>window.Sfx?.unlock(),{capture:true});
function toast(msg){
 clearTimeout(toastTimer);notice.textContent=msg;notice.classList.add('show');
 toastTimer=setTimeout(()=>notice.classList.remove('show'),2300);
}
function wire(sel,fn){$(sel).onclick=fn}
function hide(){modal.close()}
function popup(title,html,exit=hide){
 sheet.innerHTML='<h2>'+title+'</h2>'+ (exit?'<button class="x" aria-label="关闭">'+icon('close')+'</button>':'')+html;
 if(exit)wire('.x',exit);
 modal.oncancel=e=>{e.preventDefault();if(exit)exit()};
 if(!modal.open)modal.showModal();
 modal.scrollTop=0;
}
function explain(){
 const text=[
  '<p><strong>75 秒单挑</strong>　清空对手体力即可获胜。超时比较剩余体力比例。</p>'+
  '<p><strong>移动</strong>　左手推摇杆或按 WASD。上下错开直线球。暂停可调触控按键大小。</p>'+
  '<p><strong>普攻 J</strong>　靠近后长按可四连击。推摇杆并按住普攻会在进入攻击距离后起手。</p>'+
  '<p><strong>技能 U / I</strong>　普攻命中后立刻按技能追击。选人时点球员名字下的招式看详情。</p>',
  '<p><strong>闪身 K</strong>　挨打时按下，消耗一格能量绕到对手身后。冷却 12 秒，倒地后无法闪身。</p>'+
  '<p><strong>大招 O</strong>　命中或受伤都能蓄能，满四格后释放。觉醒版体力更高，小技能冷却更短。</p>'+
  '<p><strong>对消与破球</strong>　同级球迎面相撞会同时消失。大招球能击穿普通技能球。连续受击过多会触发倒地保护。</p>'+
  '<p><strong>练习场</strong>　能量常满，技能免冷却。暂停可看连招演示、开陪练或重置站位。</p>',
  '<p><strong>建房</strong>　点「好友联机」创建房间，分享六位房间号。网页版也能扫码或分享邀请链接。</p>'+
  '<p><strong>开战</strong>　房主选择球场，双方各自选人、点击准备。可选同一球员，回房再战保留比分。</p>'+
  '<p><strong>网络</strong>　联机时保持浏览器在前台。退出房间会断开双方连接。联机菜单不会暂停对局。</p>'+
  '<p><strong>同一 Wi-Fi</strong>　电脑运行局域网版，两台设备扫同一个网址，即可在局域网内联机。</p>'
 ];
 popup('玩法说明','<div id="guide"><div class="guideTabs">'+['基础操作','对战技巧','好友联机'].map((title,i)=>'<button data-tab="'+i+'">'+title+'</button>').join('')+
  '</div><div id="lesson"></div></div><button class="primary" id="ok">知道了</button>');
 const tabs=[...document.querySelectorAll('.guideTabs button')];
 function page(i){
  $('#lesson').innerHTML=text[i];
  tabs.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));
  modal.scrollTop=0
 }
 tabs.forEach((b,i)=>b.onclick=()=>page(i));page(0);
 wire('#ok',hide)
}
const tactics=[
 '第三段普攻挑起对手，立刻接战斧劈扣。',
 '先用后仰躲开近攻，再转身切入追击。',
 '拉开身位连投，等对手靠近再绕切。',
 '贴近后背打定住对手，再接翻身直臂。',
 '用交叉变向靠近，侧撤后瞄准原球道。',
 '蛇形突破命中就按节奏急停，可提前结束突破动作。',
 '看准对手出招时封盖，反扣后追空接。',
 '上下错开对手，漂移拉开距离再远投。',
 '虚晃引对手出手，背打命中后接普攻。',
 '先用怒吼扛住近攻，趁护甲还在用长臂。',
 '黑甲突破追人，暗炎战斧在落地时再击一次。',
 '用幻影后仰拉开身位，等对手闪身后再连投。'
];
function badgeFor(id,i){
 const skills=Fight.skills[id],picture={drive:1,dunk:2,shoot:3,block:4};
 const slots=[0,picture[skills[0].pose],skills[1].pose===skills[0].pose?8:picture[skills[1].pose],id,5];
 const n=slots[i],special=i===3,cols=special?4:3;
 const pos=(n%cols*100/(cols-1))+'% '+Math.floor(n/cols)*50+'%';
 return '<i class="ability'+(special?' signature':'')+'" style="--pos:'+pos+'"></i>'
}
function moves(id){
 const p=roster[id];
 const info='<div class="fileCard" style="--accent:'+p.color+'">'+
   '<div class="profile"><img src="'+mediaUrl('h'+id)+'" alt=""><b>'+p.full+'</b><span>'+p.team+(p.no?'　#'+p.no:'')+(p.mask?'　'+p.mask:'')+'</span>'+
   '<p>'+tactics[id]+'</p></div>'+
   '<div class="techs">'+Fight.skills[id].map((m,i)=>
    '<div class="tech">'+badgeFor(id,i+1)+'<div><small>'+['U','I','O'][i]+'　'+(i<2?m.cd+' 秒':'4 格能量')+'</small><b>'+m.name+'</b><p>'+m.desc+'</p></div></div>'
   ).join('')+'</div></div>';
 const actions='<div class="buttons">'+(linked?'':'<button class="primary" id="drill">用他练习</button><button class="secondary" id="demo">连招演示</button>')+
  '<button class="secondary" id="ok">返回选人</button></div>';
 popup(p.title,info+actions);
 wire('#ok',hide);
 if(!linked){
  const load=auto=>{
   if(choices[0]!==id)choices=[id,choices[0]];
   editSide=0;difficulty=3;refresh();landscape();start();
   if(auto)showCombo()
  };
  wire('#drill',()=>load(false));wire('#demo',()=>load(true))
 }
}
function changeMap(id,send=false){
 if(!Number.isInteger(id)||!stages[id])return;
 stage=id;
 const file=mediaUrl('c'+stage);
 $('#mapPick img').src=file;
 $('#mapPick span').textContent=stages[stage];
 getStage(id);
 $('.scene').style.backgroundImage='url("'+getStage(id).getAttribute('src')+'")';
 if(send&&linked&&!seat)conn.send({t:'map',stage})
}
function maps(){
 if(linked&&seat)return toast('球场由房主选择');
 if(ready[seat])return toast('请先取消准备');
 popup('选择球场','<div id="maps">'+stages.map((name,i)=>'<button class="mapCard '+(stage===i?'chosen':'')+'" data-stage="'+i+'"><img alt="" src="'+mediaUrl('c'+i)+'"><b>'+name+'</b></button>').join('')+'</div>'+
 '<button id="randomMap" class="secondary">'+icon('shuffle')+'随机球场</button>');
 const set=id=>{changeMap(id,true);sound('select');hide()};
 document.querySelectorAll('.mapCard').forEach((b,i)=>b.onclick=()=>set(i));
 wire('#randomMap',()=>set((stage+1+Math.floor(Math.random()*(stages.length-1)))%stages.length))
}
wire('#mapPick',maps);
function refresh(){
 const tags=linked?['1P','2P']:['1P','CPU'];
 $('#heroes').innerHTML=choices.map((id,i)=>{
  const {sprite,flip}=matchupArt(id,i);
  return '<div class="star '+(i?'right':'')+'" style="--flip:'+flip+'"><img src="'+sprite.getAttribute('src')+'" alt=""></div>'
 }).join('');
 $('#plates').innerHTML=choices.map((id,i)=>{
  const p=roster[id];return '<div class="plate '+(i?'right':'')+'"><button class="identity" aria-label="选择'+tags[i]+'球员"><i>'+tags[i]+'</i><b>'+p.name+'</b></button>'+
  '<div class="ename"><strong>'+(p.no?'#'+p.no:p.team)+'</strong>'+p.en+'</div>'+
  '<button class="moves" aria-label="'+p.title+'招式">'+icon('bolt')+(p.mask?'觉醒 · ':'')+Fight.skills[id][2].name+'　›</button></div>';
 }).join('');
 document.querySelectorAll('.plate').forEach((el,i)=>{
  el.querySelector('.identity').onclick=()=>chooseSide(i);
  el.querySelector('.moves').onclick=()=>moves(choices[i]);
 });
 $('#roster').innerHTML=roster.map(p=>{
  const a=choices[0]===p.id,b=choices[1]===p.id;
  return '<button aria-label="'+p.title+'" aria-pressed="'+(choices[editSide]===p.id)+'" class="pick '+(a||b?'active ':'')+(a&&b?'mirror ':'')+(p.mask?'special':'')+'" style="--glow:'+(a?'#ff542e':'#a46aff')+'">'+
  '<span class="crop"><img src="'+mediaUrl('h'+p.id)+'" alt=""></span>'+(p.mask?'<span class="awake">觉醒</span>':'')+(a?'<i>1P</i>':'')+(b?'<i class="com" style="--glow:#9750ef">'+tags[1]+'</i>':'')+'</button>'
 }).join('');
 document.querySelectorAll('.pick').forEach((el,i)=>el.onclick=()=>select(i));
 $('#mine').classList.toggle('on',!editSide);$('#rival').classList.toggle('on',!!editSide);
 $('#mine').textContent=linked?(seat?'房主':'我方 1P'):'我方';
 $('#rival').textContent=linked?(seat?'我方 2P':'好友'):'对手';
 $('#level span').textContent=modes[difficulty][0];
 $('#level').hidden=linked;
 $('.actions').classList.toggle('linked',linked);
 $('#play').innerHTML=icon('play')+(linked?(ready[seat]?'取消准备':'准备开战'):training()?'进入练习':'单人开战');
 $('#online').innerHTML=icon(linked?'close':'duo')+(linked?'退出房间':'好友联机');
 if(offer)$('#play').textContent='正在同步…';
 if(linked)$('#roomFlag').textContent=(session?scoreline():code)+'　'+(ready[1-seat]?'对手已准备':'等待对手准备');
 $('#roomFlag').hidden=!linked
}
function chooseSide(side){
 if(linked&&side!==seat)return toast('好友自行选人');
 editSide=side;sound('tap');refresh()
}
function select(id){
 if(ready[seat])return toast('请先取消准备');
 if(!linked&&choices[1-editSide]===id)choices[1-editSide]=choices[editSide];
 choices[editSide]=id;sound('select');refresh();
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
const prefs={music:false,haptic:false,pad:0};
const padSizes=['标准','大','小'];
const canBuzz=typeof navigator.vibrate==='function'&&navigator.maxTouchPoints>0;
try{
 const saved=JSON.parse(localStorage.getItem('rim-rush-settings')||'{}');
 muted=saved.muted===true;prefs.music=saved.music===true;prefs.haptic=canBuzz&&saved.haptic===true;
 if([1,2].includes(saved.pad))prefs.pad=saved.pad
}catch{}
game.dataset.pad=String(prefs.pad);
function remember(){
 try{localStorage.setItem('rim-rush-settings',JSON.stringify({...prefs,muted}))}catch{}
}
function setMute(value){
 muted=value;window.Sfx?.mute(muted);
 $('#sound').innerHTML=icon(muted?'mute':'sound');
 $('#sound').setAttribute('aria-pressed',String(!muted));
 remember()
}
if(muted)setMute(true);
wire('#sound',()=>{setMute(!muted);sound('tap')});
let nextPulse=0;
function pulse(duration){
 if(!prefs.haptic||document.hidden||performance.now()<nextPulse)return;
 nextPulse=performance.now()+75;
 try{navigator.vibrate(duration)}catch{}
}
function settingsRow(){
 return '<div id="feedback"><button id="allSound"></button><button id="bgm"></button>'+
  (canBuzz?'<button id="buzz"></button>':'')+
  (joystick.offsetWidth?'<button id="padSize"></button>':'')+'</div>'
}
function feedbackMenu(){
 const update=(key,label,on)=>{
  const b=$(key);
  b.textContent=label+'　'+(on?'开':'关');b.setAttribute('aria-pressed',String(on))
 };
 function sync(){
  update('#allSound','声音',!muted);update('#bgm','音乐',prefs.music&&!muted);
  if(canBuzz)update('#buzz','震感',prefs.haptic);
  if($('#padSize')){
   const v=padSizes[prefs.pad];
   $('#padSize').textContent='按键 '+v;
   $('#padSize').setAttribute('aria-label','当前按键尺寸'+v+'，点按切换尺寸')
  }
 }
 wire('#allSound',()=>{setMute(!muted);sync();sound('tap')});
 wire('#bgm',()=>{prefs.music=muted||!prefs.music;if(prefs.music&&muted)setMute(false);remember();sync();sound('tap')});
 if($('#padSize'))wire('#padSize',()=>{
  prefs.pad=(prefs.pad+1)%padSizes.length;
  game.dataset.pad=String(prefs.pad);
  remember();sync();sound('tap')
 });
 if(canBuzz)wire('#buzz',()=>{prefs.haptic=!prefs.haptic;remember();sync();pulse(32)});
 sync()
}
wire('#mine',()=>chooseSide(0));wire('#rival',()=>chooseSide(1));
wire('#random',()=>{const ids=roster.filter(p=>!choices.includes(p.id));select(ids[Math.floor(Math.random()*ids.length)].id)});
const modes=[
 ['简单','对手会放慢节奏，适合熟悉操作。'],
 ['标准','对手会走位、闪身，注意连段时机。'],
 ['困难','对手主动追击，会躲球和打断连招。'],
 ['练习场','不限时，能量常满，招式免冷却。']
];
let sparring=false, bestHits=0,bestDamage=0;
const training=()=>!linked&&difficulty===3;
function levelMenu(){
 popup('单人模式','<div class="modes">'+modes.map(([name,hint],i)=>
  '<button data-level="'+i+'" aria-pressed="'+(difficulty===i)+'"><b>'+name+'</b><span>'+hint+'</span></button>').join('')+'</div>');
 document.querySelectorAll('.modes button').forEach((b,i)=>b.onclick=()=>{
  difficulty=i;hide();sound('select');refresh()
 })
}
wire('#level',levelMenu);
function landscape(){
 if(!navigator.maxTouchPoints||!document.fullscreenEnabled||document.fullscreenElement)return;
 document.documentElement.requestFullscreen({navigationUI:'hide'}).then(()=>screen.orientation?.lock?.('landscape')).catch(()=>{});
}
wire('#play',()=>{landscape();if(linked)toggleReady();else start()});
wire('#online',()=>{if(linked)leaveRoom();else roomMenu()});
function drawCode(box,link,label){
 const qr=qrcode(0,'M');qr.addData(link);qr.make();
 box.hidden=false;
 box.innerHTML=qr.createSvgTag({cellSize:5,margin:20,scalable:true})+'<b></b>';
 box.querySelector('b').textContent=label
}
function phoneWelcome(){
 const base=new URL('.',location.href).href;
 popup('手机扫码开玩','<div id="phones"><div class="column">'+
  '<p><strong>两部手机对战</strong><br>两台手机和电脑连同一个 Wi-Fi，扫右侧二维码进入游戏。</p>'+
  '<p>点「好友联机」。一人建房，另一人输房间号。双方点准备后开战。</p>'+
  '<div id="wifiAddress"></div>'+
  '<button class="primary" id="wifiHost">电脑当房主</button>'+
  '<button class="secondary" id="wifiHere">进入选人页</button></div>'+
  '<div id="inviteQR"></div></div>');
 $('#wifiAddress').textContent=base;
 drawCode($('#inviteQR'),base,'请保持启动窗口打开');
 wire('#wifiHost',()=>connect(''));wire('#wifiHere',hide)
}
function roomMenu(initial='',msg=''){
 const touch=navigator.maxTouchPoints>0;
 const numberPad=touch?'<div id="digits" aria-label="房间号键盘">'+
   ['1','2','3','4','5','6','7','8','9','清空','0','退格'].map(k=>'<button type="button">'+k+'</button>').join('')+'</div>':'';
 popup(Rooms.lan?'同一 Wi-Fi 联机':'好友联机','<div id="roomForm"><div class="column"><p id="hint"></p>'+
  '<button class="primary" id="create">创建房间</button><label for="number">已有房间号</label>'+
  '<input id="number" aria-label="六位房间号" inputmode="'+(touch?'none':'numeric')+'" maxlength="6" placeholder="输入 6 位房间号" autocomplete="off">'+
  '<button class="secondary" id="join">加入房间</button></div>'+numberPad+'</div>');
 const field=$('#number');
 const hint=Rooms.lan?'两台设备打开同一个局域网网址后，分享房间号或扫码加入。':
  location.protocol==='file:'?'两人打开游戏文件并连接网络，用 6 位房间号加入。':'建房后可扫码或分享邀请链接。双方选好球员后点准备。';
 $('#hint').textContent=msg||(initial?'收到房间邀请，点击「加入房间」即可进入。':hint);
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
 wire('#create',()=>connect(''));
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
 if(linked){choices=[choices[seat],cpuPick];if(choices[1]===choices[0])choices[1]=choices[0]?0:1}
 linked=false;seat=editSide=0;ready=[false,false];code='';
 home();if(msg)roomMenu('',msg)
}
function connect(n){
 const localFile=location.protocol==='file:';
 code=n;seat=n?1:0;cpuPick=choices[1];
 const roomLink=()=>{
  const url=new URL(location.href);url.search='';url.hash='room='+code;
  return localFile?code:url.href
 };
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
 let handle;
 try{
  handle=Rooms.open({code:n,onStatus(msg,num){
   if(!$('#linkStatus'))return;
   $('#linkStatus').textContent=msg;
   if(num&&!n){
    code=num;$('#roomCode').textContent=num;$('#copy').hidden=false;
    if(!localFile&&window.qrcode)drawCode($('#inviteQR'),roomLink(),'好友扫码加入')
   }
  },onOpen(num){
   code=num;linked=true;editSide=seat;ready=[false,false];session=0;series=[0,0];
   if(seat)choices=[0,choices[0]];
   hide();refresh();sound('select');
   clearInterval(netTimer);netTimer=setInterval(ping,2400);queueMicrotask(ping);
   queueMicrotask(()=>{handle.send({t:'pick',id:choices[seat]});if(!seat)handle.send({t:'map',stage})})
  },onClose(msg){if(!handle||conn===handle)leaveRoom(msg)},onData:receive});
  conn=handle
 }catch{leaveRoom('联机模块未能启动，请用新版浏览器重试')}
}
// Commit a round only after the guest acknowledges the exact picks. A last
// moment cancellation can otherwise leave one browser on the selection screen.
let offer=null, offerNo=0;
function toggleReady(){
 if(offer)return;
 ready[seat]=!ready[seat];
 conn.send({t:'ready',on:ready[seat],id:choices[seat]});
 refresh();sound('tap');checkStart()
}
function checkStart(){
 if(seat||!ready.every(Boolean)||playing||offer)return;
 offer={no:++offerNo,pair:choices.slice(),session:session+1,stage};
 $('#play').textContent='正在同步…';
 conn.send({t:'offer',...offer})
}
function startMessage(m){
 if(seat&&m.t==='offer'&&Number.isSafeInteger(m.no)&&m.session===session+1){
  const ok=ready[1]&&Array.isArray(m.pair)&&m.pair.length===2&&m.pair.every(validId)&&
   m.pair[1]===choices[1]&&Number.isInteger(m.stage)&&!!stages[m.stage];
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
 choices=offer.pair;session=offer.session;changeMap(offer.stage);offer=null;start()
}
let remote={}, remoteAt=0, remoteDown={}, pending=[], lastSnap=0, stepSpan=48, interp=null;
// The host echoes the most recent guest tick it has simulated. Gaps between
// unchanged inputs are consumed one tick at a time. The clock is never used for damage.
let echoTick=-1,ackTick=-1,localWalk=[],walkingView=null,frozen=false;
const buttons=['atk','s1','s2','ult','evade'];
const validId=v=>Number.isInteger(v)&&v>=0&&v<12;
function receive(m){
 if(!linked||!m||typeof m!=='object')return;
 if(m.t==='ping'&&Number.isFinite(m.probe)){conn.send({t:'pong',probe:m.probe});return}
 if(m.t==='pong'){meterPing(m.probe);return}
 if(!playing){
  if(seat&&m.t==='map')changeMap(m.stage);
  if((m.t==='pick'||m.t==='ready')&&validId(m.id)){
   choices[1-seat]=m.id;ready[1-seat]=m.t==='ready'&&m.on===true;refresh();checkStart()
  }
  if(['offer','ack','start'].includes(m.t))startMessage(m);
  return
 }
 if(m.session!==session)return;
 if(m.t==='back'&&ended){home();return}
 if(!seat&&m.t==='input'&&m.data){
  const clamp=v=>Number.isFinite(v)?Math.max(-1,Math.min(1,v)):0;
  remote={x:clamp(m.data.x),y:clamp(m.data.y)};
  for(const k of buttons){remote[k]=!!m.data[k];if(remote[k])remoteDown[k]=true}
  echoTick=Number.isSafeInteger(m.seq)&&m.seq>0&&m.seq<1e6?m.seq-1:-1;
  remoteAt=performance.now()
 }
 if(seat&&m.t==='world'&&!ended){
  if(!validWorld(m))return;
  if(m.s.frame<state.frame)return;
  stepSpan=Math.min(54,Math.max(16,(m.s.frame-state.frame)*1000/60));
  interp=state;lastSnap=performance.now();state=m.s;
  countdown=m.cd;
  ackTick=Number.isSafeInteger(m.ack)&&m.ack>=0?Math.min(m.ack,tick):-1;
  frozen=m.freeze===true;
  localWalk=localWalk.filter(sample=>sample.tick>ackTick);
  if(frozen||state.p[1].act||state.p[1].stun)localWalk=[];
  for(const ev of m.fx)battleEvent(ev);
  if(state.winner!==null)finish()
 }
}
const poses=['idle','run','drive','shoot','dunk','block','hook','jab','hurt','evade','down'];
const events=['hit','cast','ult','land','shot','protect','evade','clash','break'];
function validWorld(m){
 const s=m.s;
 const finite=(v,max=5000)=>Number.isFinite(v)&&Math.abs(v)<=max;
 const slot=v=>Number.isInteger(v)&&v>=0&&v<3;
 const position=o=>finite(o.x)&&finite(o.y)&&finite(o.z);
 return s&&Array.isArray(s.p)&&s.p.length===2&&s.p.every((p,i)=>p&&p.id===choices[i]&&
  position(p)&&Array.isArray(p.cd)&&p.cd.length===3&&p.cd.every(v=>finite(v))&&
  poses.includes(p.pose)&&[1,-1].includes(p.face)&&(p.skill===-1||slot(p.skill))&&
  (!p.act||(finite(p.act.index)&&finite(p.act.dy)&&(p.act.rim==null||finite(p.act.rim)&&[1,-1].includes(p.act.board))))&&
  (p.pose!=='shoot'||Fight.skills[p.id][p.skill]?.pose==='shoot')&&
  p.hp>=0&&p.hp<=p.maxHp&&p.maxHp>0&&p.energy>=0&&p.energy<=4&&
  [p.hp,p.maxHp,p.energy,p.phase,p.combo,p.damage,p.inv,p.stun,p.armor].every(v=>finite(v)))&&
  Array.isArray(s.balls)&&s.balls.length<20&&s.balls.every(b=>b&&[0,1].includes(b.owner)&&
   slot(b.skill)&&position(b)&&Number.isSafeInteger(b.serial)&&b.flight>0&&b.r>0&&b.r<=100&&
   [b.vx,b.vy,b.r,b.age,b.startZ,b.flight].every(v=>finite(v)))&&
  Array.isArray(m.fx)&&m.fx.length<60&&m.fx.every(e=>e&&events.includes(e.type)&&[0,1].includes(e.side)&&
   (slot(e.skill)||(e.skill===-1&&!['cast','ult','land','shot'].includes(e.type)))&&position(e)&&finite(e.damage))&&
  [null,0,1,2].includes(s.winner)&&[m.cd,s.time,s.frame].every(v=>Number.isSafeInteger(v)&&v>=0&&v<=4500)
}
function worldPacket(fx){
  const {p,balls,winner,frame,time}=state;
  const players=p.map(({id,x,y,z,face,hp,maxHp,energy,cd,pose,phase,combo,inv,stun,armor,skill,damage,act})=>
   ({id,x,y,z,face,hp,maxHp,energy,cd,pose,phase,combo,inv,stun,armor,skill,damage,act:act?{index:act.index,rim:act.rim,dy:act.dy,board:act.board}:null}));
  return {t:'world',session,s:{p:players,balls,winner,frame,time},fx,cd:countdown,ack:echoTick,freeze:hold>0}
}
function snapshot(){
 if(linked&&!seat){conn.send(worldPacket(pending));pending=[]}
}
let stickId=null,stickX=0,stickY=0,keys={},held={},tapped={},prevInput='';
const keyboard={KeyJ:'atk',KeyU:'s1',KeyI:'s2',KeyO:'ult',KeyK:'evade'};
function resetInput(){
 releaseStick();keys={};held={};tapped={};prevInput='';
 document.querySelectorAll('#pad .press').forEach(b=>b.classList.remove('press'))
}
function joy(e){
 if(e.pointerId!==stickId)return;
 const b=$('#joystick').getBoundingClientRect(),dx=(e.clientX-b.left-b.width/2)/(b.width*.34),dy=(e.clientY-b.top-b.height/2)/(b.height*.34);
 const len=Math.max(1,Math.hypot(dx,dy));
 // In an upright browser the game is rotated clockwise around its top-left.
 const turn=matchMedia('(orientation:portrait)').matches;
 stickX=(turn?dy:dx)/len;stickY=(turn?-dx:dy)/len;
 if(Math.abs(stickX)<.17)stickX=0;if(Math.abs(stickY)<.17)stickY=0;
 $('#stick').style.transform='translate('+stickX*68+'%,'+stickY*68+'%)'
}
// A touch starting near the left pad can place it under the thumb.
// Directly dragging the visible stick still uses its original center.
const joystick=$('#joystick');
function releaseStick(){
 stickId=null;stickX=stickY=0;
 joystick.style.transform='';joystick.classList.remove('dragging');$('#stick').style.transform=''
}
function grabStick(e){
 if(stickId!==null)return;
 stickId=e.pointerId;joystick.classList.add('dragging');joystick.setPointerCapture(stickId);joy(e)
}
joystick.onpointerdown=grabStick;
game.addEventListener('pointerdown',e=>{
 if(e.target!==game||stickId!==null||e.pointerType!=='touch'||paused||ended||countdown>0)return;
 const screen=game.getBoundingClientRect(),b=joystick.getBoundingClientRect();
 const turn=matchMedia('(orientation:portrait)').matches;
 if(!b.width)return;
 const x=turn?e.clientY-screen.top:e.clientX-screen.left,y=turn?screen.right-e.clientX:e.clientY-screen.top;
 const w=game.clientWidth,h=game.clientHeight;
 if(x<.025*w||x>.36*w||y<.42*h)return;
 const cx=turn?b.top+b.height/2-screen.top:b.left+b.width/2-screen.left;
 const cy=turn?screen.right-b.left-b.width/2:b.top+b.height/2-screen.top;
 const dx=Math.max(b.width*.52,Math.min(w*.32,x))-cx;
 const dy=Math.min(h-b.width*.49,Math.max(h*.48,y))-cy;
 joystick.style.transform='translate('+dx+'px,'+dy+'px)';
 grabStick(e)
});
joystick.onpointermove=joy;
joystick.onlostpointercapture=joystick.onpointercancel=joystick.onpointerup=e=>{if(e.pointerId===stickId)releaseStick()};
function input(){
 const data={x:stickX||(+!!(keys.KeyD||keys.ArrowRight)-!!(keys.KeyA||keys.ArrowLeft)),y:stickY||(+!!(keys.KeyS||keys.ArrowDown)-!!(keys.KeyW||keys.ArrowUp))};
 for(const b of buttons)data[b]=!!(tapped[b]||held[b]);
 tapped={};return data
}
function press(k,on){
 if(on&&!held[k])tapped[k]=true;
 held[k]=on;$('#'+k)?.classList.toggle('press',on)
}
addEventListener('keydown',e=>{
 if(e.code==='Escape'&&playing&&!modal.open){e.preventDefault();pauseMenu();return}
 if(!playing||modal.open)return;
 keys[e.code]=true;const k=keyboard[e.code];if(k)press(k,true);
 if(k||e.code.startsWith('Arrow'))e.preventDefault()
});
addEventListener('keyup',e=>{keys[e.code]=false;const k=keyboard[e.code];if(k)press(k,false)});
function setupControls(){
 const id=choices[seat],sk=Fight.skills[id];
 const badge=i=>badgeFor(id,i);
 $('#pad').innerHTML=buttons.map((k,i)=>'<button id="'+k+'" data-key="'+['J','U','I','O','K'][i]+'">'+
 badge(i)+'<span>'+['普攻',sk[0].name,sk[1].name,'大招','闪身'][i]+'</span><b></b></button>').join('');
 for(const k of buttons){
  const b=$('#'+k);
  b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);press(k,true)};
  b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>press(k,false)
 }
 $('#battleTip').textContent=training()?'暂停可开启陪练或重置站位':'';
 game.classList.toggle('practice',training());
 $('#hud').innerHTML=choices.map((id,i)=>'<div class="meter"><img src="'+mediaUrl('h'+id)+'" alt=""><div><div class="meta"><b>'+(i?'2P':'1P')+'　'+roster[id].title+'</b><small></small></div><div class="life"><b></b><i></i></div><div class="energy"><i></i></div></div></div>').join('')+'<div id="time"></div>';
 cacheHUD();
}
let meters=[],clockFace,actions={},lastHudFrame=-1;
function cacheHUD(){
 meters=[...document.querySelectorAll('.meter')].map(el=>({
  hp:el.querySelector('small'),bar:el.querySelector('.life i'),
  loss:el.querySelector('.life b'),energy:el.querySelector('.energy i')
 }));
 clockFace=$('#time');
 actions=Object.fromEntries(buttons.map(k=>[k,$('#'+k)]));
 lastHudFrame=-1
}
function updateHUD(){
 if(lastHudFrame===state.frame)return;
 lastHudFrame=state.frame;
 state.p.forEach((p,i)=>{
  const v=meters[i];
  if(v.life!==p.hp){
   v.life=p.hp;v.hp.textContent=p.hp+' / '+p.maxHp;
   v.loss.style.width=v.bar.style.width=p.hp/p.maxHp*100+'%'
  }
  if(v.meter!==p.energy){v.meter=p.energy;v.energy.style.width=p.energy*25+'%'}
 });
 const time=training()?'∞':String(Math.ceil(state.time/60));
 if(clockFace.textContent!==time){
  clockFace.textContent=time;
  if(!training()&&state.time>0&&state.time<=600)sound('timer')
 }
 clockFace.classList.toggle('urgent',state.time<601);
 const p=state.p[seat],skills=Fight.skills[p.id];
 ['s1','s2','evade','ult'].forEach((k,i)=>{
  const el=actions[k],f=p.cd[i]||0;
  const ok=i===3?p.energy>=4:i===2?p.energy>=1&&p.pose==='hurt'&&f===0:f===0;
  const badge=el.lastElementChild;
  el.classList.toggle('locked',!ok);el.classList.toggle('charged',ok&&i>=2);
  const label=f?String(Math.ceil(f/60)):i===3&&!ok?Math.floor(p.energy)+'/4':'';
  if(badge.textContent!==label)badge.textContent=label;
  const ratio=f?f/60/(i<2?skills[i].cd:12):i===3?1-p.energy/4:1;
  const value=Math.round(ratio*100);
  if(el.left!==value){el.left=value;badge.style.setProperty('--cd',value+'%')}
 })
}
let hold=0,finishTimer, lastTime=0,accum=0, tick=0;
let demonstrating=false,demoTick=0,guideTimer=0,challenge=false;
const coach=$('#coach');
function clearCoach(){
 demonstrating=challenge=false;clearTimeout(guideTimer);
 coach.hidden=true;game.classList.remove('showingCombo');
 for(const el of Object.values(actions))el.classList.remove('prompt')
}
function showCombo(){
 if(!training())return;
 sparring=false;resetDrill();Drills.place(state);demonstrating=true;demoTick=-30;
 const id=choices[0],r=Drills.routes[id];
 const withKeyboard=!joystick.offsetWidth;
 const text=r.steps.map(([,key,span])=>{
  const skill=buttons.indexOf(key)-1;
  const name=key==='atk'?'普攻 ×'+(span>=60?4:span>30?3:2):key==='ult'?'大招':Fight.skills[id][skill].name;
  return '<span>'+(withKeyboard?'<em>'+actions[key].dataset.key+'</em> ':'')+name+'</span>'
 });
 coach.innerHTML='<b>'+r.hits+' 连击演示　操作可接管</b><div>'+text.join('<i>›</i>')+'</div>';
 game.classList.add('showingCombo');coach.hidden=false
}
function demonstrate(){
 const id=choices[0],r=Drills.routes[id],t=demoTick++;
 if(t===r.end){
  resetDrill();Drills.place(state);
  challenge=id===6;
  game.classList.add('showingCombo');coach.hidden=false;
  coach.firstElementChild.textContent=challenge?'轮到你了　封锁时陪练会出手':'轮到你了　暂停可重看';
  coach.querySelectorAll('span').forEach(el=>el.classList.remove('active'));
  guideTimer=setTimeout(clearCoach,7500);
  return null
 }
 for(const [i,[time,key,span]] of r.steps.entries()){
  if(time===t){
   coach.querySelectorAll('span').forEach((el,j)=>el.classList.toggle('active',i===j));
   actions[key].classList.add('prompt')
  }
  if(time+(span||14)===t)actions[key].classList.remove('prompt')
 }
 return Drills.inputs(id,t)
}
function resetDrill(){
 clearCoach();resetInput();countdown=hold=0;state=Fight.create(...choices);state.p[0].energy=4;
 state.p[0].x=528;state.p[1].x=752;Renderer.reset();lastHudFrame=-1;updateHUD()
}
function drillStep(){
 const [player,target]=state.p;
 if(!demonstrating){
  bestHits=Math.max(bestHits,player.combo);bestDamage=Math.max(bestDamage,player.damage)
 }
 player.energy=4;player.cd.fill(0);state.time=4500;state.winner=null;
 if(!player.hp||!target.hp||!player.comboT&&!target.comboT&&!player.stun&&!target.stun){
  for(const p of state.p)p.hp=p.maxHp
 }
}
function start(){
 hide();resetInput();hold=0;playing=true;ended=paused=false;
 pending=[];remote={};remoteDown={};interp=null;
 echoTick=ackTick=-1;localWalk=[];walkingView=null;frozen=false;
 results=choices.map(()=>({hits:0,damage:0,combo:0}));
 lobby.hidden=true;game.hidden=false;$('#delay').hidden=!linked;game.classList.remove('not-ready');document.body.classList.add('in-game');
 state=Fight.create(...choices);Renderer.reset();setupControls();updateHUD();
 countdown=100;lastTime=performance.now();accum=tick=0;sound('start');
 if(training()){sparring=false;bestHits=bestDamage=0;resetDrill()}
}
function home(){
 clearCoach();clearTimeout(finishTimer);playing=paused=ended=false;ready=[false,false];offer=null;resetInput();
 hide();lobby.hidden=false;game.hidden=true;document.body.classList.remove('in-game');refresh()
}
function scoreline(){
 return '1P　'+series[0]+'  ∶  '+series[1]+'　2P'
}
function battleEvent(event){
 if(event.type==='hit'){
  const s=results[event.side];
  s.damage+=event.damage;s.combo=Math.max(s.combo,state.p[event.side].combo);
  s.hits++;
  pulse(event.skill===2?31:event.damage>17?23:9)
 }
 if(event.type==='evade'&&event.side===seat)pulse(14);
 if(event.type==='clash')pulse(20);
 Renderer.event(event,state)
}
function finish(){
 if(ended)return;
 ended=true;resetInput();game.classList.add('not-ready');
 const winner=state.winner,tie=winner===2,won=winner===seat;
 if(linked&&!tie)series[winner]++;
 sound(tie?'select':won?'win':'lose');
 finishTimer=setTimeout(()=>{
  const id=choices[tie?seat:winner],{sprite,flip}=matchupArt(id,1);
  const text=tie?'势均力敌':won?'对决胜利':'对决失利';
  const end=state.time?'K.O.':'TIME UP';
  const tags=['1P',linked?'2P':'CPU'];
  const stats=results[seat];
  const info=[[stats.damage,'造成伤害'],[stats.hits,'命中次数'],[stats.combo,'最高连击']];
  const body='<div id="recap" class="'+(won?'won':'lost')+'" style="--accent:'+roster[id].color+'">'+
   '<div class="podium"><img src="'+sprite.getAttribute('src')+'" style="transform:scaleX('+flip+')" alt="">'+
   '<div><small>'+end+'　/　'+Math.ceil(state.frame/60)+' 秒</small>'+
   '<b>'+text+'</b><span>'+(linked?scoreline():stages[stage])+'</span></div></div>'+
   '<div class="survivors">'+state.p.map((p,i)=>'<span><em>'+tags[i]+'</em> '+roster[p.id].title+'　'+p.hp+' / '+p.maxHp+'</span>').join('')+'</div>'+
   '<div class="figures">'+info.map(([v,n])=>'<div><b>'+v+'</b>'+n+'</div>').join('')+'</div>'+
   '<div class="buttons"><button class="primary" id="again">'+(linked?'回房再战':'再来一局')+'</button><button class="secondary" id="out">'+(linked?'退出房间':'重新选人')+'</button></div></div>';
  popup(text,body,null);
  wire('#again',()=>{if(linked){conn.send({t:'back',session});home()}else start()});
  wire('#out',()=>linked?leaveRoom():home())
 },1080)
}
function pauseMenu(){
 if(ended||!playing)return;
 resetInput();paused=!linked;
 const practice=training();
 const extra=practice?'<p>最高连击 <strong>'+bestHits+'</strong>　最高连段伤害 <strong>'+bestDamage+'</strong></p>'+
  '<div class="buttons"><button class="secondary" id="spar">'+(sparring?'关闭陪练':'开启陪练')+'</button><button class="secondary" id="repeatDemo">连招演示</button><button class="secondary" id="resetDrill">重置站位</button></div>':'';
 popup(linked?'在线对决':practice?'练习场':'已暂停',(linked?'<p>'+scoreline()+'　'+latencyText()+'<br>联机对局仍在继续，退出将结束双方对局。</p>':'')+extra+settingsRow()+
 '<div class="buttons"><button class="primary" id="resume">继续游戏</button><button class="secondary" id="quit">'+(linked?'退出房间':'返回选人')+'</button></div>',resume);
 feedbackMenu();
 if(practice){
  wire('#repeatDemo',()=>{showCombo();resume()});
  wire('#resetDrill',()=>{resetDrill();resume()});
  wire('#spar',()=>{sparring=!sparring;resetDrill();resume();toast(sparring?'陪练已开启':'对手固定站位')})
 }
 wire('#resume',resume);wire('#quit',()=>linked?leaveRoom():home())
}
function resume(){paused=false;hide();lastTime=performance.now()}
// Some mobile browsers suppress the compatibility click after a thumb drag.
$('#pause').onpointerup=e=>{
 if(e.pointerType==='touch'&&!modal.open){e.preventDefault();pauseMenu()}
};
wire('#pause',()=>{if(!modal.open)pauseMenu()});
addEventListener('blur',resetInput);
document.addEventListener('visibilitychange',()=>{if(document.hidden)window.Sfx?.backing?.(false);if(document.hidden&&playing&&!linked&&!paused&&!ended)pauseMenu()});
game.oncontextmenu=e=>e.preventDefault();
function step(now){
 tick++;
 if(seat){
  const data=input(),s=JSON.stringify(data);
  if(!countdown&&!frozen&&state.frame>0&&ackTick>=0&&!state.p[1].act&&!state.p[1].stun){
   localWalk.push({tick,data});
   if(localWalk.length>24)localWalk.shift()
  }
  if(prevInput!==s||tick%6===0){conn.send({t:'input',data,session,seq:tick});prevInput=s}
  return
 }
 if(hold>0){hold--;return}
 if(countdown>0)countdown--;
 else{
  let own=input(),other;
  if(linked){
   other=now-remoteAt>550?{}:{...remote,...remoteDown};
   if(echoTick>=0)echoTick++
  }else if(training()){
   if(demonstrating&&(own.x||own.y||buttons.some(k=>own[k])))clearCoach();
   if(demonstrating){
    const guided=demonstrate();
    if(!guided)return;
    [own,other]=guided
   }else if(challenge&&state.p[0].pose==='block'&&state.p[0].act?.t===4){
    other={atk:true};challenge=false
   }else other=sparring?Fight.cpu(state,1,1):{}
  }else other=Fight.cpu(state,1,difficulty);
  remoteDown={};Fight.step(state,own,other);
  if(training())drillStep();
  for(const e of state.events){
   battleEvent(e);
   if(linked)pending.push(e);
   if(e.type==='ult')hold=30;
   if(e.type==='clash')hold=Math.max(hold,3);
   if(e.type==='hit')hold=Math.max(hold,e.skill===2?5:e.damage>=16?5:e.damage>=10?4:2);
  }
 }
 if(linked&&(tick%3===0||state.winner!==null||hold>0||pending.length>0))snapshot();
 if(state.winner!==null)finish()
}
// Blend a short prediction into the guest's sprite in open court. Fade it out
// near contact or incoming shots, and always use the authoritative hit animation.
function guestView(screen,now,elapsed){
 const [host,p]=state.p;
 const stop=()=>{walkingView=null;return screen};
 if(ended||frozen||countdown||ackTick<0||!state.frame||now-lastSnap>240)return stop();
 let clearance=Math.abs(host.x-p.x)-116;
 for(const b of state.balls)if(!b.owner)clearance=Math.min(clearance,Math.abs(b.x-p.x)-152);
 if(clearance<=0)return stop();
 const predicted=Fight.previewWalk(p,host,localWalk);
 if(!predicted)return stop();
 const old=walkingView;
 if(old&&old.face===predicted.face&&Math.abs(old.x-predicted.x)<100){
  const ease=1-Math.exp(-elapsed/18);
  predicted.x=old.x+(predicted.x-old.x)*ease;
  predicted.y=old.y+(predicted.y-old.y)*ease
 }
 walkingView=predicted;
 const t=Math.min(1,clearance/105),base=screen.p[1];
 const shown={...(t>.5?predicted:base),x:base.x+(predicted.x-base.x)*t,y:base.y+(predicted.y-base.y)*t};
 return {...screen,p:[screen.p[0],shown]}
}
function loop(now){
 requestAnimationFrame(loop);
 window.Sfx?.backing?.(prefs.music&&playing&&!ended&&!paused&&!document.hidden,state?.time<901);
 if(!playing||paused||ended&&modal.open)return;
 const elapsed=Math.max(0,Math.min(now-lastTime,100));lastTime=now;accum+=elapsed;
 while(accum>=1000/60&&!ended&&playing){step(now);accum-=1000/60}
 if(!playing)return;
 const alpha=Math.max(0,Math.min(1,(now-lastSnap)/stepSpan));
 let screen=state;
 if(seat&&interp&&alpha<1&&!ended){
  const between=(a,b)=>a+(b-a)*alpha;
  const blend=(a,b)=>({...b,x:between(a.x,b.x),y:between(a.y,b.y),z:between(a.z,b.z)});
  const p=state.p.map((p,i)=>{
   const prev=interp.p[i];
   if(Math.abs(p.x-prev.x)>145||prev.face!==p.face)return p;
   const curr=blend(prev,p);
   if(p.pose===prev.pose&&prev.phase<=p.phase)curr.phase=between(prev.phase,p.phase);
   return curr
  });
  const balls=state.balls.map(b=>{
   const old=interp.balls.find(q=>q.serial===b.serial);
   return old?{...blend(old,b),age:between(old.age,b.age)}:b
  });
  screen={...state,p,balls,visualFrame:between(interp.frame,state.frame)}
 }
 if(seat)screen=guestView(screen,now,elapsed);
 Renderer.paint(screen,elapsed,seat,countdown,ended);updateHUD()
}
changeMap(stage);refresh();requestAnimationFrame(loop);
const invite=location.hash.match(/^#room=(\d{6})$/);
if(invite||Rooms.lan&&location.hash==='#phones'){
 try{history.replaceState(null,'',location.href.split('#')[0])}catch{}
 if(invite)roomMenu(invite[1]);else phoneWelcome()
}
if(location.protocol!=='file:'&&!Rooms.lan&&window.isSecureContext&&'serviceWorker' in navigator){
 addEventListener('load',()=>navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>{}),{once:true})
}
