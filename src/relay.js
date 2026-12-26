// Authoritative king-of-the-court roster. Slots alternate red / purple so
// i & 1 is the team, i >> 1 the place in line. No timers or networking here.
(() => {
 'use strict';
 const validPick=id=>Number.isInteger(id)&&id>=0&&id<Cards.length;
 const number=n=>Number.isSafeInteger(n)&&n>=0&&n<1e8;
 const side=n=>n===0||n===1;
 const skill=n=>side(n)||n===2;
 const validRules=r=>!!r&&Hoops.validTarget(r.target)&&typeof r.timed==='boolean';
 const member=(id,pick)=>({id,pick,ready:id<=0,out:false,away:false,swap:-1});
 function create(size,pick,map,rules={target:5}){
  if(!sizeOK(size)||!validPick(pick)||!number(map))throw Error('Invalid relay');
  const slots=Array(size*2).fill(null);
  slots[0]=member(0,pick);
  return {size,limits:[size,size],bots:slots.map(()=>null),deal:null,slots,map,rules:Hoops.rules(rules),fill:false,level:1,epoch:0,phase:'lobby',
   game:0,seed:1,first:0,history:[],champ:-1}
 }
 const locate=(b,id)=>b.slots.findIndex(u=>u?.id===id);
 const active=(b,team)=>b.slots.find((u,i)=>u&&!u.out&&(i&1)===team);
 const pair=b=>[active(b,0),active(b,1)];
 const people=b=>b.slots.filter(u=>u&&u.id>=0&&!u.away);
 const left=(b,n)=>b.slots.filter((u,i)=>u&&!u.out&&(i&1)===n).length;
 function join(b,id){
  if(b.phase!=='lobby'||!number(id)||locate(b,id)>=0)return false;
  const i=b.slots.findIndex((u,i)=>enabled(b,i)&&!u&&b.bots[i]===null);
  if(i<0)return false;
  b.slots[i]=member(id,i%Players.length);
  return true
 }
 const sizeOK=n=>Number.isInteger(n)&&n>=1&&n<=5;
 const enabled=(b,i)=>Number.isInteger(i)&&i>=0&&(i>>1)<b.limits[i&1]&&i<b.slots.length;
 const at=(b,i)=>b.deal?.[i]??b.slots[i]?.pick??b.bots[i];
 const identity=id=>id===10?0:id===11?1:Cards[id]?.source??id;
 // The host draws each lineup once. No athlete can appear twice in the draw,
 // including another edition of the same player. Never spin until a pick is free.
 function draw(used=new Set()){
  const pool=Cards.filter(p=>!used.has(identity(p.id)));
  const id=pool[Math.floor(Math.random()*pool.length)].id;
  used.add(identity(id));return id
 }
 function deal(b){
  const used=new Set();
  return b.slots.map((u,i)=>enabled(b,i)?draw(used):null)
 }
 function resize(b,limits){
  if(!Array.isArray(limits)||limits.length!==2||!limits.every(sizeOK))return false;
  const next={limits,size:Math.max(...limits)};
  next.slots=Array(next.size*2).fill(null);
  next.bots=next.slots.slice();
  // Compact each team's occupied seats, keeping the queue order. A host cannot
  // shrink a side past its human members or move someone to another team.
  for(let side=0;side<2;side++){
   const rows=b.slots.filter((u,i)=>u&&(i&1)===side);
   if(rows.length>limits[side])return false;
   let n=0;
   for(const u of rows){
    const was=locate(b,u.id)>>1;
    const slot=Math.min(Math.max(n,was),limits[side]-(rows.length-n));
    next.slots[slot*2+side]=u;n++
   }
  }
  next.bots=next.slots.map((u,i)=>!u&&enabled(next,i)?b.bots[i]??null:null);
  Object.assign(b,next);return true
 }
 function change(b,opts){
  if(b.phase!=='lobby'||!validRules(opts.rules)||!number(opts.map)||typeof opts.fill!=='boolean')return false;
  const random=opts.random??!!b.deal;
  const level=opts.level===undefined?b.level:opts.level;
  if(typeof random!=='boolean'||!skill(level))return false;
  if(opts.limits&&(!Array.isArray(opts.limits)||opts.limits.length!==2||!opts.limits.every(sizeOK)||opts.bot))return false;
  const sizing=opts.limits&&opts.limits.some((n,i)=>n!==b.limits[i]);
  const rules=Hoops.rules(opts.rules);
  let changed=sizing||level!==b.level||opts.map!==b.map||opts.fill!==b.fill||random!==!!b.deal||
   random&&opts.redraw||rules.target!==b.rules.target||rules.timed!==b.rules.timed;
  if(sizing&&!resize(b,opts.limits))return false;
  if(opts.bot){
   const {i,pick}=opts.bot;
   if(random||!enabled(b,i)||b.slots[i]||pick!==null&&!validPick(pick))return false;
   changed=changed||b.bots[i]!==pick;
   b.bots[i]=pick
  }
  if(!changed)return true;
  if(!random)b.deal=null;
  else if(!b.deal||sizing||opts.redraw)b.deal=deal(b);
  b.level=level;b.rules=rules;b.map=opts.map;b.fill=opts.fill;b.epoch++;
  for(const u of people(b)){u.ready=u.id===0;u.swap=-1}
  return true
 }
 // A move to an occupied slot is a request. Only its owner can reciprocate.
 // Changes never preserve ready votes for the two people who traded places.
 function command(b,id,m){
  if(b.phase!=='lobby'||!m||!number(id))return false;
  const i=locate(b,id),me=b.slots[i];
  if(!me)return false;
  if(m.t==='pick'&&!b.deal&&validPick(m.pick)){
   me.pick=m.pick;me.ready=!id;return true
  }
  if(m.t==='ready'&&id>0&&m.epoch===b.epoch&&m.pick===me.pick&&m.slot===i&&typeof m.value==='boolean'){
   me.ready=m.value;me.swap=-1;return true
  }
  if(m.t!=='seat'||!number(m.to)||!enabled(b,m.to)||b.bots[m.to]!==null)return false;
  const other=b.slots[m.to];
  if(i===m.to||me.swap===m.to){me.swap=-1;return true}
  if(other&&other.swap!==i){me.swap=m.to;me.ready=!id;return true}
  for(const user of people(b)){
   if(user.swap===i||user.swap===m.to||user===other||user===me)user.swap=-1;
   if(user===other||user===me)user.ready=!user.id
  }
  b.slots[i]=other;b.slots[m.to]=me;
  return true
 }
 const canStart=b=>b.phase==='lobby'&&b.slots.every((u,i)=>!enabled(b,i)||(u?u.ready:b.fill||b.bots[i]!==null));
 function open(b){
  if(!canStart(b))return false;
  const used=new Set(b.slots.map((_,i)=>at(b,i)).filter(validPick).map(identity));
  b.slots.forEach((u,i)=>{
   if(!enabled(b,i))return;
   if(!u)b.slots[i]=member(-i-1,at(b,i)??draw(used));
   else{
    if(b.deal){u.manual=u.pick;u.pick=b.deal[i]}
    u.swap=-1
   }
  });
  b.phase='between';return true
 }
 function prepare(b,seed=1){
  if(b.phase!=='between'||!pair(b).every(Boolean))return false;
  b.seed=seed;b.phase='sync';b.game++;return true
 }
 // An acknowledgement covers both sides, players, rule set and opening check.
 function token(b){
  const {game,map,rules,first}=b;
  return JSON.stringify([game,b.seed,map,b.level,rules.target,rules.timed,first,...pair(b).flatMap(u=>[u.id,u.pick])])
 }
 function start(b){
  if(b.phase!=='sync')return false;
  b.phase='playing';return true
 }
 function conclude(b){
  const two=pair(b);
  if(two[0]&&two[1])return;
  b.champ=two[0]?0:1;b.phase='done'
 }
 const scoreOK=s=>Array.isArray(s)&&s.length===2&&s.every(number);
 function result(b,win,score,forfeit=false){
  if(!['playing','sync'].includes(b.phase)||!side(win)||!scoreOK(score))return false;
  if(!forfeit&&(b.phase!=='playing'||score[win]<score[1-win]+2))return false;
  const players=pair(b);
  b.history.push({win,score:score.slice(),forfeit,ids:players.map(u=>u.id),picks:players.map(u=>u.pick)});
  b.first=1-win;players[1-win].out=true;
  b.phase='between';conclude(b);return true
 }
 function part(b,id,score=[0,0]){
  const at=locate(b,id),user=b.slots[at];
  if(!number(id)||id===0||!user||user.away)return false;
  if(b.phase==='lobby'){
   b.slots[at]=null;
   for(const u of people(b))if(u.swap===at)u.swap=-1;
  }else{
   user.away=true;
   if(!user.out&&['sync','playing'].includes(b.phase)&&user===active(b,at&1)){
    return result(b,1-(at&1),score,true)
   }
   user.out=true;
   if(b.phase!=='done')conclude(b)
  }
  return true
 }
 function rematch(b){
  if(b.phase!=='done')return false;
  b.slots=b.slots.map(u=>u&&!u.away&&u.id>=0?member(u.id,u.manual??u.pick):null);
  if(b.deal)b.deal=deal(b);
  b.epoch++;b.phase='lobby';b.first=b.game%2;b.champ=-1;b.history=[];
  return true
 }
 function valid(b,count,self,mapCount){
  if(!b||!sizeOK(count)||!Array.isArray(b.limits)||b.limits.length!==2||!b.limits.every(sizeOK)||
   b.size!==Math.max(...b.limits)||b.size>count||!Array.isArray(b.slots)||b.slots.length!==b.size*2||
   !Array.isArray(b.bots)||b.bots.length!==b.slots.length||!b.bots.every((n,i)=>n===null||enabled(b,i)&&validPick(n))||
   b.deal!==null&&(!Array.isArray(b.deal)||b.deal.length!==b.slots.length||!b.deal.every((n,i)=>enabled(b,i)?validPick(n):n===null))||
   !validRules(b.rules)||!number(b.map)||b.map>=mapCount||!number(b.epoch)||!number(b.game)||!Number.isInteger(b.seed)||b.seed<1||b.seed>4294967295||
   !side(b.first)||!skill(b.level)||typeof b.fill!=='boolean'||!['lobby','between','sync','playing','done'].includes(b.phase))return false;
  const ids=new Set();
  for(const [i,u] of b.slots.entries()){
   if(!enabled(b,i)){if(u!==null)return false;continue}
   if(!u){if(u!==null||b.phase!=='lobby')return false;continue}
   if(b.phase==='lobby'&&(u.id<0||b.bots[i]!==null)||!number(Math.abs(u.id))||!Number.isInteger(u.id)||u.id< -10||ids.has(u.id)||!validPick(u.pick)||
    ![u.ready,u.out,u.away].every(v=>typeof v==='boolean')||!Number.isInteger(u.swap)||u.swap< -1||u.swap>=count*2)return false;
   ids.add(u.id)
  }
  if(!ids.has(self)||!ids.has(0)||!Array.isArray(b.history)||b.history.length>b.limits[0]+b.limits[1]-1)return false;
  if(!b.history.every(h=>h&&side(h.win)&&scoreOK(h.score)&&typeof h.forfeit==='boolean'&&
    Array.isArray(h.ids)&&h.ids.length===2&&h.ids.every(id=>ids.has(id))&&
    Array.isArray(h.picks)&&h.picks.length===2&&h.picks.every(validPick)))return false;
  if(b.phase==='done')return side(b.champ);
  return b.champ===-1&&(b.phase==='lobby'||pair(b).every(Boolean))
 }
 globalThis.Relay=Object.freeze({create,locate,active,pair,at,draw,identity,enabled,people,left,join,command,canStart,change,
  open,prepare,token,start,result,part,rematch,valid,validRules})
})();
