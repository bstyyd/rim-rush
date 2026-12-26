// Measure actual possessions and both baskets. Use spread-out seeds: consecutive
// low xorshift seeds give a biased sample for the first shot of a new game.
const test=require('node:test'),assert=require('node:assert/strict');
for(const key of ['players','motion','signatures','hoops','ai'])require('../src/'+key);
const H=Hoops,C=Court;
function setup(id,def,n,range,dx){
 const side=n%2,f=1-2*side,seed=Math.imul(2654435761,n+9001)>>>0;
 const s=H.create(...(side?[def,id]:[id,def]),{first:side,seed});
 const p=s.p[side],q=s.p[1-side];
 p.x=C.rim[side]-f*range;q.x=p.x+f*dx;p.y=q.y=0;p.fresh=p.shield=p.burst=0;
 const step=(a={},b={})=>H.step(s,...(side?[b,a]:[a,b]));
 return {s,p,q,step,f}
}
function shotRate({id=13,def=35,range=515,dx=340,mode='',tap=false,offset=0}={},count=400){
 let made=0;
 for(let n=0;n<count;n++){
  const {s,p,q,step}=setup(id,def,n,range,dx);
  if(mode==='run')p.drive=1;
  if(mode==='post')p.post=146;
  if(mode==='tired')p.stamina=7;
  if(mode==='hot')p.hot=280;
  const key=mode==='hot'?'skill':'shoot';
  for(let t=0;t<170;t++){
   const hold=!t||(!tap&&p.act?.kind==='shot'&&!p.act.released&&p.act.t<p.act.center+offset-1);
   step({[key]:hold},{burst:dx<146});
   if(s.stats[p.side].made){made++;break}
   if(s.ball.mode==='free'||s.owner===q.side)break
  }
  assert.equal(s.stats[p.side].shots,1);assert.equal(s.stats[p.side].attempts3,Number(range>=C.line))
 }
 return made/count
}
function stealRate(mode,count=600){
 let lost=0;
 for(let n=0;n<count;n++){
  const {s,p,q,step,f}=setup(1,35,n,490,(mode==='rear'?-1:1)*(75+n%7*10));
  p.drib=(n%31)/31;
  if(mode==='post')p.post=147;
  if(mode==='exposed')p.exposed=30;
  for(let t=0;t<32;t++){
   step({x:mode==='run'?f:0,sprint:mode==='run',burst:mode==='escape'&&t===3},
    {[mode==='skill'?'skill':'rush']:t===0});
   if(s.owner!==p.side){lost++;break}
  }
 }
 return lost/count
}
function recover(id,gap,sprint){
 const {p,q,step,f}=setup(13,id,0,571,-gap);
 for(let t=0;t<40;t++)step({x:f,sprint:true},{x:f,sprint});
 return Math.round((p.x-q.x)*f)
}
function backdown(id,def){
 const {p,step,f}=setup(id,def,0,327,84);
 const x=p.x;
 for(let t=0;t<46;t++)step({post:!t,x:f},{burst:true});
 return Math.round((p.x-x)*f)
}

test('A green three rewards spacing and timing. Deep, moving, hot and contested releases still miss',()=>{
 const open=shotRate(),guard=shotRate({dx:94}),run=shotRate({mode:'run'});
 const deep=shotRate({range:781}),tap=shotRate({tap:true}),hot=shotRate({mode:'hot',dx:89});
 assert.ok(open>.58&&open<.79&&tap>.28&&tap<open-.18);
 assert.ok(guard>.04&&guard<.29&&hot<.37);
 assert.ok(deep<open*.62&&run>guard&&run<open*.8);
 assert.ok(shotRate({mode:'tired'})<open-.12);
 assert.ok(shotRate({id:15})<open*.26);
 assert.ok(shotRate({offset:5})>shotRate({offset:8}));
 for(const u of Players){
  const {p,s}=setup(u.id,13,0,510,290);p.hot=369;
  const r=H.rating(s,p,{special:true,style:u.off.style});
  assert.ok(r.accuracy<=.75&&r.assisted<=.42,u.title)
 }
});
test('An immediate dribble cancel into a three is a moving shot. Waiting for the plant restores balance',()=>{
 for(const n of [0,1])for(const wait of [0,21]){
  const {p,step,f}=setup(1,13,n,546,205);
  step({burst:true,x:-f});
  for(let i=1;i<9+wait;i++)step();
  step({shoot:true});
  assert.equal(p.act.kind,'shot');assert.equal(p.act.planted,!!wait)
 }
});
test('Size changes hooks and low post resistance. A prepared big can still stop a center',()=>{
 const hook=def=>shotRate({id:15,def,mode:'post',range:151,dx:84,tap:true});
 const small=hook(13),big=hook(14);
 assert.ok(small>big+.24&&small<.86&&big>.09);
 assert.ok(backdown(15,13)>backdown(15,14)+48);
 assert.ok(backdown(24,35)>backdown(13,35)+23);
 assert.ok(shotRate({id:13,def:14,range:151,dx:84})<.5)
});
test('Bad reaches rarely take the ball. Facing the dribble and reading a sprint still pay',()=>{
 const idle=stealRate('idle'),skill=stealRate('skill'),run=stealRate('run');
 assert.ok(idle>.02&&idle<.12&&idle<skill&&skill<.21);
 assert.ok(run>idle&&run<.255&&stealRate('exposed')>idle);
 assert.ok(stealRate('rear')<idle&&stealRate('post')<idle);
 assert.equal(stealRate('escape'),0)
});
test('Holding guard with a late reaction cuts towards the paint, costs energy and accepts steering',()=>{
 for(const side of [0,1]){
  const {p,q,step,f}=setup(0,1,side,580,-96);q.y=78;
  for(let t=0;t<16;t++)step({x:f,sprint:true});
  const behind=(p.x-q.x)*f;
  for(let t=0;t<29;t++)step({x:f,sprint:true},{burst:true});
  assert.ok((p.x-q.x)*f<behind-35&&q.stamina<95&&q.chase&&q.guard);
  step({x:f},{x:-f,burst:true});assert.ok(q.vx*f<0);
  q.stamina=14;step({x:f},{burst:true});assert.ok(!q.sprinting)
 }
 assert.ok(recover(14,148,true)<recover(14,148,false)-64)
});
test('Ordinary button timing works against the CPU. One-button defense also matters after a reaction delay',()=>{
 // First possession against every form twice. No prediction or frame-perfect
 // defense. Wait 14–26 ticks, then tap or hold; vary the release by ±6 ticks.
 function score(level,kind){
  const defending=kind==='guard'||kind==='watch';
  let makes=0;
  for(let n=0;n<78;n++){
   const s=H.create(defending?n%2:13,(17*n+4)%39,{seed:Math.imul(2654435761,n+9001)>>>0,first:+defending});
   const p=s.p[0],i=+defending;
   for(let t=0;t<610;t++){
    const late=t>=14+n%13;
    const input=defending?{burst:late&&kind==='guard'}:
     {shoot:late&&(!p.act||kind==='aim'&&p.act.t<p.act.center+n%13-7)};
    H.step(s,input,CPU.cpu(s,1,level));
    if(s.stats[i].made||s.owner===1-i||s.ball.mode==='free'||s.phase!=='play')break
   }
   makes+=s.stats[i].made
  }
  return makes
 }
 for(const level of [0,1]){
  const guard=score(level,'guard'),watch=score(level,'watch'),tap=score(level,'tap'),aim=score(level,'aim');
  assert.ok(guard>7&&guard<watch-9&&tap>=10&&tap<aim&&aim<50,JSON.stringify({level,guard,watch,tap,aim}))
 }
});

test('Planted defense changes a jumper without a swat. Jumping needs the right angle and timing',()=>{
 const open=shotRate({id:1,range:315},180),guard=shotRate({id:1,range:315,dx:95},180);
 assert.ok(guard<open-.1&&guard>.5);
 for(const def of [1,6,35]){
  let blocks=0;
  for(let n=0;n<120;n++){
   const {s,p,q,step}=setup(1,def,n,310,68+22*(n%6));
   for(let t=0;t<55;t++){
    step({shoot:t===0||p.act?.kind==='shot'&&p.act.t<p.act.center-1},{shoot:t===5+n%20})
   }
   blocks+=s.stats[q.side].blocks
  }
  assert.ok(blocks>=6&&blocks<45,JSON.stringify({def,blocks}))
 }
});

test('a set wing defender closes the direct lane; aiming for the open hip still works',()=>{
 function passes(id,steer,def=35){
  let count=0;
  for(let n=0;n<120;n++){
   const {p,q,step,f}=setup(id,def,n,427,75+n%10*9);
   q.y=Math.floor(n/10)*6-33;q.guard=true;q.stance=20;
   const y=steer?-Math.sign(q.y):0;
   for(let t=0;t<22;t++)step({burst:!t,x:f,y},{burst:true});
   if((p.x-q.x)*f>5)count++
  }
  return count
 }
 const straight=passes(1,false);
 assert.ok(straight>0&&straight<60);
 assert.ok(passes(1,true)>straight+12);
 assert.ok(passes(1,false,13)>straight+15);
 assert.ok(passes(16,true)>passes(15,true)+24)
});
test('midrange timing has some variance, while open threes reward a planted shooter',()=>{
 const clean=shotRate({id:1,range:315}),tap=shotRate({id:1,range:315,tap:true});
 assert.ok(clean<.97&&clean>.82&&tap<.8&&tap>.62);
 assert.ok(shotRate({id:13,range:515,tap:true})>.42);
 assert.ok(shotRate({id:13,range:515,offset:4})>.66)
});

test('a set defender in the takeoff lane forces a contested finish on either side of the old distance cutoff',()=>{
 for(const side of [0,1])for(const dx of [119,127,128,129,130,136,145,151]){
  for(const angle of [0,65]){
   const {p,q,step}=setup(0,15,side,150,dx);
   q.guard=true;q.stance=20;q.y=angle;
   step({rush:true},{burst:true});
   assert.equal(p.act?.kind,angle?'dunk':'shot',JSON.stringify({side,dx,angle}))
  }
  const {p,q,step}=setup(0,15,side,150,dx);
  step({rush:true});
  assert.equal(p.act?.kind,'dunk');assert.ok(!q.guard)
 }
});

test('bracing early buys time before a full stance. The unguarded shoulder remains the better route',()=>{
 const beat=(stance,aim)=>{
  let count=0;
  for(let n=0;n<120;n++){
   const {p,q,step,f}=setup(1,35,n,427,75+n%10*9);
   q.y=Math.floor(n/10)*6-33;q.guard=!!stance;q.stance=stance;
   const y=-aim*Math.sign(q.y);
   for(let t=0;t<22;t++)step({burst:t===0,x:f,y},{burst:true});
   if((p.x-q.x)*f>5)count++
  }
  return count
 };
 const late=beat(2,0),braced=beat(4,0),set=beat(10,0),outside=beat(4,1),into=beat(4,-1);
 assert.ok(set<braced&&braced<late&&outside>braced+15&&into<braced,{late,braced,set,outside,into})
});
