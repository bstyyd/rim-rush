// One host simulates every round, even from the bench. A guest can control
// either side. Spectators only receive confirmed snapshots and never send inputs.
globalThis.Teams=(()=>{
 'use strict';
 const revision = '3.5.0-203510023ab0';
 // An older open tab may have acquired a new service worker between
 // first paint and its first team invitation. Never mix the two builds.
 if(revision!==Rooms.revision)return {active:false,bench:false,stale:true};
 const root=$('#relay'),badge=$('#teamLive'),queue=$('#liveQueue'),R=Relay;
 const names=['赤队','紫队'];
 let room=null,self=-1,count=0,mine=0,bench=false,announced=false,active=[];
 let nextTimer=0,syncTimer=0,acks=null,queues=null,serial=0,seen=0;
 const mineAt=()=>R.locate(room,self);
 const me=()=>room.slots[mineAt()];
 const isHost=()=>self===0;
 const remaining=()=>[R.left(room,0),R.left(room,1)];
 const sideName=id=>id===0?'房主':id<0?'电脑':'球手 '+String(id).padStart(2,'0');
 function enter(size,id){
  hide();count=size;self=id;mine=choices[0];bench=false;announced=false;
  lobby.hidden=true;game.hidden=true;root.hidden=false;
  serial=seen=0;
  if(isHost()){
   matchRules=Hoops.rules({target:5});
   room=R.create(2,mine,stage,matchRules);publish()
  }else{
   root.textContent='正在同步房间…';
   syncTimer=setTimeout(()=>{if(!room)leaveRoom('房间同步超时，请重新加入')},15000)
  }
  clearInterval(netTimer);
  if(!isHost()){netTimer=setInterval(ping,2400);ping()}
 }
 function exit(){
  clearTimeout(syncTimer);clearTimeout(nextTimer);
  root.hidden=true;root.textContent='';badge.hidden=true;showQueue(false);
  game.classList.remove('watching');
  room=queues=acks=null;bench=false;active=[];self=-1;count=0;
  return mine
 }
 function change(opts){
  const epoch=room?.epoch;
  if(!isHost()||!room||!R.change(room,{map:room.map,rules:room.rules,fill:room.fill,...opts}))return false;
  if(epoch!==room.epoch)publish();
  return true
 }
 function join(id){
  if(!isHost()||!room)return;
  if(!R.join(room,id)){conn.drop(id,'当前席位已满，请让房主增加人数或腾出电脑位');return}
  publish()
 }
 function part(id){
  if(!isHost()||!room)return;
  const old=room.phase;
  if(!R.part(room,id,playing?state.score:[0,0]))return;
  if(room.phase!==old){afterRound();return}
  publish()
 }
 function action(msg){
  if(!room)return;
  if(isHost()){if(R.command(room,self,msg))publish()}
  else conn.send(msg)
 }
 function publish(){
  if(!isHost()||!room)return;
  conn.send({t:'line',serial:++serial,room});
  display()
 }
 function prepare(){
  clearTimeout(nextTimer);
  if(!isHost()||!room||!R.prepare(room,newSeed()))return;
  acks=new Set(R.pair(room).filter(u=>u.id>0).map(u=>u.id));
  publish();
  syncTimer=setTimeout(()=>{
   if(!room||room.phase!=='sync')return;
   for(const id of [...acks])conn.drop(id,'同步超时，请重新加入房间')
  },14000);
  commit()
 }
 function commit(){
  if(acks?.size||!R.start(room))return;
  clearTimeout(syncTimer);publish()
 }
 function afterRound(){
  clearTimeout(nextTimer);clearTimeout(syncTimer);acks=null;
  publish();
  if(room.phase==='between')nextTimer=setTimeout(prepare,3600)
 }
 function finishRound(){
  if(!room||room.phase!=='playing')return;
  sound(state.winner===seat?'win':'lose');
  if(!isHost())return;
  const epoch=room.game;
  clearTimeout(nextTimer);
  nextTimer=setTimeout(()=>{
   if(!room||room.game!==epoch||room.phase!=='playing')return;
   if(R.result(room,state.winner,state.score))afterRound()
  },720)
 }
 function nextUp(side){
  return room.slots.find((u,i)=>u&&!u.out&&(i&1)===side&&u!==active[side])
 }
 // The panel never pauses a live room. Rebuild only for lineup changes.
 function showQueue(on){
  queue.hidden=!on;
  badge.setAttribute('aria-expanded',String(on));
  if(!on){queue.textContent='';return}
  queue.innerHTML=names.map((name,side)=>{
   const next=nextUp(side);
   const rows=room.slots.map((v,i)=>{
    if(!v||(i&1)!==side)return '';
    const status=v.away?'离开':v.out?'退场':v===active[side]?'出战':v===next?'下一位':'候场';
    const who=v.id===self?'我':v.id<0?'CPU':v.id===0?'房主':'#'+v.id;
    return '<div class="'+(v.out?'past':v===active[side]?'now':v.id===self?'mine':'')+'">'+
     '<i>'+who+'</i><b>'+roster[v.pick].title+'</b><em>'+status+'</em></div>'
   }).join('');
   return '<section><strong>'+name+' · 剩余 '+R.left(room,side)+' 人</strong>'+rows+'</section>'
  }).join('')
 }
 badge.onclick=()=>{if(bench&&playing)showQueue(queue.hidden)};
 game.addEventListener('pointerdown',e=>{
  if(!queue.hidden&&!badge.contains(e.target)&&!queue.contains(e.target))showQueue(false)
 });
 function display(){
  if(stage!==room.map)changeMap(room.map);
  matchRules=Hoops.rules(room.rules);
  const u=me();
  if(!isHost()&&!announced){
   announced=true;clearTimeout(syncTimer);
   if(!room.deal&&mine!==u.pick)action({t:'pick',pick:mine});
   else mine=u.pick
  }else mine=u.pick;
  active=R.pair(room);
  if(room.phase==='playing'){
   const startNew=!playing||session!==room.game;
   const side=active.findIndex(v=>v.id===self);
   bench=side===-1;seat=bench?mineAt()&1:side;
   const [a,b]=remaining();
   badge.hidden=false;badge.disabled=!bench;
   if(!queue.hidden)showQueue(!startNew&&bench);
   badge.textContent='第 '+(room.history.length+1)+' 轮　赤 '+a+' ∶ '+b+' 紫　'+
    (bench?(u.out?'观战 · 已退场':nextUp(seat)===u?'观战 · 你是下一位':'观战 · 候场'):names[seat]+' · 出战');
   badge.setAttribute('aria-label',badge.textContent+(bench?'，查看出场顺序':''));
   game.classList.toggle('watching',bench);
   if(!startNew)return;
   root.hidden=true;choices=active.map(v=>v.pick);
   session=room.game;roundSeed=room.seed;start('duel');
   return
  }
  if(playing){
   showQueue(false);
   playing=paused=ended=false;
   clearTimeout(finishTimer);controls.reset();hide();previous=errors=link=null;
   Renderer.clearFX();game.hidden=true;badge.hidden=true;
   document.body.classList.remove('in-game');game.classList.remove('watching');
   bench=false
  }
  root.hidden=false;
  if(room.phase!=='lobby'&&modal.open)hide();
  paint();
  if(room.phase==='sync'&&!isHost()&&active.some(v=>v.id===self))
   conn.send({t:'synced',token:R.token(room)})
 }
 function receive(m,from){
  if(self<0)return;
  if(isHost()){
   if(!room||from<=0)return;
   if(m.t==='ping'&&Number.isFinite(m.probe)){conn.send({t:'pong',probe:m.probe},from);return}
   if(m.t==='synced'&&room.phase==='sync'&&acks.has(from)&&m.token===R.token(room)){
    acks.delete(from);commit();return
   }
   if(m.t==='input'&&playing&&!ended&&room.phase==='playing'){
    const side=active.findIndex(u=>u.id===from);
    if(side>=0)queues[side].receive(m,performance.now());
    return
   }
   if(R.command(room,from,m))publish();
   return
  }
  if(from!==0)return;
  if(m.t==='pong'){meterPing(m.probe);return}
  if(m.t==='line'){
   if(!Number.isSafeInteger(m.serial)||m.serial<=seen||!R.valid(m.room,count,self,stages.length))return;
   seen=m.serial;room=m.room;display();return
  }
  if(!playing||ended||!link||m.t!=='world'||m.session!==session||!rulesEqual(m.s,matchRules))return;
  const now=performance.now();
  if(bench){
   const result=link.receive(m,now);
   if(result)applyWorld({...result,cd:m.cd})
  }else applyWorld(link.enqueue(m,now))
 }
 function begin(now){
  if(!isHost())return bench?new RoomSync.Spectator(session,choices,now):new RoomSync.Guest(session,choices,now,seat);
  queues=[new RoomSync.Host(session,now),new RoomSync.Host(session,now)];
  return new RoomSync.Host(session,now)
 }
 function step(at,input){
  if(!playing||ended)return;
  const waiting=countdown>0;
  if(waiting&&(!bench||isHost())){
   countdown--;
   if(countdown===72||countdown===36)sound('timer');
   if(!countdown)controls.rebase?.(at)
  }
  if(!isHost()){
   if(bench)return;
   const packet=link.sample(waiting?{}:input,waiting);
   if(packet&&!conn.send(packet)||!link||waiting)return;
   if(at-link.at<380){
    previous=capture(state);link.advance(input);state=link.view()||state
   }
   return
  }
  const local=active.map((u,i)=>u.id===0?input:u.id<0?CPU.cpu(state,i,room.level):queues[i].next(at));
  link.at=Math.min(...active.map((u,i)=>u.id>0?queues[i].at:at));
  if(!waiting){
   previous=capture(state);Hoops.step(state,...local);
   for(const ev of state.events)gameEvent(ev)
  }
  const msg=link.frame(state,countdown,local[0]);
  if(msg){
   const players=R.people(room);
   if(players.length>1){
    const wire=RoomSync.compact(msg);
    const watching=[];
    for(const user of players){
     if(!user.id)continue;
     const i=active.findIndex(u=>u.id===user.id);
     if(i<0){watching.push(user.id);continue}
     conn.send({...wire,host:Controls.hold(local[1-i]),ack:queues[i].ack,age:queues[i].age},user.id);
     if(!playing||!conn||room?.phase!=='playing')return
    }
    // Prioritize both players. A LAN host sends the shared bench
    // snapshot once to the relay, never once per waiting guest.
    if(watching.length&&(!(msg.tick%6)||msg.s.winner!==null||msg.cd===1||msg.fx.length)){
     conn.send({...wire,host:{},ack:0,age:0},watching)
    }
   }
  }
  if(playing&&!ended&&state.winner!==null)finish()
 }
 function invite(){
  const url=invitation(),file=location.protocol==='file:';
  popup('邀请队友','<div id="waiting"><div class="column"><div id="roomCode" class="big">'+code+'</div>'+
   '<p id="linkStatus">'+format()+' 擂台 · '+ruleText(matchRules)+'</p>'+
   '<button id="copy" class="primary">'+icon('copy')+(file?'复制房间号':'复制邀请链接')+'</button></div>'+
   '<div id="inviteQR" hidden></div></div>');
  if(!file)drawCode($('#inviteQR'),url,'好友扫码加入');
  wire('#copy',async()=>{
   try{
    if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(url);
    else{
     const field=document.createElement('input');sheet.appendChild(field);field.value=url;field.select();
     const ok=document.execCommand('copy');field.remove();if(!ok)throw Error()
    }
    if($('#copy'))$('#copy').textContent='已复制'
   }catch{if($('#linkStatus'))$('#linkStatus').textContent='请直接分享房间号 '+code}
  })
 }
 const avatar=id=>'<img alt="" draggable="false" src="'+faceAt(id).getAttribute('src')+'">';
 const format=()=>room.limits.join(' 对 ');
 function pick(){
  if(room.deal)return toast('全员随机已开启，房主可在房间设置里重抽');
  findPlayer(mine,id=>{
   if(!room||room.phase!=='lobby'||room.deal)return;
   rememberPick(id);action({t:'pick',pick:id});sound('select')
  })
 }
 function settings(){
  const limits=room.limits.slice();
  let level=room.level;
  const line=(n,side)=>'<div class="capacity"><b>'+names[side]+'</b>'+
   [1,2,3,4,5].map(num=>'<button data-side="'+side+'" data-count="'+num+'" aria-pressed="'+(num===n)+'">'+num+'</button>').join('')+'</div>';
  popup('自定义房间','<section id="setupTeam">'+limits.map(line).join('')+
   '<div class="capacity cpuLevel"><b>电脑</b>'+modes.slice(0,3).map(([name,tip],i)=>
    '<button data-cpu="'+i+'" title="'+tip+'">'+name+'</button>').join('')+'</div>'+
   '<div class="policies"><label><input id="allowCPU" type="checkbox">空位电脑补齐</label>'+
   '<label><input id="shuffleAll" type="checkbox">全员随机</label></div>'+
   '<p id="teamHelp"></p><div class="buttons"><button id="rerollTeam" class="secondary">重新抽签</button>'+
   '<button id="applyTeam" class="primary">保存设置</button></div></section>');
  const shuffle=$('#shuffleAll'),fill=$('#allowCPU'),reroll=$('#rerollTeam'),apply=$('#applyTeam');
  shuffle.checked=!!room.deal;fill.checked=room.fill;
  function refreshOptions(){
   for(const el of sheet.querySelectorAll('[data-cpu]'))el.setAttribute('aria-pressed',+el.dataset.cpu===level);
   reroll.hidden=!shuffle.checked||!room.deal;
   $('#teamHelp').textContent=shuffle.checked?'真人和电脑统一抽签，球员不重复。重新组队时再抽。':
    '胜者留场，败者换人。回房间点空位旁的「选电脑」可指定球员。';
   for(const el of sheet.querySelectorAll('[data-count]')){
    const side=+el.dataset.side;
    el.setAttribute('aria-pressed',limits[side]===+el.dataset.count);
    el.disabled=+el.dataset.count<room.slots.filter((v,i)=>v&&(i&1)===side).length
   }
  }
  for(const el of sheet.querySelectorAll('[data-count]'))el.onclick=()=>{
   limits[+el.dataset.side]=+el.dataset.count;refreshOptions()
  };
  for(const el of sheet.querySelectorAll('[data-cpu]'))el.onclick=()=>{level=+el.dataset.cpu;refreshOptions()};
  const save=redraw=>{
   if(change({limits,level,fill:fill.checked,random:shuffle.checked,redraw})){hide();sound('select')}
   else{refreshOptions();toast('人数不能少于当前队员数')}
  };
  shuffle.onchange=refreshOptions;refreshOptions();
  apply.onclick=()=>save(false);reroll.onclick=()=>save(true)
 }
 function bot(i){
  if(!isHost()||room.deal||room.slots[i])return;
  const title=names[i&1]+' · 第 '+((i>>1)+1)+' 位';
  function assign(pick){
   if(!room||!change({bot:{i,pick}}))return toast('席位已变动，请重新选择');
   hide();sound('select')
  }
  popup(title,'<div id="chooseBot"><button class="primary" id="botPick">球星库选电脑</button>'+
   '<button class="secondary" id="botRandom">随机电脑球员</button>'+
   '<button class="secondary" id="botClear">'+(room.fill?'恢复自动补位':'留给真人')+'</button></div>');
  wire('#botPick',()=>findPlayer(room.bots[i]??0,assign,()=>bot(i)));
  wire('#botRandom',()=>assign(randomPick(room.bots[i])));
  wire('#botClear',()=>assign(null))
 }
 function randomPick(current){
  const used=new Set(room.slots.map((u,i)=>R.at(room,i)).filter(Number.isInteger).map(R.identity));
  if(Number.isInteger(current))used.add(R.identity(current));
  return R.draw(used)
 }
 function results(){
  popup('本场战报','<div class="results">'+room.history.map((h,i)=>'<div><span>第 '+(i+1)+' 轮</span><b class="'+(!h.win?'goldText':'')+'">'+
   roster[h.picks[0]].title+'</b><strong>'+h.score.join(' ∶ ')+'</strong><b class="'+(h.win?'goldText':'')+'">'+
   roster[h.picks[1]].title+'</b><span>'+(h.forfeit?'离场判负':names[h.win]+'胜')+'</span></div>').join('')+'</div>')
 }
 function paint(){
  const inLobby=room.phase==='lobby',done=room.phase==='done',u=me(),pos=mineAt(),host=isHost();
  const last=room.history.at(-1);
  const missing=room.slots.filter((v,i)=>R.enabled(room,i)&&!v&&room.bots[i]===null).length;
  const caption=inLobby?room.deal?'全员随机 · 胜者留场':host?'点空位入队 · 胜者留场':'点空位入队 · 互点席位换位':room.phase==='sync'?'正在同步双方球员与规则…':
   (last?(last.forfeit?'离场判负 · ':'')+last.score.join(' ∶ ')+'　'+names[last.win]+'赢下第 '+room.history.length+' 轮':'');
  const seated=side=>room.slots.reduce((n,v,i)=>n+((i&1)===side&&R.enabled(room,i)&&(v||room.fill||room.bots[i]!=null)?1:0),0);
  const rows=side=>Array.from({length:room.limits[side]},(_,n)=>{
   const i=n*2+side,v=room.slots[i],fixed=room.bots[i]!==null,ai=!v&&(room.fill||fixed);
   const card=R.at(room,i);
   const cls=i===pos?'self':v?.out?'out':v&&v===active[side]&&!inLobby?'up':'';
   const tag=!v?fixed?'已指定':ai?'可加入':'＋ 加入':v.away?'已离开':v.out?'已退场':!inLobby?(v===active[side]?'出战':'候场'):
    v.swap===pos?'点此互换':u.swap===i?'等待换位':v.swap>=0?'申请换位':v.ready?'已就绪':'选人中';
   const customize=inLobby&&host&&!v&&!room.deal;
   return '<div class="slot"><button class="lineup '+cls+'" data-seat="'+i+'" '+(!inLobby||fixed&&!v?'disabled':'')+'><i>'+String(n+1).padStart(2,'0')+'</i>'+
    (v||ai&&card!==null?avatar(card)+'<b>'+roster[card].title+'</b><span>'+(i===pos?'我 · ':'')+sideName(v?v.id:-1)+(room.limits[side]<=2?'<small class="moveLabel"> · '+roster[card].off.label+'</small>':'')+'</span>':
     '<b class="vacant">'+(ai?'电脑随机补位':'等待队友')+'</b>')+
    '<em class="'+(v?.ready&&!v.out?'ready':'')+'">'+tag+'</em></button>'+
    (customize?'<button class="botSlot" data-bot="'+i+'">'+(fixed?'换电脑':'选电脑')+'</button>':'')+'</div>'
  }).join('');
  const teams=names.map((name,i)=>'<div class="side side'+i+(room.limits[i]<=2?' shortSide':'')+'" style="--count:'+room.limits[i]+'"><div class="stripe"><strong>'+name+'</strong>'+
   '<span>'+(inLobby?seated(i)+' / '+room.limits[i]:'剩余 '+R.left(room,i)+' 人')+'</span>'+
   '<b>'+(done?(i===room.champ?'擂主':''):(pos&1)===i?'我的队伍':'')+'</b></div>'+rows(i)+'</div>').join('');
  const foot=inLobby?(room.deal?'<strong class="drawn">全员随机</strong>':
   '<button id="pickTeam">'+avatar(mine)+'<b>换球员</b></button><button id="teamRandom">'+icon('shuffle')+'随机</button>')+
   '<button id="relayMap" '+(!host?'disabled':'')+'>'+stages[room.map]+'</button>'+
   '<button id="relayRules" title="'+ruleText(room.rules)+'">'+room.rules.target+' 分 · '+(room.rules.timed?'90 秒':'不限时')+'</button>'+
   (host?'<button id="fill" aria-pressed="'+room.fill+'">电脑补位 '+(room.fill?'开':'关')+'</button>'+
   '<button id="teamStart" class="gold" '+(R.canStart(room)?'':'disabled')+'>'+(!room.fill&&missing?'还差 '+missing+' 人':R.canStart(room)?'开赛':'等待准备')+'</button>':
   '<button id="teamReady" class="gold">'+(u.ready?'取消准备':'准备开球')+'</button>'):
   done?'<strong>'+names[room.champ]+'守擂成功</strong><button id="results">战报</button>'+
    (host?'<button class="gold" id="another">重新组队</button>':'<span>等待房主重新组队</span>'):
    '<strong>下一轮</strong><span>'+active.map(v=>roster[v.pick].title).join('　VS　')+'</span><span>胜者留场 · 新人发球</span>';
  const label=host&&inLobby?'<button id="teamConfig">⚙ '+format()+' · 设置</button>':'<h2>'+format()+' 擂台</h2>';
  root.style.setProperty('--arena','url("'+mediaUrl('c'+room.map)+'")');
  root.innerHTML='<div class="teamBar"><button id="leaveTeam">‹ 退出</button>'+label+
   '<span>'+caption+(inLobby&&(room.fill||room.bots.some(n=>n!==null))?' · '+modes[room.level][0]+'电脑':'')+'</span><button id="inviteTeam">房间 '+code+(inLobby?'　邀请 ↗':'')+'</button></div>'+
   '<div class="teamField">'+teams+'</div><div class="teamFoot">'+foot+'</div>'
 }
 root.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(!b||!room||b.disabled)return;
  sound('tap');
  if(b.id==='leaveTeam'){
   if(!isHost()||R.people(room).length<2)return leaveRoom();
   popup('解散房间？','<p>房主退出后所有人都会离开擂台。</p><div class="buttons"><button class="primary" id="stay">留在房间</button><button class="secondary" id="disband">解散房间</button></div>');
   wire('#stay',hide);wire('#disband',()=>leaveRoom());return
  }
  if(b.id==='inviteTeam')return room.phase==='lobby'?invite():toast('本场已锁定席位');
  if(b.id==='results')return results();
  if(b.id==='another'&&isHost()&&R.rematch(room)){conn.lock(false);publish();return}
  if(room.phase!=='lobby')return;
  if(b.id==='teamConfig'&&isHost())return settings();
  if(b.dataset.bot!==undefined)return bot(+b.dataset.bot);
  if(b.id==='teamRandom'&&!room.deal){
   const id=randomPick(mine);
   rememberPick(id);action({t:'pick',pick:id});sound('select');return
  }
  if(b.dataset.seat!==undefined){
   const to=Number(b.dataset.seat);
   if(to===mineAt()&&me().swap<0)return pick();
   return action({t:'seat',to})
  }
  if(b.id==='pickTeam')return pick();
  if(b.id==='relayRules')return openRules();
  if(b.id==='relayMap')return maps();
  if(b.id==='fill')return change({fill:!room.fill});
  if(b.id==='teamReady'){
   landscape();action({t:'ready',epoch:room.epoch,pick:me().pick,slot:mineAt(),value:!me().ready})
  }
  if(b.id==='teamStart'&&isHost()&&R.open(room)){
   landscape();conn.lock(true);prepare()
  }
 });
 return {enter,exit,join,part,receive,begin,step,finishRound,change,
  get host(){return isHost()},get active(){return self>=0},get bench(){return bench},
  get board(){return room},get first(){return room.first},get id(){return self},
  caption:()=>badge.textContent}
})();
