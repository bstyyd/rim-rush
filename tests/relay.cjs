const test=require('node:test'),assert=require('node:assert/strict');
for(const n of ['players','motion','signatures','hoops','ai','input','sync','relay'])require('../src/'+n);
const H=Hoops,R=Relay,C=Court,P=Players;

function full(size){
 const b=R.create(size,0,0);
 for(let i=1;i<size*2;i++)assert.ok(R.join(b,i));
 assert.ok(!R.join(b,17));assert.ok(!R.open(b));return b
}
function vote(b){
 for(const p of R.people(b))if(p.id){
  assert.ok(R.command(b,p.id,{t:'ready',pick:p.pick,epoch:b.epoch,slot:R.locate(b,p.id),value:true}))
 }
}
for(const n of [3,5]){
 test(n+' per team: seats, stale readiness, winner stays, non-host first, all rounds and a rematch',()=>{
  const b=full(n);
  const valid=()=>assert.ok(R.valid(JSON.parse(JSON.stringify(b)),n,0,9));
  assert.ok(R.command(b,0,{t:'seat',to:1}));
  assert.equal(R.locate(b,0),0);
  assert.ok(R.command(b,1,{t:'seat',to:0}));
  assert.equal(R.locate(b,0),1);valid();
  assert.equal(R.command(b,1,{t:'pick',id:0,pick:11}),true);
  assert.equal(b.slots[0].pick,11);assert.equal(b.slots[1].pick,0);
  vote(b);assert.ok(R.canStart(b));
  assert.ok(R.change(b,{map:2,rules:{target:17,timed:false},fill:false}));
  assert.ok(!R.command(b,1,{t:'ready',epoch:0,slot:0,pick:11,value:true}));
  assert.ok(!R.open(b));vote(b);assert.ok(R.open(b));
  for(let i=0;i<2*n-1;i++){
   const list=R.pair(b),win=i%2;
   assert.ok(R.prepare(b,11233+i));valid();
   const token=R.token(b);assert.equal(R.token(structuredClone(b)),token);
   assert.notEqual(R.token({...b,seed:103}),token);
   assert.ok(R.start(b));assert.ok(!R.command(b,2,{t:'pick',pick:22}));
   assert.ok(!R.result(b,1,[11,11]));assert.ok(!R.result(b,0,[1,2]));
   assert.ok(R.result(b,win,win?[12,17]:[18,15]));
   assert.ok(!R.result(b,win,[18,15]));valid();
   assert.equal(R.active(b,win),list[win]);assert.ok(list[1-win].out);
   assert.equal(b.first,1-win);assert.equal(b.history.length,i+1)
  }
  assert.equal(b.phase,'done');assert.equal(b.champ,0);
  assert.ok(R.rematch(b));valid();assert.equal(b.game,2*n-1);
  assert.equal(b.history.length,0);assert.ok(!R.canStart(b))
 });
 test(n+' per team: opt-in bots, lobby rejoin, bench disconnect and active disconnect',()=>{
  const b=R.create(n,0,1);
  assert.ok(R.join(b,1));assert.ok(R.part(b,1));assert.ok(R.join(b,2));
  assert.ok(R.join(b,3));assert.ok(R.join(b,4));vote(b);assert.ok(!R.canStart(b));
  assert.ok(R.change(b,{map:1,rules:b.rules,fill:true}));vote(b);
  assert.ok(R.open(b));assert.equal(b.slots.filter(u=>u.id<0).length,2*n-4);
  assert.ok(R.prepare(b));assert.ok(R.start(b));assert.ok(!R.join(b,5));
  assert.ok(R.part(b,4));assert.equal(b.phase,'playing');
  assert.ok(R.part(b,2,[2,4]));assert.equal(b.history[0].win,0);assert.ok(b.history[0].forfeit);
  assert.ok(R.active(b,1).id<0);assert.equal(b.phase,'between');
  while(b.phase!=='done'){
   assert.ok(R.prepare(b));assert.ok(R.start(b));assert.ok(R.result(b,0,[6,4]))
  }
  assert.ok(R.rematch(b));assert.equal(R.people(b).length,2);assert.ok(R.join(b,5))
 })
}
test('Red-side guest prediction and confirmed state use the same inputs and official score',()=>{
 const s=H.create(13,35,{target:7}),link=new RoomSync.Guest(10,[13,35],0,0),host=new RoomSync.Host(10,0);
 const snap=t=>({t:'world',tick:t,session:10,s:RoomSync.packState(s),cd:0,host:{},ack:host.ack,fx:[]});
 assert.ok(link.receive(snap(1),1));
 const msg=link.input({x:-1,sprint:true});link.advance(msg.data);
 assert.ok(link.view().p[0].x<s.p[0].x);
 assert.equal(link.view().p[1].x,s.p[1].x);assert.ok(host.receive(msg,2));
 H.step(s,host.next(2),{});
 const view=link.receive(snap(2),3).s;
 assert.equal(view.p[0].x,s.p[0].x);assert.deepEqual(view.score,s.score);
 assert.equal(link.receive({...snap(3),session:9},4),null)
});

test('custom sides retain the queue and never silently remove a human',()=>{
 const b=R.create(2,3,1);
 const change=opts=>R.change(b,{map:b.map,rules:b.rules,fill:b.fill,...opts});
 assert.ok(change({limits:[4,2]}));
 for(let i=1;i<6;i++)assert.ok(R.join(b,i));
 assert.equal(R.locate(b,5),6);
 assert.equal(R.join(b,6),false);
 const orig=JSON.stringify(b);
 for(const limits of [[0,3],[6,1],[1,4],[3,2],[1.5,2]]){
  assert.equal(change({limits}),false);assert.equal(JSON.stringify(b),orig)
 }
 assert.equal(R.command(b,3,{t:'seat',to:5}),false);
 assert.ok(R.part(b,2));assert.ok(change({limits:[3,2]}));
 assert.deepEqual(b.slots.map(v=>v?.id),[0,1,4,3,5,undefined]);
 assert.ok(R.valid(b,5,4,9));vote(b);assert.ok(R.open(b));assert.ok(R.prepare(b));
 assert.ok(R.valid(b,5,1,9));
 assert.ok(R.start(b));assert.equal(R.result(b,0,[11,10]),false);
 assert.ok(R.result(b,1,[115,117]));assert.ok(R.valid(b,5,1,9));
 assert.equal(R.left(b,0),2)
});
test('reserved CPU seats, individual choices and host draw survive a custom rematch',()=>{
 const b=R.create(2,0,1);
 const change=opts=>R.change(b,{map:1,rules:b.rules,fill:b.fill,...opts});
 assert.ok(change({limits:[2,1]}));
 assert.ok(change({bot:{i:1,pick:10}}));assert.ok(R.join(b,1));assert.equal(R.locate(b,1),2);
 assert.equal(R.command(b,1,{t:'seat',to:1}),false);
 assert.ok(R.command(b,1,{t:'pick',pick:7}));
 vote(b);assert.ok(R.open(b));assert.equal(R.pair(b)[1].pick,10);
 const finish=()=>{assert.ok(R.prepare(b));assert.ok(R.start(b));assert.ok(R.result(b,0,[5,2]));assert.ok(R.rematch(b))};
 finish();assert.equal(b.bots[1],10);assert.ok(change({random:true}));
 const ids=b.deal.filter(Number.isInteger);
 assert.equal(new Set(ids.map(R.identity)).size,3);assert.ok(R.valid(b,5,0,9));
 assert.equal(R.command(b,1,{t:'pick',pick:22}),false);
 assert.equal(change({bot:{i:1,pick:12}}),false);
 vote(b);assert.ok(R.open(b));assert.deepEqual(b.slots.slice(0,3).map(v=>v.pick),ids);
 finish();assert.ok(change({random:false}));assert.equal(R.at(b,2),7);assert.equal(R.at(b,1),10)
});
test('spectator playback spreads snapshots over ticks with jitter, then catches up after sleep',()=>{
 const s=H.create(1,0),host=new RoomSync.Host(1,0),link=new RoomSync.Spectator(1,[1,0],0);
 const pending=[],seen=[];let last=-1,smooth=0;
 for(let t=1;t<=150;t++){
  H.step(s,{x:-.22});
  const m=host.frame(s,0,{});
  if(m&&t%6===0){
   m.fx=[{type:'special',side:0,x:0,y:0,z:0,serial:t}];
   pending.push([t+(t%24===0?2:0),m])
  }
  while(pending.length&&pending[0][0]<=t)link.receive(pending.shift()[1],t*1000/60);
  const v=link.watch(t*1000/60);
  if(!v)continue;
  const frame=v.s.frame+(v.to?v.k*(v.to.frame-v.s.frame):0);
  if(frame>last&&v.to&&v.k>0)smooth++;
  assert.ok(frame>=last&&frame<=t);
  last=frame;seen.push(...v.fx.map(e=>e.serial));
 }
 assert.ok(smooth>100,smooth);assert.ok(link.frames.length<5);
 assert.deepEqual(seen,Array.from({length:seen.length},(_,i)=>6*i+6));
 assert.ok(seen.length>=21);
 const fresh={t:'world',session:1,s:RoomSync.packState(s),cd:0,host:{},ack:0,tick:383,fx:[]};
 link.receive(fresh,6400);assert.equal(link.watch(6400).s.frame,s.frame);
 assert.equal(link.receive(fresh,6460),null);
 s.winner=1;s.phase='over';
 assert.equal(link.receive({...fresh,s:RoomSync.packState(s),tick:385},6500).s.winner,1);
 assert.equal(link.pending.length,0)
});

test('team CPU level is a room rule. Identical saves preserve ready votes',()=>{
 const b=full(2),save=level=>R.change(b,{level,map:b.map,fill:b.fill,rules:b.rules});
 assert.equal(b.level,1);vote(b);
 const old=structuredClone(b);
 for(const level of [-1,null,'1',1.4,3]){
  assert.ok(!save(level));
  assert.ok(!R.valid({...b,level},2,1,9))
 }
 assert.ok(save(1));assert.deepEqual(b,old);
 assert.ok(save(0));assert.equal(b.epoch,old.epoch+1);assert.ok(!R.canStart(b));
 assert.ok(!R.command(b,1,{t:'ready',epoch:old.epoch,pick:1,slot:1,value:true}));
 vote(b);assert.ok(R.open(b));assert.ok(R.prepare(b));
 assert.notEqual(R.token(b),R.token({...b,level:2}));
 assert.ok(R.valid(b,2,1,9));assert.ok(R.start(b));assert.ok(!save(2));
 assert.ok(R.result(b,0,[5,2]));assert.ok(R.prepare(b));assert.ok(R.start(b));
 assert.ok(R.result(b,0,[5,2]));assert.ok(R.rematch(b));assert.equal(b.level,0)
});

test('spectator rendering keeps the ball on the hand until release and follows the flight arc',()=>{
 const s=H.create(13,1),r=RoomSync;
 const snapshot=()=>r.readState(r.packState(s),[13,1]);
 for(let i=0;i<12;i++)H.step(s,{x:.2});
 const a=snapshot();for(let i=0;i<6;i++)H.step(s,{x:.2});
 const b=snapshot(),ball={...a.ball};
 const mid=r.playback({s:a,to:b,k:.5});
 assert.equal(mid.visualFrame,15);
 assert.equal(mid.ball.x,Motion.held(mid.p[0],15).x);assert.deepEqual(a.ball,ball);
 let prev=snapshot();
 for(let i=0;i<70&&s.ball.mode==='carry';i++){prev=snapshot();H.step(s,{shoot:i<7})}
 const released=snapshot();
 assert.equal(released.ball.mode,'flight');
 const v=r.playback({s:prev,to:released,k:.85});
 assert.equal(v.owner,0);assert.equal(v.ball.mode,'carry');assert.ok(!v.p[0].act.released);
 for(let i=0;i<3;i++)H.step(s);
 const expected=snapshot();for(let i=0;i<3;i++)H.step(s);
 const arc=r.playback({s:released,to:snapshot(),k:.5});
 for(const key of ['x','y','z','vz'])assert.ok(Math.abs(expected.ball[key]-arc.ball[key])<1e-7,key);
 assert.equal(released.observing,undefined)
});

test('a stalled spectator does not rewind when resuming on the same packet',()=>{
 const s=H.create(),r=RoomSync,link=new r.Spectator(1,[0,1],0);
 for(let i=1;i<=36;i++){
  H.step(s,{y:.2});
  if(i%6===0)link.receive({t:'world',session:1,s:r.packState(s),cd:0,host:{},ack:0,tick:i,fx:[]},i*1000/60);
  link.watch(i*1000/60)
 }
 const shown=link.clock;
 link.watch(1560);assert.ok(link.clock>=shown);
 assert.equal(link.future,null);
 const v=link.watch(1790);
 assert.equal(v.s.frame,36);assert.deepEqual(v.fx,[])
});

test('ordered spectator bursts recover without rewinding or running far behind play',()=>{
 const s=H.create(0,1,{target:99,timed:false}),host=new RoomSync.Host(1,0),bench=new RoomSync.Spectator(1,[0,1],0);
 const q=[],jitter=[1,3,2,0,1,6,10,1,3,2,0,0];
 let last=0,pauses=0,jumps=0,longest=0,run=0,late=0;
 for(let t=1;t<=7200;t++){
  const now=t*1000/60,a=CPU.cpu(s,0,1),b=CPU.cpu(s,1,1);
  H.step(s,a,b);
  const m=host.frame(s,0,a);
  if(m&&(t%6===0||m.fx.length)){
   // An ordered channel holds later packets behind each 250 ms interruption.
   const delay=jitter[Math.floor(t/6)%jitter.length]+(t%450<=20?15:0);
   q.push([t+delay,JSON.parse(JSON.stringify(RoomSync.compact(m)))])
  }
  while(q.length&&q[0][0]<=t)bench.receive(q.shift()[1],now);
  const v=bench.watch(now);
  if(t<=120)continue;
  assert.ok(v);
  const shown=v.s.frame+(v.to?v.k*(v.to.frame-v.s.frame):0);
  assert.ok(shown>=last-1e-5&&shown<=t+1e-5);
  if(last){
   if(shown===last){pauses++;longest=Math.max(longest,++run)}else run=0;
   if(shown-last>2.01)jumps++;
   assert.ok(shown-last<=8)
  }
  late+=t-shown;last=shown
 }
 assert.ok(pauses<140&&longest<=9&&jumps<24,JSON.stringify({pauses,longest,jumps}));
 assert.ok(late/7080<21,'mean playback delay must stay below 350 ms under repeated stalls')
});
