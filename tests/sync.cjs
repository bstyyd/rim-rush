// Round-trip serialization, cross-device grading and reconciliation.
const test=require('node:test'),assert=require('node:assert/strict');
for(const name of ['players','motion','signatures','hoops','ai','input','sync'])require('../src/'+name);
const wire=data=>JSON.parse(JSON.stringify(data));
const {Host,Guest,control}=RoomSync;
const {STEP,Timeline,radial}=Controls;
test('Radial dead zone, granular movement, normalization and short tap edges',()=>{
 assert.deepEqual(radial(.04,.01),{x:0,y:0});
 assert.equal(radial(4,.02).y,0);
 assert.ok(radial(.43,.1).x>.3&&radial(.43,.1).x<.45);
 assert.ok(Math.abs(Math.hypot(...Object.values(radial(4,4)))-1)<1e-9);
 const t=new Timeline();t.button('shoot',true,8);t.button('shoot',false,9.25);
 assert.equal(t.read(5).tap,undefined);
 const hit=t.read(STEP);assert.equal(hit.tap,1);assert.equal(hit.up.shoot,.08);assert.ok(!hit.shoot);
 assert.deepEqual(t.read(2*STEP),{x:0,y:0});
 t.axis(.12,.68,53);t.button('burst',true,57);t.button('skill',true,61);
 const live=t.read(70);assert.ok(live.burst&&live.skill&&live.y>.67);assert.equal(live.tap,10);
 const clean=Controls.hold(live);assert.ok(clean.burst&&clean.skill);assert.equal(clean.tap,undefined);
 t.reset();assert.deepEqual(t.read(200),{x:0,y:0})
});
function oneRelease(rate,holdMs,id,glitch){
 const t=new Timeline(),s=Hoops.create(id,0,{mode:'gym'}),down=31.8;
 t.button('shoot',true,down);t.button('shoot',false,down+holdMs);
 let frame=0,last=0,acc=0;
 while(last<1800){
  let now=++frame*1000/rate;
  if(glitch&&now>=holdMs+down-15&&now<holdMs+down+80)continue;
  acc+=now-last;last=now;
  while(acc>=STEP){
   acc-=STEP;Hoops.step(s,t.read(now-acc));
   if(s.release)return s.release
  }
 }
 throw Error('No release')
}
test('Phone and PC render at 24–240 Hz. Identical time stamps produce the same mark even after a 95 ms stall',()=>{
 for(const id of [0,2,7,13,14,30,38])for(const d of [57,247,Players[id].release*STEP,713]){
  const grade=oneRelease(60,d,id,false);
  for(const rate of [24,30,50,60,72,90,120,144,165,240])for(const skip of [false,true]){
   assert.deepEqual(oneRelease(rate,d,id,skip),grade,rate+'Hz, '+id+' / '+d)
  }
 }
});
test('Wire protocol bounds data, drops invalid positions and stale sessions, preserves quick presses',()=>{
 assert.deepEqual(control({x:6,y:NaN,shoot:'true',up:{skill:-99},heat:1,tap:999}),{x:1,y:0});
 const s=Hoops.create(0,1),h=new Host(2,0),g=new Guest(2,[0,1],0);
 const a=g.input({shoot:true,tap:1}),b=g.input({up:{shoot:1}});
 assert.ok(!h.receive({...a,session:3},1));assert.ok(h.receive(a,2));
 assert.ok(!h.receive(a,3));assert.ok(h.receive(b,3));
 h.receive(g.input({x:1}),4);
 const used=h.next(12);assert.equal(used.tap,1);assert.equal(used.up.shoot,1);assert.equal(h.ack,2);
 assert.equal(h.next(18).x,1);assert.deepEqual(h.next(420),{});
 h.frame(s,55,{});h.frame(s,54,{});const snap=wire(h.frame(s,53,{}));
 for(const wrong of [
  m=>{m.s.p[0][0][0]=37},m=>{m.s.ball.z=null},m=>{m.s.score=[0,6000]},m=>{m.s.stats[0][0]='wrong'},
  m=>{m.s.ball.last=2},m=>{m.s.p[0][1].push(55)},m=>{m.fx=[{type:'bad'}]},m=>{m.s.mode='other';m.session=0},
  m=>{m.s.p[1][2]={kind:'shot'}},m=>{m.s.winner=2},m=>{m.cd=120},m=>{m.ack=6700}
 ]){
  const dirty=wire(snap);wrong(dirty);assert.equal(g.receive(dirty,10),null)
 }
 assert.ok(g.receive(wire(snap),12));assert.equal(g.receive(snap,13),null)
});
test('Queued control replay hides round trip, converges and never displays a predicted score',()=>{
 const s=Hoops.create(0,2,{first:1}),g=new Guest(2,[0,2],0),h=new Host(2,0);
 const inputs=[],worlds=[];
 let beforeAck=false,measured=null,confirmed=false,scoreLag=false;
 for(let tick=1;tick<=279;tick++){
  const now=tick*STEP;
  const data=tick>=11&&tick<19?{x:1}:tick===31?{tap:1,shoot:true}:tick>31&&tick<31+Players[2].release?
   {shoot:true}:tick===31+Players[2].release?{up:{shoot:Players[2].release+.25}}:{};
  inputs.push({when:tick+6,packet:wire(g.input(data,false))});g.advance(data);
  if(tick===13)beforeAck=g.view().p[1].x>s.p[1].x+2;
  if(inputs[0]?.when<=tick)h.receive(inputs.shift().packet,now);
  Hoops.step(s,{},h.next(now));const msg=h.frame(s,0,{});
  if(msg)worlds.push({when:tick+5,packet:wire(msg)});
  if(worlds[0]?.when<=tick){
   const frame=g.receive(worlds.shift().packet,now);
   assert.ok(frame);
   if(g.origin.release&&!confirmed){confirmed=true;assert.deepEqual(g.origin.release,measured)}
  }
  if(s.release)measured=s.release;
  if(g.origin){
   if(g.future.score[1]>g.origin.score[1])scoreLag=true;
   assert.deepEqual(g.view().score,g.origin.score)
  }
 }
 assert.ok(beforeAck&&scoreLag&&confirmed);
 assert.equal(measured.delta,.25);assert.equal(measured.mark,'完美');
 assert.deepEqual(g.view().score,s.score);
 assert.equal(g.view().p[1].x,s.p[1].x)
});
test('39 real matches, every serialized world and final stat across a jittering reliable channel',()=>{
 let total=0,maxPacket=0,confirmed=0;
 for(let i=0;i<39;i++){
  const ids=[i,(i+19)%39],s=Hoops.create(...ids,{first:i%2,seed:678+14433*i});
  const g=new Guest(1,ids,0),h=new Host(1,0),inbound=[],outbound=[];
  let next=0,delivered=0;
  const collect=t=>{
   while(outbound.length&&outbound[0].at<=t){
    const value=g.receive(outbound.shift().packet,t*STEP);
    assert.ok(value,'valid snapshot for '+i+' at '+t);
    delivered+=value.fx.filter(e=>e.type==='basket').length
   }
  };
  while(s.winner===null&&s.frame<16500){
   const a=CPU.cpu(s,0,1),b=CPU.cpu(s,1,1),t=s.frame;
   const lag=1+t%7+(i%3);
   const m=g.sample(b,false);g.advance(b);
   if(m)inbound.push({packet:wire(m),at:t+lag});
   while(inbound.length&&inbound[0].at<=t)h.receive(inbound.shift().packet,t*STEP);
   Hoops.step(s,a,h.next(t*STEP));
   const message=h.frame(s,0,a);
   if(message){
    const json=JSON.stringify(RoomSync.compact(message));
    maxPacket=Math.max(maxPacket,Buffer.byteLength(json));
    next=Math.max(t+1+lag,next);
    outbound.push({packet:JSON.parse(json),at:next});total++
   }
   collect(t)
  }
  collect(s.frame+50);
  const final=g.view();
  assert.notEqual(final.winner,null);assert.equal(final.winner,s.winner);
  assert.equal(final.frame,s.frame);assert.deepEqual(final.score,s.score);assert.deepEqual(final.stats,s.stats);
  assert.equal(delivered,s.stats[0].made+s.stats[1].made);confirmed++
 }
 assert.ok(maxPacket<8192);assert.equal(confirmed,39);assert.ok(total>10000)
});

test('Stable input refreshes keep pace without duplicating motion or delaying releases',()=>{
 const s=Hoops.create(0,1),g=new Guest(2,[0,1],0),h=new Host(2,0);
 const counts=[0,0];
 for(let i=0;i<120;i++){
  const now=i*STEP,x=i<60?1:0,packet=g.sample({x,y:0},false);
  if(packet){counts[+!x]++;assert.ok(h.receive(wire(packet),now))}
  const held=h.next(now);
  assert.equal(held.x,x);
  Hoops.step(s,{},held);
  const m=h.frame(s,0,{});
  if(m){
   assert.ok(g.receive(wire(m),now));
   assert.equal(g.future.frame,s.frame);
   assert.equal(g.pending.length,0)
  }
 }
 assert.deepEqual(counts,[20,10]);
 for(const data of [{x:-1},{x:-1,sprint:true},{tap:1,shoot:true},{up:{shoot:1.25}},{tap:1,up:{shoot:0}}]){
  const packet=g.sample(data,false);
  assert.deepEqual(wire(packet).data,{...data,serial:g.origin.serial})
 }
 assert.ok(g.sample({},true));assert.equal(g.sample({},true),null);assert.ok(g.sample({},false))
});
test('Coalescing a delayed burst retains the initial quick-tap edges',()=>{
 const g=new Guest(9,[0,1],0),h=new Host(9,0);
 for(let i=0;i<35;i++)h.receive(g.input(!i?{tap:1,up:{shoot:.5}}:{x:1}),10);
 assert.equal(h.queue.length,30);
 const v=h.next(30);
 assert.equal(v.tap,1);assert.equal(v.up.shoot,.5);assert.equal(v.x,1);
 assert.equal(h.next(40).tap,undefined)
});

test('compact snapshots survive skipped packets and preserve every gameplay value',()=>{
 const s=Hoops.create(0,1,{target:99,timed:false}),h=new Host(1,0),g=new Guest(1,[0,1],0);
 let bytes=0,raw=0,n=0;
 for(let i=1;i<=2400;i++){
  const input=CPU.cpu(s,0,1);
  Hoops.step(s,input,CPU.cpu(s,1,1));
  const m=h.frame(s,0,input);if(!m)continue;
  const packet=wire(RoomSync.compact(m));
  bytes+=Buffer.byteLength(JSON.stringify(packet));raw+=Buffer.byteLength(JSON.stringify(m));
  const restored=RoomSync.expand(packet),reference=wire(m);
  // The unused next-inbound slot is null on the wire before the first check.
  reference.s.next??=null;
  assert.deepEqual(restored,reference);
  if(++n%5===0)continue;
  assert.ok(g.receive(packet,i*STEP));assert.equal(g.origin.frame,i);
  assert.deepEqual(g.origin.stats,s.stats);
  const broken=wire(packet);broken.tick++;broken.s.data[16][0]=Number.MAX_SAFE_INTEGER;
  assert.equal(g.receive(broken,i*STEP+2),null);assert.equal(g.tick,i)
 }
 assert.ok(n>350);assert.ok(bytes<raw*.76,{bytes,raw})
});

test('a burst validates each world and replays pending controls only once per display frame',()=>{
 const s=Hoops.create(),g=new Guest(2,[0,1],0),h=new Host(2,0);
 for(let i=0;i<8;i++)g.input({x:-1},false);
 let runs=0,fx=[];
 const replay=g.advance.bind(g);g.advance=input=>{runs++;replay(input)};
 for(let i=1;i<=18;i++){
  Hoops.step(s,{x:.35});
  const m=h.frame(s,0,{});if(!m)continue;
  m.fx=[{type:'special',side:0,x:0,y:0,z:0,n:i}];fx.push(i);
  const sent=wire(RoomSync.compact(m));
  assert.equal(g.enqueue(sent,299),null);
  assert.equal(g.enqueue(sent,300),null)
 }
 assert.equal(runs,0);
 const shown=g.flush();
 assert.equal(runs,8);assert.equal(g.origin.frame,18);
 assert.deepEqual(shown.fx.map(e=>e.n),fx);assert.equal(g.flush(),null);
 s.winner=0;s.phase='over';const last=h.frame(s,0,{});
 assert.equal(g.enqueue(wire(RoomSync.compact(last)),301).s.winner,0);
 assert.equal(g.flush(),null);assert.equal(runs,8)
});

test('thumb drift is bounded while turns, stops, sprint and exact shot edges transmit immediately',()=>{
 const g=new Guest(2,[0,1],0);
 let count=0;
 for(let i=0;i<90;i++)if(g.sample({x:.9+.01*Math.sin(i),y:.25},false))count++;
 assert.equal(count,30);
 for(const sample of [{x:.9,y:-.001},{x:0,y:0},{x:1,y:0},{x:1,y:0,sprint:true},
  {x:1,y:0,sprint:true,tap:1,shoot:true},{x:1,y:0,sprint:true,up:{shoot:23.42}}]){
  assert.deepEqual(g.sample(sample,false).data,sample)
 }
});

test('painting at display divisors stays even and resumes without catch-up bursts',()=>{
 for(const [screen,target] of [[60,60],[60,30],[90,45],[120,40],[120,60],[120,30],[90,60]]){
  const clock=new Controls.DisplayClock(),ticks=[];
  for(let t=0;t<screen*12;t++){
   if(clock.take(Math.round(t*10000/screen)/10,target))ticks.push(t)
  }
  assert.equal(ticks.length,target*12);
  for(let i=1;i<ticks.length;i++)assert.ok(Math.abs(ticks[i]-ticks[i-1]-screen/target)<1);
  assert.ok(clock.take(14000,target));assert.ok(!clock.take(14002,target));
  assert.ok(clock.take(14004,15));assert.ok(clock.take(14006,target))
 }
});
