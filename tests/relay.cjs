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
