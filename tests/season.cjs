'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
for(const module of ['players','classics','motion','signatures','hoops','ai','input','sync','relay','showcase'])require('../src/'+module);
const {step,create}=Hoops;
const wire=(s,picks=s.p.map(p=>p.pick))=>RoomSync.readState(JSON.parse(JSON.stringify(RoomSync.packState(s))),picks);
test('153 pairs have a real uniform, portrait, valid ratings and skill kit',()=>{
 assert.equal(Cards.length,306);
 const names=new Map();
 for(const c of Cards){
  const n=names.get(c.full)||[0,0];n[+(!!c.prime||!!c.mask)]++;names.set(c.full,n);
  for(const k of ['three','mid','dunk','finish','pace','block','handle','perimeter','interior','board','steal'])
   assert.ok(c[k]>0&&c[k]<=100,c.full+' '+k);
  assert.ok(fs.statSync(path.join(__dirname,'../assets/h'+(c.source??c.id)+'.webp')).size>1000);
  assert.ok(Signatures.jumps[c.off.style]||Signatures.slams[c.off.style]);
  assert.ok(Object.values(Signatures.defense).some(group=>group[c.def.style]));
  if(c.prime){
   const base=Cards[c.source];assert.equal(c.full,base.full);assert.equal(c.cm,base.cm);
   assert.equal(c.no,base.no);assert.ok(c.off.cd<base.off.cd);
  }
 }
 assert.equal(names.size,153);
 for(const n of names.values())assert.deepEqual(n,[1,1]);
 assert.ok(Cards[40].block>Cards[130].block&&Cards[130].three>Cards[40].three);
 assert.ok(Cards[127].board>Cards[56].board);
});
test('each pick survives room snapshots on both ends, including same motion kits',()=>{
 for(let id=0;id<306;id++){
  const s=create(id,305-id,{seed:id+11});
  for(let i=0;i<2;i++)assert.equal(starOf(s.p[i]).full,Cards[i?305-id:id].full);
  for(let t=0;t<95;t++){
   step(s,CPU.cpu(s,0),CPU.cpu(s,1));
   if(t%12===0)assert.ok(wire(s),'pick '+id+' frame '+s.frame);
  }
 }
 const s=create(281,130);
 assert.equal(wire(s,[130,281]),null);
 assert.ok(Relay.valid(Relay.create(5,305,0),5,0,10));
});
function recover(i,kind){
 const s=create(56,281);const p=s.p[i];s.owner=-1;
 Object.assign(s.ball,{last:1-i,mode:'free',x:p.x,y:p.y,z:71,age:19,[kind]:true});
 const old=s.serial;
 step(s);
 assert.equal(s.owner,i);assert.ok(p.secure);assert.equal(p.buffer,null);
 return {s,p,old}
}
test('loose catches, blocks and rebounds consume old taps but keep the stick live',()=>{
 for(const i of [0,1])for(const kind of ['loose','blocked','rimHit']){
  const {s,p,old}=recover(i,kind),x=p.x;
  const play=input=>step(s,...(i?[{},input]:[input,{}]));
  for(let t=0;t<20;t++)play({shoot:true,x:i?1:-1,tap:t===2?63:0});
  assert.ok(Math.abs(x-p.x)>10);assert.equal(p.act,null);assert.equal(s.owner,i);
  play({});play(RoomSync.control({tap:1,shoot:true,serial:old}));play({});
  assert.equal(p.act,null);assert.equal(s.stats[i].shots,0);
  play({shoot:true,serial:s.serial});assert.equal(p.act.kind,'shot');
 }
});
test('stamina ceiling is personal, persists through checks, and slows recovery without stopping play',()=>{
 const s=create(56,130),p=s.p[0];
 for(let t=0;t<78;t++)step(s,{x:t%40<20?-1:1,sprint:true});
 const limit=p.limit;assert.ok(limit<99&&limit>90);assert.equal(s.p[1].limit,100);
 s.shotClock=1;step(s);assert.equal(s.phase,'turn');
 for(let t=0;t<65;t++)step(s);assert.equal(p.limit,limit);assert.ok(p.stamina<=limit);
 const rate=cap=>{
  const g=create(56,130),a=g.p[0];a.stamina=6;a.limit=cap;
  for(let t=0;t<25;t++)step(g,{x:-1});
  return a.stamina
 };
 assert.ok(rate(100)>rate(56)*1.5);assert.ok(rate(56)>10);
 assert.equal(create(56,130).p[0].limit,100);
 p.limit=101;assert.equal(wire(s),null)
});
test('an airborne shot may beat the horn, an air ball must not reset possession',()=>{
 for(const dx of [0,120]){
  const s=create(56,130);s.owner=-1;s.shotClock=1;
  Object.assign(s.ball,{mode:'flight',x:Court.rim[0]+dx,y:0,z:Court.height+13,vz:-6,life:6,attempt:true});
  step(s);assert.equal(s.shotClock,0);assert.equal(s.phase,'play');
  for(let t=0;t<10&&s.phase==='play';t++)step(s);
  assert.equal(s.phase,dx?'turn':'score');
  if(dx)assert.equal(s.stats[0].loss,1);else assert.equal(s.score[0],2);
 }
});

test('both signature showcases use actual court outcomes for every edition',()=>{
 for(const p of Cards)for(const defense of [false,true]){
  const show=Showcase.sequence(p.id,defense);
  let action;
  do{action=show.tick()}while(!action.outcome&&show.game.frame<190);
  assert.ok(action.skill>=0&&action.outcome,p.title+' '+(defense?'defense':'attack'));
 }
});
test('named tendencies change play for the same input, including a peak mirror',()=>{
 const s=create(40,40);const [p,q]=s.p;p.x=Court.rim[0]-330;q.x=p.x+195;q.y=p.y;
 const off=Hoops.contact(s,0);q.guard=true;assert.ok(Hoops.contact(s,0)>off);
 const d=create(56,130);d.p[0].x=Court.rim[0]-630;d.p[1].y=200;
 const long=Hoops.rating(d,d.p[0],{planted:true});d.score=[10,10];
 assert.ok(Hoops.rating(d,d.p[0],{planted:true}).accuracy>long.accuracy);
 const catchShot=create(130,281);catchShot.score=[10,10];step(catchShot,{shoot:true});
 const setShot=create(130,281);setShot.p[0].fresh=0;step(setShot,{shoot:true});
 assert.ok(catchShot.p[0].act.center<setShot.p[0].act.center);
});

test('all 153 awakened cards have a second route that plays and scores with real inputs',()=>{
 const styles=new Set(),peaks=Cards.filter(p=>p.chain);
 assert.equal(peaks.length,153);
 for(const peak of peaks){
  const route=peak.chain,show=Showcase.sequence(peak.id,false,true);
  assert.ok(!Cards[peak.source??(peak.id-10)].chain);
  assert.notEqual(route.style,peak.off.style);
  let result,e;
  do{
   result=show.tick();
   e=e||show.game.events.find(ev=>ev.type==='special'&&ev.chain);
  }while(!result.outcome&&show.game.frame<190);
  assert.equal(e?.tag,route.label,peak.title);
  assert.equal(show.game.score[0],route.spot===0?3:2,peak.title);
  assert.equal(show.game.p[0].chain,0);
  styles.add(route.style)
 }
 assert.equal(styles.size,14)
});
test('a cross arms only a peak player for 90 ticks, and the shared cooldown survives room sync',()=>{
 for(const [pick,wait] of [[13,20],[164,20],[164,92],[10,20],[11,20]]){
  const s=create(pick,14),[p,q]=s.p;
  p.x=Court.rim[0]-420;p.y=0;q.x=p.x-520;q.y=100;
  step(s,{burst:true});
  assert.equal(p.chain,pick===13?0:90);
  assert.equal(wire(s)?.p[0].chain,p.chain);
  for(let t=0;t<wait;t++)step(s);
  const use=pick!==13&&wait<90;
  assert.equal(Hoops.attackMove(p).style,(use?Cards[pick].chain:Cards[pick].off).style);
  step(s,{skill:true});
  assert.equal(s.events.find(e=>e.type==='special')?.chain,use);
  assert.equal(p.chain,0);assert.equal(p.cd[3],Cards[pick].off.cd*60);
  assert.equal(wire(s)?.p[0].cd[3],p.cd[3])
 }
 const s=create(0,1);s.p[0].chain=1;assert.equal(wire(s),null)
});
test('open power finishes respect player, direction, lane, stamina and side',()=>{
 for(const side of [0,1]){
  const f=side?-1:1;
  for(const setup of ['open','back','weak','tired','wall','post','deep']){
   const id=setup==='weak'?13:15;
   const s=create(side?14:id,side?id:14,{first:side}),p=s.p[side],q=s.p[1-side];
   p.x=Court.rim[side]-(setup==='deep'?174:103)*f;p.y=0;q.y=0;q.x=p.x-370*f;
   if(setup==='wall'){q.x=p.x+70*f;q.guard=true;q.stance=20}
   if(setup==='tired')p.stamina=22;
   if(setup==='post')p.post=32;
   const inp={shoot:true,x:setup==='back'?-f:0},guard={burst:setup==='wall'};
   assert.equal(Hoops.standingDunk(s,p,inp.x),setup==='open',setup+' '+side);
   step(s,...(side?[guard,inp]:[inp,guard]));
   assert.equal(p.act?.kind,setup==='open'?'dunk':'shot',setup+' '+side)
  }
 }
});
test('an offensive rebound needs an explicit tip request; body contact still changes outcomes',()=>{
 function sample(crowd,press=true,last=0){
  let slams=0,makes=0;
  for(let n=0;n<128;n++){
   const s=create(86,14,{seed:Math.imul(n+1,2654435761)>>>0}),[p,q]=s.p;
   p.x=Court.rim[0]-103;p.y=0;q.x=p.x+[-400,65,83][crowd];q.y=[0,58,0][crowd];
   s.owner=-1;
   Object.assign(s.ball,{x:p.x,y:0,z:116,vz:-1,mode:'free',age:14,last,rimHit:true,attempt:true});
   for(let t=0;t<85;t++){
    step(s,{rush:press&&t===0},{burst:crowd===2});
    if(s.events.some(e=>e.type==='takeoff'))slams++;
    if(s.stats[0].made||s.stats[0].dunkMisses||s.owner===1)break;
   }
   makes+=s.stats[0].dunks
  }
  return {slams,makes}
 }
 const [free,light,guarded]=[0,1,2].map(c=>sample(c));
 assert.equal(free.slams,128);
 assert.ok(free.makes>117&&light.makes>94&&free.makes>light.makes);
 assert.ok(guarded.makes>50&&guarded.makes<light.makes-9);
 assert.equal(sample(0,false).slams,0);assert.equal(sample(0,true,1).slams,0)
});

test('picking up a loose ball starts at its real position, follows the hand and preserves movement',()=>{
 for(const i of [0,1]){
  const s=create(0,15,{first:i}),p=s.p[i],q=s.p[1-i],f=i?-1:1;
  p.x=980;p.y=0;q.x=980+f*355;
  s.owner=-1;
  const x=p.x+40*f;
  Object.assign(s.ball,{last:1-i,mode:'free',x,y:0,z:37,age:17,blocked:true});
  const run=()=>step(s,...(i?[{},{x:f,shoot:true}]:[{x:f,shoot:true},{}]));
  // The catch itself has no shot input. Holding immediately after it cannot launch a shot.
  step(s);
  assert.equal(s.owner,i);assert.ok(Math.abs(s.ball.x-x)<.01);assert.ok(s.ball.z<38);
  for(let n=0;n<15;n++){
   const prior={...s.ball};run();
   assert.ok(Math.hypot(s.ball.x-prior.x,s.ball.z-prior.z)<29);
   assert.equal(s.stats[i].shots,0);
   const remote=wire(s);
   assert.equal(Motion.held(remote.p[i],remote.frame).x,s.ball.x)
  }
  assert.ok((p.x-980)*f>40)
 }
});

test('a drive that flows into a dunk keeps the last live dribble as the gather origin',()=>{
 for(const first of [0,1]){
  const s=create(0,0,{first}),p=s.p[first],q=s.p[1-first],dir=first?-1:1;
  p.x=Court.rim[first]-dir*230;p.y=0;q.x=p.x-dir*315;
  for(let t=0;t<25&&p.act?.kind!=='dunk';t++){
   const b={...s.ball},input={rush:t===0};
   step(s,...(first?[{},input]:[input,{}]));
   if(p.act?.kind==='dunk'){
    assert.equal(p.act.t,0);assert.ok(wire(s));
    assert.ok(Math.hypot(b.x-s.ball.x,b.z-s.ball.z)<1)
   }
  }
  assert.equal(p.act?.kind,'dunk')
 }
});
