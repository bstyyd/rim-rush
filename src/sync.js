// Ordered two-player protocol. Only the host scores. The guest replays unacknowledged
// inputs on fresh snapshots. Shot durations are measured by the device that shot.
(() => {
 'use strict';
 const H=Hoops,{min,max,abs}=Math;
 const bounded=(n,limit=1e7)=>Number.isFinite(n)&&abs(n)<=limit;
 const whole=(n,limit=1e7)=>Number.isSafeInteger(n)&&n>=0&&n<=limit;
 const slot=i=>i===0||i===1;
 const pair=a=>Array.isArray(a)&&a.length===2;
 const position=p=>p&&bounded(p.x,6000)&&bounded(p.y,3000)&&bounded(p.z,3000);
 const short=s=>typeof s==='string'&&s.length<=48&&!/[<>&]/.test(s);
 const number=n=>typeof n==='number'&&Number.isFinite(n);
 const leaf=v=>v==null||typeof v==='boolean'||bounded(v)||short(v);
 const flat=o=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.values(o).every(leaf);
 const actions=['shot','dash','board','block','steal','fake','flex','catch','dunk','stagger'];
 const buttons=H.buttons;
 const sample=H.create();
 const statKeys=Object.keys(sample.stats[0]),playerKeys=Object.keys(sample.p[0]).filter(k=>k!=='act'&&k!=='buffer'&&k!=='cd');
 const pack=(obj,keys)=>keys.map(k=>obj[k]);
 function unpack(list,keys){
  if(!Array.isArray(list)||list.length!==keys.length)return null;
  const obj={};for(let i=0;i<keys.length;i++)obj[keys[i]]=list[i];
  return obj
 }
 function control(raw){
  const out={x:0,y:0};
  if(!raw||typeof raw!=='object')return out;
  const axis=t=>number(t)?max(-1,min(1,t)):0;
  out.x=axis(raw.x);out.y=axis(raw.y);
  if(whole(raw.serial))out.serial=raw.serial;
  if(raw.sprint===true)out.sprint=true;
  if(whole(raw.tap,63)&&raw.tap)out.tap=raw.tap;
  for(const k of buttons)if(raw[k]===true)out[k]=true;
  if(raw.up)for(const k of ['shoot','skill']){
   const v=raw.up[k];
   if(number(v)&&v>=0&&v<=180){
    (out.up||(out.up={}))[k]=v;
    delete out[k]
   }
  }
  return out
 }
 function packState(s){
  const {owner,attack,shotClock,phase,wait,frame,period,time,score,winner,extra,serial,seed,next,last,release}=s;
  return {target:s.target,timed:s.timed,owner,attack,shotClock,phase,wait,frame,period,time,winner,extra,serial,seed,next,last,release,
   score:score.slice(),ball:{...s.ball},stats:s.stats.map(st=>pack(st,statKeys)),
   p:s.p.map(p=>[pack(p,playerKeys),p.cd.slice(),p.act&&{...p.act},p.buffer&&{...p.buffer}])}
 }
 // Each world stands alone. Send only differences from a shared blank court,
 // never differences from the previous packet. A congested peer can skip a
 // movement update without needing a retransmit or losing shot precision.
 const defaults=packState(sample);
 if(playerKeys.length>52||statKeys.length>52)throw Error('Snapshot mask exhausted');
 const meta='owner attack shotClock phase wait frame period time extra serial seed next score'.split(' ');
 function sparse(row,base){
  let mask=0;
  const data=[0];
  for(let i=0;i<base.length;i++){
   if(row[i]===base[i])continue;
   mask+=2**i;data.push(row[i])
  }
  data[0]=mask;return data
 }
 function restore(data,base){
  if(!Array.isArray(data)||!whole(data[0],2**base.length-1)||data.length>base.length+1)return null;
  let bits=data[0],j=1;
  const row=base.slice();
  for(let i=0;bits;i++,bits=Math.floor(bits/2))if(bits%2)row[i]=data[j++];
  return j===data.length?row:null
 }
 // Optional action fields are sparse too. An unfamiliar move stays in
 // object form so adding a skill never silently strips its new fields.
 function columns(fields){
  const keys=fields.split(' '),indices=new Map(keys.map((k,i)=>[k,i])),base=keys.map(()=>undefined);
  if(keys.length>52)throw Error('Too many fields');
  return {
   encode(value){
    if(!value)return null;
    const row=base.slice();
    for(const k of Object.keys(value)){
     const i=indices.get(k);
     if(i===undefined)return value;
     row[i]=value[k]
    }
    return sparse(row,base)
   },
   decode(data){
    if(!Array.isArray(data))return data;
    const row=restore(data,base);
    if(!row)return false;
    const obj={};
    for(let i=0;i<keys.length;i++)if(row[i]!==undefined)obj[keys[i]]=row[i];
    return obj
   }
  }
 }
 const ballFields=columns('mode x y z vx vy vz spin last age worth style id tries perfect auto lay special life shield bank board attempt banked glassHigh rimHit span theta lr r0 rattled fall counted missed blocked loose tip dunk putback');
 const actionFields=columns('kind form t n x y tx ty finish strong backward escape origin roll specialForm sway radius style key special planted braked delay center rise shift buffer motion loft after released auto chosen releaseAt fromX fromY backdown tough plantShade crowd gathered air pursuit putback peak contact reverse turn dir legs rim distance');
 const shotFields=columns('frame side mark space perfect worth style auto delta shade');
 const lastFields=columns('frame side points tag swish style kind');
 function compact(msg){
  const s=msg.s;
  const data=pack(s,meta);
  data.push(ballFields.encode(s.ball),shotFields.encode(s.release),lastFields.encode(s.last));
  for(let i=0;i<2;i++){
   const [row,cd,act,buffer]=s.p[i];
   data.push(sparse(row,defaults.p[i][0]),sparse(cd,defaults.p[i][1]),actionFields.encode(act),buffer,sparse(s.stats[i],defaults.stats[i]))
  }
  return {...msg,s:{target:s.target,timed:s.timed,winner:s.winner,data}}
 }
 function expand(msg){
  const s=msg?.s;
  if(!s||s.data===undefined)return msg;
  const a=s.data;
  if(!Array.isArray(a)||a.length!==meta.length+13)return null;
  let j=meta.length;
  const result=unpack(a.slice(0,j),meta);
  result.target=s.target;result.timed=s.timed;result.winner=s.winner;
  result.ball=ballFields.decode(a[j++]);result.release=shotFields.decode(a[j++]);result.last=lastFields.decode(a[j++]);
  if(!result.ball||result.release===false||result.last===false)return null;
  result.p=[];result.stats=[];
  for(let i=0;i<2;i++){
   const row=restore(a[j++],defaults.p[i][0]),cd=restore(a[j++],defaults.p[i][1]),act=actionFields.decode(a[j++]);
   if(!row||!cd||act===false)return null;
   result.p.push([row,cd,act,a[j++]]);
   result.stats.push(restore(a[j++],defaults.stats[i]))
  }
  return {...msg,s:result}
 }
 function readState(v,ids){
  if(!v||!pair(v.p)||!pair(v.score)||!pair(v.stats)||!H.validTarget(v.target)||typeof v.timed!=='boolean'||!v.score.every(n=>whole(n))||
     max(...v.score)>v.target+2&&abs(v.score[0]-v.score[1])>4||
     !whole(v.frame)||!whole(v.period)||!whole(v.serial)||!whole(v.time,Court.match)||!whole(v.wait,90)||
     !whole(v.shotClock,Court.clock)||!whole(v.seed,4294967295)||typeof v.extra!=='boolean'||
     !slot(v.attack)||![0,1,-1].includes(v.owner)||![null,0,1].includes(v.winner)||
     !['play','score','over','turn'].includes(v.phase)||v.next!=null&&!slot(v.next)||
     (v.phase==='over')!==(v.winner!==null)||v.last!=null&&!flat(v.last)||v.release!=null&&!flat(v.release))return null;
  const b=v.ball;
  if(!position(b)||!flat(b)||!slot(b.last)||![b.vx,b.vy,b.vz,b.spin,b.age].every(number)||
     !['carry','flight','roll','net','free','dead'].includes(b.mode)||
     b.mode==='roll'&&(!whole(b.span,30)||!b.span||![b.lr,b.r0,b.theta].every(number)))return null;
  const p=[],stats=[];
  for(let i=0;i<2;i++){
   if(!Array.isArray(v.p[i])||v.p[i].length!==4||!Array.isArray(v.stats[i])||!v.stats[i].every(n=>whole(n)))return null;
   const [body,cd,act,buffer]=v.p[i],q=unpack(body,playerKeys),st=unpack(v.stats[i],statKeys);
   if(!q||!st||q.pick!==ids[i]||!whole(q.pick,Cards.length-1)||q.id!==(Cards[q.pick].profile||Cards[q.pick]).id||q.side!==i||!position(q)||!flat(q)||![-1,1].includes(q.face)||
      !Array.isArray(cd)||cd.length!==5||!cd.every(n=>whole(n,2000))||
      ![q.energy,q.hot,q.jumpCd,q.drib,q.cycle,q.drive,q.vx,q.vy].every(number)||
      !number(q.stamina)||q.stamina<0||!number(q.limit)||q.limit<56||q.limit>100||q.stamina>q.limit||!whole(q.chain,90)||q.chain&&!Cards[q.pick].chain||!whole(q.secure,24)||!whole(q.rest,100)||!whole(q.chase,9)||
      !whole(q.trait,100)||!whole(q.brake,90)||!whole(q.post,180)||!whole(q.postCd,120)||!whole(q.stance,60)||!whole(q.runTicks,60)||!whole(q.exposed,60)||!bounded(q.pressure,101)||q.pressure<0||typeof q.tired!=='boolean'||typeof q.sprinting!=='boolean'||
      st.points!==v.score[i]||buffer!=null&&(!flat(buffer)||!buttons.includes(buffer.key)))return null;
   if(act!=null){
    const {origin,...fields}=act;
    if(origin!=null&&(!pair(origin)||!origin.every(number)))return null;
    if(!flat(fields)||!actions.includes(act.kind)||!whole(act.t,220)||!whole(act.n,220)||act.n<1)return null;
    if(act.kind!=='flex'&&![act.x,act.y,act.tx,act.ty].every(number))return null;
    if(act.kind==='shot'&&(!buttons.includes(act.key)||![act.center,act.delay,act.rise,act.fromX,act.fromY].every(number)))return null;
    if(act.kind==='dunk'&&(!number(act.contact)||!number(act.rise)))return null
   }
   p.push(Object.assign(q,{cd,act,buffer}));stats.push(st)
  }
  const {owner,attack,shotClock,phase,wait,frame,period,time,score,winner,extra,serial,seed,next,last,release}=v;
  return {mode:'duel',target:v.target,timed:v.timed,owner,attack,shotClock,phase,wait,frame,period,time,score,winner,extra,serial,seed,next,
   last,release,stats,p,ball:b,events:[],gym:{...sample.gym},rack:{index:0,marks:[]}}
 }
 function copy(s){
  return {...s,p:s.p.map(p=>({...p,cd:p.cd.slice(),act:p.act&&{...p.act},buffer:p.buffer&&{...p.buffer}})),
   score:s.score.slice(),ball:{...s.ball},stats:s.stats.map(o=>({...o})),events:[]}
 }
 // Preserve press and release edges across a late batch. For ordinary packets
 // consume exactly one real guest sample per 60 Hz tick.
 function merge(first,last){
  if(first.serial!==last.serial)return last;
  const v={...last};
  if(first.tap)v.tap=first.tap|(last.tap||0);
  for(const k of ['shoot','skill'])if(first.up?.[k]!=null&&!last[k]&&last.up?.[k]==null){
   v.up={...v.up,[k]:first.up[k]}
  }
  return v
 }
 class Host {
  constructor(session,now){
   this.session=session;this.at=now;this.ack=this.seq=this.tick=0;
   this.remote={};this.queue=[];this.fx=[];this.age=0
  }
  receive(m,now){
   if(m.t!=='input'||!m.data||m.session!==this.session||!whole(m.seq)||m.seq<=this.seq)return false;
   this.seq=m.seq;this.at=now;
   this.queue.push({seq:m.seq,data:control(m.data)});
   if(this.queue.length>30){
    const first=this.queue.shift(),next=this.queue[0];
    next.data=merge(first.data,next.data)
   }
   return true
  }
  next(now){
   const q=this.queue;
   if(now-this.at>370){q.length=0;this.remote={};this.ack=this.seq}
   if(!q.length){this.age=min(6,this.age+1);return this.remote}
   this.age=0;
   let {seq,data}=q.shift();
   while(q.length>1){
    const next=q.shift();
    seq=next.seq;data=merge(data,next.data)
   }
   this.ack=seq;this.remote=Controls.hold(data);return data
  }
  frame(s,cd,local){
   this.tick++;
   if(!cd)this.fx.push(...s.events);
   if(this.tick%(s.phase!=='play'?6:3)!==0&&s.winner===null&&!this.fx.some(e=>e.type!=='bounce')&&cd!==1)return null;
   const m={t:'world',session:this.session,tick:this.tick,cd,age:this.age,ack:this.ack,s:packState(s),
    host:Controls.hold(local),fx:this.fx};
   this.fx=[];return m
  }
 }
 class Guest {
  constructor(session,ids,now,side=1){
   this.side=side;
   this.session=session;this.ids=ids.slice();this.at=now;this.tick=this.seq=this.ack=0;
   this.origin=null;this.remote={};this.pending=[];this.future=null;this.cd=0
  }
  input(data,cd){
   const seq=++this.seq;
   if(!cd){
    this.pending.push({seq,data});
    if(this.pending.length>24)this.pending.shift()
   }
   return {t:'input',seq,data,session:this.session}
  }
  // Retain every local prediction, send only changes and short refreshes.
  sample(data,cd){
   if(this.origin)data={...data,serial:this.origin.serial};
   const last=this.sent,msg=this.input(data,cd);
   // Small thumb movements still run locally at 60 Hz. Batch only the
   // tiny drift between refreshes. Never defer a stop, turn or button edge.
   const close=(x,y)=>x===y||x*y>0&&abs(x-y)<.065;
   const steady=last&&data.serial===last.serial&&!!cd===this.waiting&&close(data.x,last.x)&&close(data.y,last.y)&&
    data.sprint===last.sprint&&!data.tap&&!data.up&&buttons.every(k=>data[k]===last[k]);
   if(steady&&msg.seq-this.sentAt<(cd||!data.x&&!data.y?6:3)){
    if(!cd)this.pending.at(-1).quiet=true;
    return null
   }
   this.sent=data;this.sentAt=msg.seq;this.waiting=!!cd;
   return msg
  }
  confirm(m,now){
   if(m.t!=='world'||m.session!==this.session||!whole(m.tick)||m.tick<=this.tick||!whole(m.cd,108)||
      !whole(m.ack,this.seq)||m.ack<this.ack||!Array.isArray(m.fx)||m.fx.length>30||
      !m.fx.every(e=>flat(e)&&position(e)&&slot(e.side)&&short(e.type)))return null;
   const world=expand(m);
   const s=world&&readState(world.s,this.ids);
   if(!s||this.origin&&s.frame<this.origin.frame)return null;
   this.origin=s;this.at=now;this.cd=m.cd;this.tick=m.tick;this.ack=m.ack;
   return s
  }
  // A burst after a radio stall may contain several old snapshots in
  // one paint interval. Validate each, then replay unacked inputs just
  // once against the newest world. Results bypass the animation clock.
  enqueue(m,now){
   const s=this.confirm(m,now);
   if(!s)return null;
   const fx=this.batch?.fx;
   this.batch={m,fx:fx?.length?fx.concat(m.fx).slice(-36):m.fx};
   return s.winner===null?null:this.flush()
  }
  receive(m,now){
   const prior=this.tick;
   const result=this.enqueue(m,now);
   return result||(this.tick===prior?null:this.flush())
  }
  flush(){
   if(!this.batch)return null;
   const {m,fx}=this.batch,s=this.origin;
   this.batch=null;
   this.remote=Controls.hold(control(m.host));
   // The host already simulated these repeated held samples. Never omit
   // a real press, release or turn while reconciling a late snapshot.
   const through=this.ack+(whole(m.age,6)?m.age:0);
   this.pending=this.pending.filter(row=>row.seq>this.ack);
   while(this.pending[0]?.quiet&&this.pending[0].seq<=through)this.pending.shift();
   const live=s.phase==='play'&&!m.cd&&s.winner===null;
   this.future=live?copy(s):s;
   if(live)for(let i=max(0,this.pending.length-16);i<this.pending.length;i++)this.advance(this.pending[i].data);
   return {s:this.view(),fx,cd:m.cd}
  }
  advance(input){
   const s=this.future;
   if(!s||this.cd||s.phase!=='play'||s.frame-this.origin.frame>=16||this.origin.winner!==null)return;
   if(this.side===0)H.step(s,input,this.remote);
   else H.step(s,this.remote,input)
  }
  view(){
   const s=this.future,a=this.origin;
   if(!s||!a)return null;
   // Position, poses and the meter can move immediately. The scoreboard and
   // all whistles always use confirmed values, including overtime and rematches.
   if(a.phase!=='play'||a.winner!==null)return a;
   return {...s,score:a.score,stats:a.stats,time:a.time,shotClock:a.shotClock,winner:a.winner,
    phase:a.phase,extra:a.extra,events:a.events,last:a.last}
  }
 }
 // Render confirmed states on a short independent timeline. A bench viewer
 // never predicts inputs. Preserve the event order even if packets arrive together.
 class Spectator extends Guest{
  constructor(session,ids,now){
   super(session,ids,now);
   this.frames=[];this.clock=0;this.last=0;this.delay=8
  }
  receive(m,now){
   const before=this.at,tick=this.tick;
   const s=this.confirm(m,now);
   if(!s)return null;
   const packet={s,fx:m.fx};
   const q=this.frames;
   if(packet.s.winner!==null){
    const fx=q.flatMap(row=>row.fx);q.length=0;
    return {...packet,fx:fx.slice(-12).concat(packet.fx)}
   }
   const gap=(now-before)*.06;
   // A background tab must resume at the live play, not replay the whole queue.
   if(!q.length||gap>550*.06||m.tick-tick>32){
    q.length=0;this.delay=8;this.clock=m.tick-this.delay;this.last=now
   }else{
    // A late batch is one delay spike, not a reason to chase each
    // packet. Grow the cushion quickly and ease it off in host time.
    const span=m.tick-tick;
    this.delay=min(17,max(7,gap+1,7+abs(gap-span),this.delay-.045*span))
   }
   q.push({...packet,tick:m.tick,cd:m.cd});
   if(q.length>20)q.shift();
   return null
  }
  watch(now){
   const q=this.frames;
   if(!q.length)return null;
   const latest=q.at(-1).tick;
   const elapsed=Math.max(0,now-this.last)*.06;
   this.last=now;
   const ahead=latest-this.clock;
   // Slow gently near an empty buffer. Don't skip an entire dribble
   // when a short burst finally arrives, even after a few missed paints.
   const low=ahead<6&&this.delay>9;
   const speed=low?.24+ahead*.12:ahead<this.delay-3?.92:ahead>this.delay+4?1.10:1;
   if(elapsed>30||ahead>41)this.clock=max(this.clock,latest-this.delay);
   else this.clock=min(latest,this.clock+elapsed*speed);
   const fx=[];
   while(q.length>1&&q[1].tick<=this.clock)fx.push(...q.shift().fx);
   const a=q[0],b=q[1];
   if(this.clock>=a.tick&&a.fx.length){fx.push(...a.fx);a.fx=[]}
   const smooth=b&&a.s.period===b.s.period&&b.tick-a.tick<=24;
   return {s:a.s,cd:a.cd,fx,to:smooth?b.s:null,k:smooth?Math.max(0,(this.clock-a.tick)/(b.tick-a.tick)):0}
  }
 }
 // The left snapshot owns every decision until its successor is due.
 // Sample on demand at paint rate. In particular a release, steal or dunk
 // must not be visible one network packet before its whistle / sound.
 function playback({s,to,k}){
  if(!to||k<=0)return {...s,observing:true};
  const mix=(a,b)=>a+(b-a)*k;
  const frame=mix(s.frame,to.frame),span=to.frame-s.frame;
  function coordinates(a,b){
   return {...a,x:mix(a.x,b.x),y:mix(a.y,b.y),z:mix(a.z,b.z)}
  }
  const p=s.p.map((a,i)=>{
   const b=to.p[i],v=coordinates(a,b);
   v.drive=mix(a.drive,b.drive);
   if(a.secure>=b.secure)v.secure=mix(a.secure,b.secure);
   v.cycle=mix(a.cycle,b.cycle+(b.cycle<a.cycle-3?2*Math.PI:0));
   v.drib=mix(a.drib,b.drib+(b.drib<a.drib?1:0))%1;
   const d=a.act,e=b.act;
   if(d){
    const same=e&&d.kind===e.kind&&d.form===e.form&&d.t<=e.t;
    const t=same?mix(d.t,e.t):min(d.n,d.t+span*k);
    // If a release packet was lost the pose must still carry the ball
    // until the next confirmed change of possession.
    v.act={...d,t:d.kind==='dunk'&&s.owner===i?min(t,d.contact-.001):t};
    if(same&&e.after>0)v.act.after=mix(d.after||0,e.after)
   }
   return v
  });
  const a=s.ball,b=to.ball;
  const ball=coordinates(a,b);
  let heldPose=null;
  if(a.mode==='carry'&&s.owner>=0){
   // Linear interpolation between two dribbles can miss the floor entirely.
   const holder=p[s.owner];
   heldPose=Motion.sample(holder,true,frame);
   Object.assign(ball,Motion.point(holder,heldPose.ball||[50,182]));ball.z=max(Court.ball,ball.z)
  }else if(a.mode===b.mode){
   ball.spin=mix(a.spin,b.spin);
   if(a.mode==='flight'&&b.age-a.age===span){
    ball.z+=Court.gravity*span*span*k*(1-k)/2;
    ball.vz=mix(a.vz,b.vz)
   }
  }
  return {...s,p,ball,heldPose,visualFrame:frame,observing:true}
 }
 globalThis.RoomSync=Object.freeze({Spectator,playback,Guest,Host,compact,expand,packState,readState,control,copy});
})();
