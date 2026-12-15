// One host simulates every round, even from the bench. A guest can control
// either side. Spectators only receive confirmed snapshots and never send inputs.
globalThis.Teams=(()=>{
 'use strict';
 const revision = '3.2.0-32d2e9257a2e';
 // An older open tab may have acquired a new service worker between
 // first paint and its first team invitation. Never mix the two builds.
 if(revision!==Rooms.revision)return {active:false,bench:false,stale:true};
 const root=$('#relay'),badge=$('#teamLive'),R=Relay;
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
   room=R.create(size,mine,stage,matchRules);publish()
  }else{
   root.textContent='正在同步房间…';
   syncTimer=setTimeout(()=>{if(!room)leaveRoom('房间同步超时，请重新加入')},15000)
  }
  clearInterval(netTimer);
  if(!isHost()){netTimer=setInterval(ping,2400);ping()}
 }
 function exit(){
  clearTimeout(syncTimer);clearTimeout(nextTimer);
  root.hidden=true;root.textContent='';badge.hidden=true;
  game.classList.remove('watching');
  room=queues=acks=null;bench=false;active=[];self=-1;count=0;
  return mine
 }
 function change(opts){
  if(isHost()&&room&&R.change(room,{map:room.map,rules:room.rules,fill:room.fill,...opts}))publish()
 }
 function join(id){
  if(!isHost()||!room)return;
  if(!R.join(room,id)){conn.drop(id);return}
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
 function display(){
  if(stage!==room.map)changeMap(room.map);
  matchRules=Hoops.rules(room.rules);
  const u=me();
  if(!isHost()&&!announced){
   announced=true;clearTimeout(syncTimer);
   if(mine!==u.pick)action({t:'pick',pick:mine})
  }else mine=u.pick;
  active=R.pair(room);
  if(room.phase==='playing'){
   const startNew=!playing||session!==room.game;
   const side=active.findIndex(v=>v.id===self);
   bench=side===-1;seat=bench?mineAt()&1:side;
   const [a,b]=remaining();
   badge.hidden=false;
   badge.textContent='第 '+(room.history.length+1)+' 轮　赤 '+a+' ∶ '+b+' 紫　'+
    (bench?(u.out?'观战 · 已退场':'观战 · 候场'):names[seat]+' · 出战');
   game.classList.toggle('watching',bench);
   if(!startNew)return;
   root.hidden=true;choices=active.map(v=>v.pick);
   session=room.game;roundSeed=room.seed;start('duel');
   return
  }
  if(playing){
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
  const data=link.receive(m,performance.now());
  if(!data)return;
  const before=state;
  state=data.s;countdown=Math.min(countdown,m.cd);
  errors=correct(before,state);previous=null;
  for(const ev of data.fx)gameEvent(ev);
  if(state.winner!==null)finish()
 }
 function begin(now){
  if(!isHost())return new RoomSync.Guest(session,choices,now,seat);
  queues=[new RoomSync.Host(session,now),new RoomSync.Host(session,now)];
  return new RoomSync.Host(session,now)
 }
 function step(at,input){
  if(!playing||ended)return;
  const waiting=countdown>0;
  if(waiting){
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
  const local=active.map((u,i)=>u.id===0?input:u.id<0?CPU.cpu(state,i,1):queues[i].next(at));
  link.at=Math.min(...active.map((u,i)=>u.id>0?queues[i].at:at));
  if(!waiting){
   previous=capture(state);Hoops.step(state,...local);
   for(const ev of state.events)gameEvent(ev)
  }
  const msg=link.frame(state,countdown,local[0]);
  if(msg){
   const players=R.people(room);
   for(const user of players){
    if(!user.id)continue;
    const i=active.findIndex(u=>u.id===user.id);
    if(i<0&&msg.tick%6&&msg.s.winner===null&&msg.cd!==1&&!msg.fx.length)continue;
    const ack=i<0?0:queues[i].ack,age=i<0?0:queues[i].age;
    const host=i<0?{}:Controls.hold(local[1-i]);
    conn.send({...msg,host,ack,age},user.id)
   }
  }
  if(playing&&!ended&&state.winner!==null)finish()
 }
 function invite(){
  const url=invitation(),file=location.protocol==='file:';
  popup('邀请队友','<div id="waiting"><div class="column"><div id="roomCode" class="big">'+code+'</div>'+
   '<p id="linkStatus">'+count+'v'+count+' 擂台 · '+ruleText(matchRules)+'</p>'+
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
 function pick(page=Math.floor(mine/10)){
  const list=roster.slice(page*10,page*10+10),count=Math.ceil(roster.length/10);
  popup('选择我的球员','<div id="teamPicks">'+list.map(p=>
   '<button data-hero="'+p.id+'" aria-pressed="'+(p.id===mine)+'">'+avatar(p.id)+'<b>'+p.title+'</b>'+
   '<span>外防 '+p.perimeter+' · 内防 '+p.interior+'</span></button>').join('')+
   '</div><div class="teamPages"><button data-page="'+(page+count-1)%count+'">‹ 上一页</button>'+
   '<button id="teamFind">球星库　'+(page+1)+' / '+count+'</button>'+
   '<button data-page="'+(page+1)%count+'">下一页 ›</button></div>');
  wire('#teamFind',()=>findPlayer(mine,id=>{rememberPick(id);action({t:'pick',pick:id});sound('select')},()=>pick(page)));
  for(const b of sheet.querySelectorAll('[data-hero]'))b.onclick=()=>{
   rememberPick(+b.dataset.hero);action({t:'pick',pick:+b.dataset.hero});sound('select');hide()
  };
  for(const b of sheet.querySelectorAll('[data-page]'))b.onclick=()=>pick(+b.dataset.page)
 }
 function results(){
  popup('本场战报','<div class="results">'+room.history.map((h,i)=>'<div><span>第 '+(i+1)+' 轮</span><b class="'+(!h.win?'goldText':'')+'">'+
   roster[h.picks[0]].title+'</b><strong>'+h.score.join(' ∶ ')+'</strong><b class="'+(h.win?'goldText':'')+'">'+
   roster[h.picks[1]].title+'</b><span>'+(h.forfeit?'离场判负':names[h.win]+'胜')+'</span></div>').join('')+'</div>')
 }
 function paint(){
  const inLobby=room.phase==='lobby',done=room.phase==='done',u=me(),pos=mineAt(),host=isHost();
  const last=room.history.at(-1),total=R.people(room).length;
  const caption=inLobby?'点空位入队 · 互点席位可换位':room.phase==='sync'?'正在同步双方球员与规则…':
   (last?(last.forfeit?'离场判负 · ':'')+last.score.join(' ∶ ')+'　'+names[last.win]+'赢下第 '+room.history.length+' 轮':'');
  const rows=side=>Array.from({length:count},(_,n)=>{
   const i=n*2+side,v=room.slots[i],ai=!v&&room.fill;
   const cls=i===pos?'self':v?.out?'out':v&&v===active[side]&&!inLobby?'up':'';
   const tag=!v?ai?'可加入':'＋ 加入':v.away?'已离开':v.out?'已退场':!inLobby?(v===active[side]?'出战':'候场'):
    v.swap===pos?'点此互换':u.swap===i?'等待换位':v.swap>=0?'申请换位':v.ready?'已就绪':'选人中';
   return '<button class="lineup '+cls+'" data-seat="'+i+'" '+(!inLobby?'disabled':'')+'><i>'+String(n+1).padStart(2,'0')+'</i>'+
    (v?avatar(v.pick)+'<b>'+roster[v.pick].title+'</b><span>'+(i===pos?'我 · ':'')+sideName(v.id)+'</span>':
     '<b class="vacant">'+(ai?'电脑补位':'等待队友')+'</b>')+
    '<em class="'+(v?.ready&&!v.out?'ready':'')+'">'+tag+'</em></button>'
  }).join('');
  const teams=names.map((name,i)=>'<div class="side side'+i+'"><div class="stripe"><strong>'+name+'</strong>'+
   '<span>'+(inLobby?R.left(room,i)+' / '+count:'剩余 '+R.left(room,i)+' 人')+'</span>'+
   '<b>'+(done?(i===room.champ?'擂主':''):(pos&1)===i?'我的队伍':'')+'</b></div>'+rows(i)+'</div>').join('');
  const foot=inLobby?'<button id="pickTeam">'+avatar(mine)+'<b>换球员</b></button>'+
   '<button id="relayMap" '+(!host?'disabled':'')+'>'+stages[room.map]+'</button>'+
   '<button id="relayRules" title="'+ruleText(room.rules)+'">'+room.rules.target+' 分 · '+(room.rules.timed?'90 秒':'不限时')+'</button>'+
   (host?'<button id="fill" aria-pressed="'+room.fill+'">电脑补位 '+(room.fill?'开':'关')+'</button>'+
   '<button id="teamStart" class="gold" '+(R.canStart(room)?'':'disabled')+'>'+(!room.fill&&total<count*2?'还差 '+(count*2-total)+' 人':R.canStart(room)?'开赛':'等待准备')+'</button>':
   '<button id="teamReady" class="gold">'+(u.ready?'取消准备':'准备开球')+'</button>'):
   done?'<strong>'+names[room.champ]+'守擂成功</strong><button id="results">战报</button>'+
    (host?'<button class="gold" id="another">重新组队</button>':'<span>等待房主重新组队</span>'):
    '<strong>下一轮</strong><span>'+active.map(v=>roster[v.pick].title).join('　VS　')+'</span><span>胜者留场 · 新人发球</span>';
  root.style.setProperty('--count',count);
  root.style.setProperty('--arena','url("'+mediaUrl('c'+room.map)+'")');
  root.innerHTML='<div class="teamBar"><button id="leaveTeam">‹ 退出</button><h2>'+count+'v'+count+' 组队擂台</h2>'+
   '<span>'+caption+'</span><button id="inviteTeam">房间 '+code+(inLobby?'　邀请 ↗':'')+'</button></div>'+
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
