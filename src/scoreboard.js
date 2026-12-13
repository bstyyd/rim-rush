// The HUD owns its text and cooldown arcs. Never replace a button under a finger.
'use strict';
const HUD=(()=>{
 const pad=$('#pad'),hud=$('#hud'),hint=$('#tip'),practice=$('#training'),signal=$('#signal'),pause=$('#pause');
 const {ceil,floor,round,min,max}=Math,keys=['J','K','U','I','O'];
 const H=Hoops;
 const roles=['投篮','变向','冲筐','招牌','热手'];
 const text=(el,t)=>{t=String(t);if(el.textContent!==t)el.textContent=t};
 const prop=(el,k,v)=>{if(el.style.getPropertyValue(k)!==v)el.style.setProperty(k,v)};
 const flag=(el,cls,on)=>{if(el.classList.contains(cls)!==!!on)el.classList.toggle(cls,!!on)};
 const show=(el,visible)=>{if(el.hidden===!!visible)el.hidden=!visible};
 pad.innerHTML=H.buttons.map((id,i)=>'<button id="'+id+'" data-key="'+keys[i]+'" aria-label="'+roles[i]+'"><i></i><span></span><b></b></button>').join('');
 const actions=H.buttons.map(id=>{
  const el=$('#'+id);
  return {el,pic:el.querySelector('i'),label:el.querySelector('span'),number:el.querySelector('b'),graphic:null}
 });
 function button(i,name,t,limit,graphic,ready=false){
  const {el,pic,label,number}=actions[i];
  if(name!==label.textContent){
   text(label,name);el.setAttribute('aria-label',name)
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
 let teams,left,right,clock,shot,slot,balls,rackInfo;
 function init(s){
  game.dataset.mode=s.mode;
  const team=(p,i)=>'<div class="team '+(i?'right':'')+'"><img alt="" src="'+mediaUrl('h'+p.id)+'"><div>'+
   '<div class="who"><i>'+(i===seat?'我':linked?'好友':s.mode==='gym'?'陪练':'CPU')+'</i><b>'+roster[p.id].title+'</b></div>'+
   '<div class="energy"><i></i></div><small></small></div></div>';
  const rightSide=s.mode==='rack'?'<div class="soloPanel"><b></b><div class="rackline">'+
   '<i></i>'.repeat(5)+'</div></div>':team(s.p[1],1);
  hud.innerHTML=team(s.p[0],0)+'<div id="score"><strong></strong><div><b id="time"></b><span id="shotclock"></span></div><strong></strong></div>'+rightSide;
  teams=Array.from(hud.querySelectorAll('.team'),el=>({el,info:el.querySelector('small'),energy:el.querySelector('.energy i')}));
  [left,right]=hud.querySelectorAll('#score strong');
  clock=$('#time');shot=$('#shotclock');slot=$('#score');slot.appendChild(pause);
  balls=hud.querySelectorAll('.rackline i');rackInfo=hud.querySelector('.soloPanel b');
  show(practice,s.mode==='gym');
  show($('#delay'),linked);
  show(signal,false);
  text(hint,'');
  if(s.mode==='gym'){
   practice.innerHTML='<button id="nextSpot"></button><button id="partner"></button><button id="repeat">重来</button>';
   wire('#nextSpot',()=>train({spot:(gymOptions.spot+1)%spots.length}));
   wire('#partner',()=>train({partner:(gymOptions.partner+1)%3}));
   wire('#repeat',()=>train({}));
   practiceLabel()
  }
 }
 function practiceLabel(){
  text($('#nextSpot'),spots[gymOptions.spot]+' ›');
  text($('#partner'),['无陪练','练进攻','练防守'][gymOptions.partner]+' ›');
  flag(practice,'spar',gymOptions.partner)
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
   const label=p.hot?'热手 '+ceil(p.hot/60)+'s':p.energy>=100?'热手就绪':'能量 '+floor(p.energy)+'%';
   const who=on?(i?'攻左筐':'攻右筐'):s.owner<0?'':'防守';
   text(info,rack?'命中 '+s.stats[0].made+' / '+s.stats[0].shots:(who?who+' · ':'')+label)
  }
  const sec=ceil(s.time/60);
  text(left,s.score[0]);text(right,rack?30:s.score[1]);
  text(clock,gym?'练习':s.extra?'加时':floor(sec/60)+':'+String(sec%60).padStart(2,'0'));
  flag(clock,'urgent',!gym&&!s.extra&&sec<=10);
  flag(shot,'urgent',duel&&s.owner>=0&&s.shotClock<=240);
  if(duel){
   text(shot,s.extra?'下一球决胜':s.owner<0?'先得 11 分':(s.shotClock<=240?(ceil(s.shotClock/6)/10).toFixed(1):ceil(s.shotClock/60))+'s 进攻')
  }else if(gym){
   text(shot,s.stats[0].made+' / '+s.stats[0].shots+' 命中')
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
  const p=s.p[seat],player=roster[p.id],b=s.ball;
  const own=s.owner===seat,rack=s.mode==='rack',loose=s.owner<0;
  const rebound=loose&&(b.mode==='free'||b.mode==='roll'||b.last===seat||b.vz<=0||b.age>15);
  const ready=H.canDunk(p),close=H.rimDistance(p)<186;
  const move=own?player.off:player.def;
  const cool=own?p.cd[3]:p.cd[4];
  const fake=own&&p.act?.kind==='shot'&&!p.act.released&&p.z<=0;
  const slam=own&&(ready||close&&player.dunk<65);
  const name=own?(close&&!rack?'上篮':'投篮'):rebound?'篮板':'盖帽';
  button(0,rack?'投篮':name,own||rack?0:p.jumpCd,48,rack||own?3:rebound?'atk':4);
  if(!rack){
   button(1,own?(fake?'虚晃':'变向'):loose?'卡板':'盯防',own?p.cd[0]:0,67,own?1:'block');
   button(2,own?(ready?'扣篮':slam?'上篮':'冲筐'):loose?(b.last===seat?'补扣':'抢板'):'抢断',
    own?(slam?0:p.cd[1]):loose?p.jumpCd:p.cd[2],70,own||loose?2:5,own&&ready&&s.phase==='play');
   button(3,'招牌',cool,move.cd*60,own?(player.id===0||player.id===10?6:Signatures.slams[move.style]?8:player.id===1||player.id===11?7:0):Signatures.defense.cut[move.style]?5:4);
   button(4,p.hot?ceil(p.hot/60)+' 秒':'热手',p.hot?0:100-p.energy,100,player.id,p.hot||p.energy>=100)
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
 function assist(s,meter){
  if(!prefs.assist||s.phase!=='play'||meter)return '';
  const p=s.p[seat],u=roster[p.id],own=s.owner===seat;
  if(s.mode==='rack')return s.owner<0?'':s.rack.index%5===4?'花球 · 命中得 2 分':'按住投篮，白线到绿区松手';
  if(s.owner<0){
   if(s.mode==='gym'&&!s.gym.free||s.ball.mode!=='free')return '';
   return s.ball.last===seat?'按住卡板，篮下可补扣':'按住卡板，点篮板起跳'
  }
  if(p.act)return '';
  if(s.mode==='gym'&&p.fresh>12)return own?'招牌 · '+u.off.label:'招牌 · '+u.def.label;
  if(!p.hot&&p.energy>=100&&s.mode!=='gym')return '点热手 · '+u.heat.label;
  if(!own)return p.fresh||s.frame<335||s.period<3?'按住盯防，对手出手时盖帽':'';
  if(H.canDunk(p))return '进入扣篮范围，点扣篮';
  if(s.mode==='duel'&&s.shotClock<=210)return '时间不多，尽快出手';
  if(s.period<3&&s.frame<680||s.mode==='gym')return '按住投篮，到绿区松手';
  return ''
 }
 function update(s,age,lag){
  const meter=H.meter(s,seat);
  updateTeams(s);updateActions(s,meter,age);
  const result=s.release;
  const timed=s.phase==='play'&&s.owner<0&&result?.side===seat&&s.frame-result.frame<67&&!s.ball.blocked;
  flag(hint,'timed',timed);
  flag(hint,'perfect',timed&&result.perfect);
  text(hint,timed?result.mark+' · '+result.space:assist(s,meter));
  flag(game,'not-ready',countdown>0||paused||ended);
  const stalled=linked&&lag>700&&!ended;
  show(signal,stalled);
  if(stalled)text(signal,'等待对方网络恢复…')
 }
 return {init,update,practiceLabel}
})();
