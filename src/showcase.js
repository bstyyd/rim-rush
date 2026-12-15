// Replays use a separate court. Viewing a move can never advance a live game.
'use strict';
globalThis.Showcase=(()=>{
 const {defense,slams}=Signatures;
 function spot(id){
  id=Cards[id].profile?.id??id;
  if(id===7)return 4;
  if(id===13)return 5;
  if(slams[Cards[id].off.style])return 1;
  if([2,17,21].includes(id))return 0;
  if([14,20,24,31,33,34].includes(id))return 2;
  return 1
 }
 function sequence(id,def=false,chain=false){
  const user=Cards[id],style=user.def.style;
  const cut=!!defense.cut[style],block=!!defense.block[style],box=!!defense.box[style];
  const chase=['chase','shadow','flashblock','erasure'].includes(style);
  const jump=['close','stretch','screen','lift'].includes(style);
  const other=id===0?1:0;
  const position=chain?user.chain.spot:def?(block?(jump?0:2):1):spot(id);
  const gym={spot:position,partner:def?2:0,free:def,lesson:def&&chase?3:0};
  // A fixed practice seed makes one successful read reproducible. The
  // sequence only sends inputs and never sets a score or overrides a hit.
  const game=Hoops.create(id,other,{mode:'gym',gym,seed:366});
  const [p,q]=game.p;
  const hold=!def&&!slams[(chain?user.chain:user.off).style];
  const hint=chase?'向左冲刺追防':cut?'按住盯防，等球落低':box?'先站住篮下位置':jump?'看准对手抬手':'等对方起跳';
  let skill=-1,release=-1,impact=-1,outcome='',snag=false;
  function tick(){
   const t=game.frame,b=game.ball,me={},ai={};
   if(!def){
    if(chain&&t===11){me.burst=true;if(position===0)me.y=.84}
    me.skill=t===32||p.act?.kind==='shot'&&!p.act.released&&p.act.t<p.act.center-1;
   }else if(cut){
    me.burst=t<32;me.skill=t===32
   }else if(chase){
    Object.assign(ai,CPU.cpu(game,1));
    me.x=t>=44&&t<103?-1:0;me.sprint=t>=44&&t<105;
    me.skill=q.act?.kind==='dunk'&&q.act.t===14
   }else if(block){
    if(jump){
     ai.shoot=t===31||q.act?.kind==='shot'&&!q.act.released&&q.act.t<q.act.center-1;
     me.skill=q.act?.kind==='shot'&&q.act.t===q.act.center-12;
    }else{
     ai.rush=t===31;
     me.skill=q.act?.kind==='dunk'&&q.act.t===14
    }
   }else if(box){
    ai.shoot=t===55||q.act?.kind==='shot'&&q.act.t<q.act.center-12;
    me.skill=t===37;me.burst=t>22;
    if(game.owner<0){
     me.x=p.x>242?-1:0;me.y=p.y>12?-.3:0;
     me.shoot=b.mode==='free'&&!snag;if(me.shoot)snag=true
    }
   }
   Hoops.step(game,me,ai);
   for(const e of game.events){
    if(e.type==='special')skill=t;
    if(e.type==='release')release=t;
    if(e.side===0&&['steal','block','basket','board'].includes(e.type)){impact=t;outcome=e.type}
   }
   return {outcome,impact,skill,release}
  }
  return {game,tick,position,hold,hint,chase,box}
 }
 function trainWith(id,def=false,chain=false){
  if(linked)return;
  if(choices[0]!==id)choices=[id,choices[0]];
  editSide=0;difficulty=3;
  const demo=def?sequence(id,true):null;
  gymOptions.spot=chain?Cards[id].chain.spot:demo?demo.position:spot(id);
  gymOptions.partner=def?2:0;
  gymOptions.lesson=demo?.chase?3:0;
  gymOptions.free=!!demo?.box;
  hide();landscape();start()
 }
 function watch(id,side,def=false,half=false,chain=false){
  const user=Cards[id],label=(chain?user.chain:def?user.def:user.off).label;
  const title=user.title+' · '+label;
  const back=()=>moves(id,side);
  const practice=linked?'':'<button class="primary" id="myTurn">我来试试</button>';
  popup(title,
   '<button id="cinema" aria-label="暂停演示"><canvas id="demoCourt"></canvas>'+
   '<span class="demoTag">'+(def?'防守':'进攻')+'演示</span><i></i><b></b><em></em></button>'+
   '<div class="buttons"><button class="secondary" id="backPlay">返回资料</button>'+
   '<button class="secondary" id="slowPlay">半速</button>'+
   '<button class="secondary" id="nextPlay">'+(def?'看进攻':'看防守')+'</button>'+
   (user.chain?'<button class="secondary" id="peakPlay">'+(chain?'看招牌':'看觉醒')+'</button>':'')+practice+'</div>',back);
  const surface=$('#cinema'),canvas=$('#demoCourt'),prompt=surface.querySelector('b'),action=surface.querySelector('i');
  const bar=surface.querySelector('em');
  const screen=createRenderer(canvas,true);
  screen.tune(prefs.detail);
  const take=sequence(id,def,chain),s=take.game;
  if(def)faceAt(s.p[1].pick);
  // Use the engine's own timing for the scrub bar, even for a long jump shot.
  const rehearsal=sequence(id,def,chain);
  let schedule;
  do{schedule=rehearsal.tick()}while(!schedule.outcome&&rehearsal.game.frame<190);
  const duration=schedule.outcome?schedule.impact+(def?24:40):190;
  let paused=false,done=false,slow=half,last=0,carry=0,result={};
  function showRate(){
   $('#slowPlay').textContent=slow?'原速':'半速';
   surface.querySelector('.demoTag').textContent=(chain?'觉醒连招':def?'防守':'进攻')+'演示'+(slow?' · 0.5×':'')
  }
  function badge(){
   action.innerHTML=done?'重播':icon(paused?'play':'pause');
   action.classList.toggle('replay',done);
   surface.setAttribute('aria-label',done?'重播演示':paused?'继续演示':'暂停演示')
  }
  function caption(){
   const {skill,release,outcome}=result;
   if(outcome)return {steal:'抢断成功',block:'封盖成功',basket:'命中 +'+s.score[0],board:'卡位拿板'}[outcome];
   if(skill==null||skill<0){
    if(chain)return s.frame<13?'变向 K':take.hold?'接招牌 I · 等绿区':'接招牌 I';
    if(def)return take.hint+' · 招牌 I';
    return ['弧顶','侧翼','篮下','近筐','底角','超远'][take.position]+' · '+(take.hold?'按住':'点按')+'招牌 I'
   }
   if(take.box&&s.frame>skill+44)return '保持卡位，点篮板 J 起跳';
   if(take.hold)return release<0?'按住招牌 I，绿区松手':'松开招牌 I';
   return take.box?'招牌 I 卡位':'点按招牌 I'
  }
  function frame(now){
   if(!modal.open||!canvas.isConnected)return;
   const delta=last?Math.min(85,now-last)*(slow?.5:1):0;
   last=now;
   if(!paused&&!done){
    carry+=delta;
    while(carry>=1000/60){
     carry-=1000/60;
     result=take.tick();
     for(const e of s.events){
      screen.event(e,s);
      if(e.type==='special')sound('cast');
      if(e.type==='release'&&e.perfect)sound('green');
      if(e.type==='slam')sound('land');
      if(e.type==='basket')sound(e.swish?'swish':'basket',e.three);
      if(e.type==='steal'||e.type==='block')sound('block');
      if(e.type==='board')sound('catch')
     }
     if(s.frame>=duration){done=true;badge();break}
    }
    const line=caption();if(line!==prompt.textContent)prompt.textContent=line;
    bar.style.transform='scaleX('+Math.min(1,s.frame/duration)+')';
    screen.paint(s,delta)
   }
   if(!done&&!paused)drawing=requestAnimationFrame(frame)
  }
  const observer=new ResizeObserver(()=>{if(done||paused)screen.paint(s,0)});
  observer.observe(canvas);
  previewCleanup=()=>{observer.disconnect();screen.dispose()};
  surface.onclick=()=>{
   if(done)return watch(id,side,def,slow,chain);
   paused=!paused;last=0;badge();cancelAnimationFrame(drawing);
   if(!paused)drawing=requestAnimationFrame(frame)
  };
  wire('#backPlay',back);
  wire('#nextPlay',()=>watch(id,side,!def,slow));
  wire('#slowPlay',()=>{
   slow=!slow;showRate();
   if(done)watch(id,side,def,slow,chain)
  });
  if(user.chain)wire('#peakPlay',()=>watch(id,side,false,slow,!chain));
  if(!linked)wire('#myTurn',()=>trainWith(id,def,chain));
  showRate();badge();screen.reset();frame(performance.now())
 }
 return Object.freeze({spot,sequence,watch,trainWith})
})();
