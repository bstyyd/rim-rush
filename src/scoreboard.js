// The HUD owns its text and cooldown arcs. Never replace a button under a finger.
'use strict';
const HUD=(()=>{
 const pad=$('#pad'),hud=$('#hud'),hint=$('#tip'),practice=$('#training'),signal=$('#signal'),pause=$('#pause');
 const {ceil,floor,round,min,max}=Math;
 const H=Hoops;
 const roles=['投篮','变向','冲筐','招牌','热手','背打'];
 const perk=$('#talent');
 const text=(el,t)=>{t=String(t);if(el.textContent!==t)el.textContent=t};
 const prop=(el,k,v)=>{if(el.style.getPropertyValue(k)!==v)el.style.setProperty(k,v)};
 const flag=(el,cls,on)=>{if(el.classList.contains(cls)!==!!on)el.classList.toggle(cls,!!on)};
 const show=(el,visible)=>{if(el.hidden===!!visible)el.hidden=!visible};
 pad.innerHTML=H.buttons.map((id,i)=>{
  const key=Controls.keyLabels[id],shortcuts=key+(id==='shoot'?' Space':'');
  return '<button id="'+id+'" data-key="'+key+'" aria-keyshortcuts="'+shortcuts+'" aria-label="'+roles[i]+'">'+
   '<i></i><span></span><b></b><kbd aria-hidden="true">'+key+'</kbd></button>'
 }).join('');
 const actions=H.buttons.map(id=>{
  const el=$('#'+id);
  return {el,pic:el.querySelector('i'),label:el.querySelector('span'),number:el.querySelector('b'),graphic:null}
 });
 function button(i,name,t,limit,graphic,ready=false){
  const {el,pic,label,number}=actions[i];
  if(name!==label.textContent){
   text(label,name);el.setAttribute('aria-label',name);
   el.title=el.dataset.key+(i===0?' / 空格':'')+' · '+(i===5&&name==='背打'?'持球时背打，再按退出':name)
  }
  if(graphic!==actions[i].graphic){
   const cols=i===4?4:3;
   actions[i].graphic=graphic;
   const svg=typeof graphic==='string';
   flag(pic,'iconOnly',svg);
   // Keep a legible vector icon until the corresponding art really decodes.
   pic.innerHTML=icon(svg?graphic:['shoot','evade','drive','dunk','bolt'][i]);
   if(!svg){
    const fallback=pic.firstChild;
    controlPicture(i===4?graphic>=12?'heat':'ultimate':'skills').then(ok=>{
     if(ok&&fallback.parentNode===pic)fallback.remove()
    })
   }
   if(i===4)flag(pic,'extra',graphic>=12);
   if(!svg)prop(pic,'--pos',i===4?heatPosition(graphic):100*(graphic%cols)/(cols-1)+'% '+floor(graphic/cols)*50+'%')
  }
  flag(el,'locked',t>0);flag(el,'charged',ready);
  if(t>0){
   prop(el,'--cd',min(100,round(t/limit*100))+'%');
   text(number,i===4?floor(100-t)+'%':t>60?ceil(t/60):(ceil(t/6)*.1).toFixed(1))
  }else text(number,'')
 }
 let teams,left,right,clock,shot,slot,balls,rackInfo,shownFrame;
 function init(s){
  shownFrame=-1;
  game.dataset.mode=s.mode;flag(game,'lesson',false);
  const team=(p,i)=>'<div class="team '+(i?'right':'')+'"><img alt="" src="'+mediaUrl('h'+(roster[p.pick].source??p.pick))+'"><div>'+
   '<div class="who"><i>'+(Teams.active&&(Teams.bench||i!==seat)?i?'紫':'赤':i===seat?'我':linked?'好友':s.mode==='gym'?'陪练':'CPU')+'</i><b>'+roster[p.pick].title+'</b></div>'+
   '<div class="energy"><i></i></div><div class="fuel"><em>'+icon('bolt')+'<span>冲刺</span></em>'+
   '<div><i></i></div><b>100</b></div><small></small></div></div>';
  const rightSide=s.mode==='rack'?'<div class="soloPanel"><b></b><div class="rackline">'+
   '<i></i>'.repeat(5)+'</div></div>':team(s.p[1],1);
  hud.innerHTML=team(s.p[0],0)+'<div id="score"><strong></strong><div><b id="time"></b><span id="shotclock"></span></div><strong></strong></div>'+rightSide;
  teams=Array.from(hud.querySelectorAll('.team'),el=>({el,info:el.querySelector('small'),energy:el.querySelector('.energy i'),
   bar:el.querySelector('.fuel'),fuel:el.querySelector('.fuel i'),fuelText:el.querySelector('.fuel span'),count:el.querySelector('.fuel b')}));
  [left,right]=hud.querySelectorAll('#score strong');
  clock=$('#time');shot=$('#shotclock');slot=$('#score');slot.appendChild(pause);
  balls=hud.querySelectorAll('.rackline i');rackInfo=hud.querySelector('.soloPanel b');
  show(practice,s.mode==='gym');
  show($('#delay'),linked);
  show(signal,false);show(perk,false);
  text(hint,'');
  if(s.mode==='gym'){
   slot.insertAdjacentHTML('beforeend','<button id="lab" title="专项训练" aria-label="专项训练">专项</button>');
   wire('#lab',lessonMenu);
   practice.innerHTML='<button id="nextSpot"></button><button id="partner"></button><button id="repeat">重来</button>';
   wire('#nextSpot',()=>gymOptions.lesson?lessonMenu():train({spot:(gymOptions.spot+1)%spots.length}));
   wire('#partner',()=>train(gymOptions.lesson?{lesson:0}:{partner:(gymOptions.partner+1)%3}));
   wire('#repeat',()=>train({}));
   practiceLabel()
  }
 }
 function practiceLabel(){
  const n=gymOptions.lesson;
  text($('#nextSpot'),(n?lessons[n][0]:spots[gymOptions.spot])+' ›');
  text($('#partner'),n?'自由练习':['无陪练','练进攻','练防守'][gymOptions.partner]+' ›');
  flag(practice,'spar',gymOptions.partner||n);
  flag(game,'lesson',n)
 }
 function updateTeams(s){
  const rack=s.mode==='rack',gym=s.mode==='gym',duel=s.mode==='duel';
  for(let i=0;i<teams.length;i++){
   const {el,info,energy}=teams[i],p=s.p[i],on=s.owner===i;
   show(el,H.active(s,i));
   const value=rack?s.rack.index/25:p.hot?min(1,p.hot/540):p.energy/100;
   const w='scaleX('+value.toFixed(3)+')';
   if(teams[i].last!==w){energy.style.transform=w;teams[i].last=w}
   flag(el,'hot',p.hot);flag(el,'ready',p.energy>=100);flag(el,'possession',on&&!rack);
   if(!rack){
    const {bar,fuel,fuelText,count}=teams[i],n=min(100,ceil(p.stamina));
    const cap=ceil(p.limit);
    if(teams[i].gauge!==n||teams[i].cap!==cap){
     bar.style.setProperty('--lost',(100-cap)+'%');teams[i].cap=cap;
     fuel.style.transform='scaleX('+(n*.01).toFixed(2)+')';
     text(count,cap<100?n+'/'+cap:n);teams[i].gauge=n
    }
    const running=p.sprinting;
    text(fuelText,p.tired?'回气':p.post?'背身'+(i===seat?' '+ceil(p.post/60)+'s':''):p.chase&&running?'追防':'冲刺');
    flag(bar,'spent',p.tired);flag(bar,'low',!p.tired&&n<25);flag(bar,'running',running&&!p.tired);flag(bar,'back',p.post)
   }
   const label=p.hot?'热手 '+ceil(p.hot/60)+'s':p.energy>=100?'热手就绪':'能量 '+floor(p.energy)+'%';
   const who=on?(i?'攻左筐':'攻右筐'):s.owner<0?'':'防守';
   text(info,p.exposed>0?'失衡 · 小心丢球':p.post&&p.pressure>5?'背打压力 '+ceil(p.pressure)+'%':rack?'命中 '+s.stats[0].made+' / '+s.stats[0].shots:(who?who+' · ':'')+label)
  }
  const sec=ceil(s.time/60);
  text(left,s.score[0]);text(right,rack?30:s.score[1]);
  text(clock,gym?'练习':s.extra?'加时':duel&&!s.timed?s.target+'分':floor(sec/60)+':'+String(sec%60).padStart(2,'0'));
  flag(clock,'urgent',!gym&&(!duel||s.timed)&&!s.extra&&sec<=10);
  const endClock=!s.extra&&s.timed&&s.time<=s.shotClock;
  flag(shot,'urgent',duel&&!endClock&&s.owner>=0&&s.shotClock<=240);
  if(duel){
   const winBy=s.extra||Math.max(...s.score)>=s.target&&Math.abs(s.score[0]-s.score[1])<2;
   text(shot,winBy&&s.shotClock>240?'需领先 2 分':endClock?'最后一攻':s.owner<0?'目标 '+s.target+' 分':(s.shotClock<=240?(ceil(s.shotClock/6)/10).toFixed(1):ceil(s.shotClock/60))+'s 进攻')
  }else if(gym){
   text(shot,s.gym.lesson?s.gym.passes+' / '+s.gym.tries+' 达成':s.stats[0].made+' / '+s.stats[0].shots+' 命中')
  }else{
   const n=min(24,max(0,s.rack.index-(s.phase==='next'||s.phase==='over'?1:0)));
   text(shot,'第 '+(n+1)+' / 25 球');
   const spot=floor(n/5);
   text(rackInfo,['左底角','左侧翼','弧顶','右侧翼','右底角'][spot]+' · '+(spot+1)+' / 5');
   balls.forEach((el,i)=>{
    const j=spot*5+i,hit=s.rack.marks[j];
    flag(el,'made',hit>0);flag(el,'miss',hit===0);flag(el,'live',j===n&&hit==null)
   })
  }
 }
 function updateActions(s,meter,age){
  const p=s.p[seat],player=starOf(p),b=s.ball;
  const own=s.owner===seat,rack=s.mode==='rack',loose=s.owner<0;
  const rebound=loose&&(b.mode==='free'||b.mode==='roll'||b.last===seat||b.vz<=0||b.age>15);
  const fence=own&&H.wall(s,p);
  const ready=H.canDunk(p)&&!fence,close=H.rimDistance(p)<186;
  const q=s.p[1-seat],jam=!own&&!loose&&q.act?.kind==='dunk'&&q.act.t<q.act.contact-3;
  const pursuit=jam&&(p.chase>0||(q.x-p.x)*Motion.direction(q.side)>7);
  const post=own&&p.post>0,hook=post&&close&&(player.kg>=103||player.footwork==='post');
  const tired=p.tired||p.stamina<H.FUEL.drive;
  const contact=own&&H.active(s,1-seat)&&Motion.distance(p,q.x,q.y,1.66)<139;
  const move=own?H.attackMove(p):player.def;
  const cool=own?p.cd[3]:p.cd[4];
  const fake=own&&p.act?.kind==='shot'&&!p.act.released&&p.z<=0;
  const slam=own&&(ready||close&&(player.dunk<65||!H.fit(p,H.FUEL.dunk)||fence));
  const power=own&&H.standingDunk(s,p);
  const name=own?(power?'强扣':post?hook?'勾手':'翻身':close&&!rack?'上篮':'投篮'):rebound?'篮板':pursuit?'追帽':'盖帽';
  button(0,own&&p.secure?'收球':rack?'投篮':name,own||rack?0:p.jumpCd,48,power?2:rack||own?3:rebound?'atk':4);
  if(!rack){
   button(1,own?(fake?'虚晃':post?'转身':contact?'摆脱':'变向'):loose?'卡板':'盯防',own?p.cd[0]:0,67,own?1:'block');
   button(2,own?(ready?'扣篮':slam?'上篮':'冲筐'):loose?(H.putbackAvailable(p,b)?'补扣':'抢板'):'抢断',
    own?(slam?0:p.cd[1]):loose?p.jumpCd:p.cd[2],70,own||loose?2:5,own&&ready&&s.phase==='play');
   flag(actions[3].el,'chain',own&&p.chain>0);
   button(3,own&&p.chain?'觉醒':'招牌',cool,(own?player.off:player.def).cd*60,own?(player.id===0||player.id===10?6:Signatures.slams[move.style]?8:player.id===1||player.id===11?7:0):Signatures.defense.cut[move.style]?5:4);
   button(4,p.hot?ceil(p.hot/60)+' 秒':'热手',p.hot?0:100-p.energy,100,player.id,p.hot||p.energy>=100);
   button(5,post?'面筐':'背打',own?p.postCd:0,42,'post',post);
   const pivot=actions[5].el;
   flag(pivot,'inactive',!own);flag(pivot,'active',post);
   if(pivot.disabled===own)pivot.disabled=!own;
   if(pivot.getAttribute('aria-pressed')!==String(post))pivot.setAttribute('aria-pressed',String(post));
   flag(actions[0].el,'pursuit',jam&&!p.jumpCd);
   flag(actions[1].el,'dry',own&&!fake&&!H.fit(p,post?H.FUEL.spin:H.FUEL.cross));
   flag(actions[2].el,'dry',own&&!slam&&tired);
   flag(pivot,'dry',!post&&!H.fit(p,H.FUEL.post));
   const cost=own?H.skillCost(p):0;
   flag(actions[3].el,'dry',cost>0&&!H.fit(p,cost)&&!close);
   flag(game,'empty',p.tired);
   flag(game,'posting',post);
  }
  for(const i of [0,3]){
   const a=actions[i].el,charging=meter&&meter.key===a.id;
   const fill=charging?Motion.clamp(age==null||meter.auto?meter.progress:age/meter.limit):0;
   const ideal=charging&&!meter.auto&&fill>=meter.lo&&fill<=meter.hi;
   if(ideal&&!a.classList.contains('ideal'))pulse(10);
   flag(a,'charging',charging);flag(a,'ideal',ideal);
   if(charging){
    prop(a,'--fill',round(fill*100)+'%');
    prop(a,'--lo',round(meter.lo*100)+'%');prop(a,'--hi',round(meter.hi*100)+'%')
   }
  }
 }
 function coaching(s){
  const g=s.gym,n=s.frame-g.begin,[p,q]=s.p;
  const keys=game.classList.contains('keyboard');
  const cue=(pc,touch)=>keys?pc:touch;
  if(g.result)return g.result;
  if(g.lesson===1){
   if(n<45)return '等陪练伸手抢断';
   if(p.post)return cue('护住了 · K 转身','护住了 · 点转身');
   if(g.escape)return '拉开距离，保持控球';
   return cue('现在按 L 护球或 K 摆脱','点背打护球或变向摆脱')
  }
  if(g.lesson===2){
   if(p.act?.kind==='shot'||s.owner<0)return '';
   if(g.spin)return cue('按 J 投篮或 U 冲筐','投篮或冲筐得分');
   if(p.post)return cue('按 D 推进 · J 出手 / K 转身','向右背打，翻身或转身');
   return cue('按 L 背打护球','点背打护球')
  }
  if(p.act?.kind==='block'||s.owner<0)return '';
  if(g.lesson===3){
   if(q.act)return cue('按 J 追帽！','现在点盖帽！');
   if(roster[q.pick].cm-roster[p.pick].cm>22&&n<=52)return '对方更高 · 看收球提前跳';
   if(n<=42)return '准备追防左筐 ←';
   return cue('按住 Shift + A 追防','向左推到底追防')
  }
  if(q.act)return cue('按住 K 或按 J 盖帽','继续盯防或点盖帽');
  return cue('按住 K 贴近射手','按住盯防，贴近射手')
 }
 function assist(s,meter){
  if(s.mode==='gym'&&s.gym.lesson&&prefs.assist)return coaching(s);
  if(!prefs.assist||s.phase!=='play'||meter)return '';
  const p=s.p[seat],u=roster[p.pick],own=s.owner===seat;
  const keys=game.classList.contains('keyboard'),q=s.p[1-seat];
  const cue=(pc,touch)=>keys?pc:touch;
  if(s.mode==='rack')return s.owner<0?'':s.rack.index%5===4?'花球 · 命中得 2 分':cue('按住 J 或空格，绿区松开','按住投篮，绿区松开');
  if(s.owner<0){
   if(H.protection(s.ball))return '受保护球 · 等弹筐再抢';
   if(s.mode==='gym'&&!s.gym.free||s.ball.mode!=='free')return '';
   if(s.ball.loose||s.ball.blocked)return cue('靠近捡球 · 收稳再按 J','靠近捡球 · 收稳再投');
   return H.putbackAvailable(p,s.ball)?cue('按住 K 卡位，篮下 U 补扣','按住卡板，篮下点补扣'):cue('K 卡位，J 摘板','按住卡板，点篮板起跳')
  }
  if(p.act)return '';
  if(!own&&q.act?.kind==='dunk'&&q.act.t<q.act.contact-3&&!p.jumpCd)return cue('现在按 J 封盖！','现在起跳封盖！');
  if(own&&s.mode==='duel'&&s.shotClock<=168)return '时间不多，尽快出手';
  if(own&&p.post){
   if(p.pressure>=56)return cue('要失衡了 · J 出手 / L 退出','快失衡了，出手或退出背打');
   const hook=H.rimDistance(p)<186&&(u.kg>=103||u.footwork==='post');
   return cue('K 转身 · J '+(hook?'勾手':'翻身跳投'),'点转身摆脱 · '+(hook?'勾手':'翻身')+'出手')
  }
  if(own&&p.chain)return cue('I · ','觉醒 · ')+H.attackMove(p).label;
  if(own&&H.standingDunk(s,p))return cue('J 强扣 · 按住后退 + J 上篮','点强扣 · 后拉摇杆上篮');
  if(own&&H.wall(s,p))return cue('路线被挡 · K 摆脱 / L 背打','路线被挡，点变向或背打');
  if(own&&q.act?.kind==='steal'&&H.active(s,q.side))return cue('K 摆脱 · L 护球','点摆脱或背打护球');
  if(p.tired)return '体力耗尽，回到刻度后可冲刺';
  if(!own&&(q.x-p.x)*Motion.direction(q.side)>41)return p.guard&&p.chase?
   cue('追防中 · 等收球按 J','追防中 · 等收球盖帽'):cue('按住 K 追防 · J 封盖','按住盯防追身，点盖帽');
  if(s.mode==='gym'&&p.fresh>12)return own?'招牌 · '+u.off.label:'招牌 · '+u.def.label;
  if(!p.hot&&p.energy>=100&&s.mode!=='gym')return cue('按 O · ','点热手 · ')+u.heat.label;
  if(!own&&p.stance>=7&&H.wall(s,q))return cue('封住路线 · 看准收球按 J','封住路线，等收球盖帽');
  if(!own)return q.post?cue('按住 K 顶住背打 · J 封盖','按住盯防顶住背打'):p.fresh||s.frame<335||s.period<3?cue('按住 K 盯防，J 封盖','按住盯防，等出手再盖帽'):'';
  if(H.canDunk(p))return cue('进入扣篮范围 · 按 U','进入扣篮范围，点扣篮');
  if(s.mode==='duel'&&s.shotClock<=210)return '时间不多，尽快出手';
  if(s.period<3&&s.frame<680||s.mode==='gym')return cue('按住 J 或空格，绿区松开','按住投篮，绿区松开');
  return ''
 }
 function update(s,age,lag){
  flag(game,'not-ready',countdown>0||paused||ended);
  const stalled=linked&&lag>700&&!ended;
  show(signal,stalled);
  if(stalled)text(signal,'等待对方网络恢复…');
  // In-between poses never change a confirmed scoreboard. Keep checking
  // connection health even when the last bench snapshot is frozen.
  if(Teams.bench){
   if(s.frame!==shownFrame){updateTeams(s);shownFrame=s.frame}
   return
  }
  const meter=H.meter(s,seat);
  updateTeams(s);updateActions(s,meter,age);
  const me=s.p[seat];
  const spark=prefs.assist&&s.phase==='play'&&s.mode!=='rack'&&me.trait>0;
  show(perk,spark);
  if(spark)text(perk,'✦  '+roster[me.pick].passive);
  const result=s.release;
  const timed=s.phase==='play'&&s.owner<0&&result?.side===seat&&s.frame-result.frame<67&&!s.ball.blocked;
  flag(hint,'timed',timed);
  flag(hint,'cleared',s.mode==='gym'&&s.gym.lesson&&s.gym.success);
  flag(hint,'perfect',timed&&result.perfect);
  const denied=prefs.assist&&s.mode==='duel'&&s.phase==='play'&&s.owner<0&&result&&result.side!==seat&&
   s.frame-result.frame<30&&result.shade>.19&&s.ball.mode==='flight';
  text(hint,timed?result.mark+' · '+result.space:denied?(result.shade>.49?'强干扰':'轻干扰')+' · 准备抢板':assist(s,meter));
 }
 return {init,update,practiceLabel}
})();
