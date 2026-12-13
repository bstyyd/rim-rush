// Fixed 60 Hz court. Possession, the one live ball, and every scoring and contact
// decision belong to this serializable simulation. No renderer or wall clock here.
(() => {
 'use strict';
 const C=Court,M=Motion,P=Players,F=Signatures;
 const {abs,hypot,sign,max,min,round,sin,cos,PI,sqrt}=Math;
 const {clamp,mix,ease,bell,point,direction:dir,distance:dist,value}=M;
 const boundX=x=>clamp(x,66,C.width-66),boundY=y=>clamp(y,-C.depth,C.depth);
 const buttons=['shoot','burst','rush','skill','heat'];
 const held=(n,k)=>(n&(1<<k))!==0;
 const axis=x=>Number.isFinite(x)?clamp(x,-1,1):0;
 const jump=d=>d?.kind==='block'||d?.kind==='board';
 const flying=s=>s.ball.mode==='flight'||s.ball.mode==='roll';
 const {shootingSkills}=F;
 const player=id=>P[Number.isInteger(id)&&P[id]?id:0];
 const rackSpots=[[1210,-220],[1074,-150],[948,0],[1074,150],[1210,220]];
 const gymSpots=[[871,0],[1137,-38],[1245,0],[1345,122],[1210,-218],[800,0]];
 const stat=()=>({points:0,shots:0,made:0,threes:0,attempts3:0,blocks:0,dunks:0,layups:0,steals:0,
  rebounds:0,offensive:0,perfect:0,streak:0,best:0,loss:0,bonus:0});
 const makePlayer=(id,side)=>({
  id:player(id).id,side,x:0,y:0,z:0,vx:0,vy:0,face:dir(side),pose:'idle',act:null,drive:0,
  cycle:side*PI,drib:.025,guard:false,lookUp:false,prev:0,energy:34,hot:0,cd:[0,0,0,0,0],jumpCd:0,
  fresh:0,burst:0,shield:0,stop:0,ace:0,turn:0,retreat:0
 });
 const ball=()=>({mode:'carry',x:0,y:0,z:0,vx:0,vy:0,vz:0,spin:0,last:0,age:0,worth:2,style:'',id:0,tries:0});
 function create(a=0,b=1,options={}){
  const mode=['duel','gym','rack'].includes(options.mode)?options.mode:'duel';
  const s={mode,p:[makePlayer(a,0),makePlayer(b,1)],ball:ball(),owner:0,attack:0,shotClock:C.clock,
   phase:'play',wait:0,frame:0,period:0,time:mode==='rack'?C.rackTime:C.match,
   serial:0,score:[0,0],stats:[stat(),stat()],winner:null,extra:false,events:[],last:null,release:null,
   gym:{spot:0,partner:0,free:true,guide:false},rack:{index:0,marks:[]},seed:(options.seed||3741765)>>>0};
  if(mode==='gym')s.gym={...s.gym,...options.gym};
  serve(s,(mode==='duel'&&options.first===1)||(mode==='gym'&&s.gym.partner===2)?1:0);
  s.events=[];
  return s
 }
 function dice(s){
  let x=s.seed|0;x^=x<<13;x^=x>>>17;x^=x<<5;
  return (s.seed=x>>>0)/4294967296
 }
 function emit(s,type,i,pos=s.p[i],data={}){
  const item={type,side:i,x:pos.x,y:pos.y,z:pos.z||0,...data};
  s.events.push(item);return item
 }
 function energy(p,n){if(!p.hot)p.energy=min(100,p.energy+n)}
 function clear(p){
  p.act=null;p.z=p.vx=p.vy=p.drive=0;p.pose='idle';p.lookUp=p.guard=false
 }
 function attach(s,i){
  const p=s.p[i],a=M.sample(p,true,s.frame);
  const where=point(p,a.ball||[35,135]);
  Object.assign(s.ball,where,{spin:a.roll||0,mode:'carry',last:i,age:0});
  s.ball.z=max(C.ball,s.ball.z)
 }
 function give(s,i,shield=26,newClock=C.clock){
  const p=s.p[i];
  s.owner=s.attack=i;s.shotClock=newClock;s.serial++;s.ball=ball();
  p.fresh=93;p.shield=shield;p.drib=0;
  p.guard=false;p.lookUp=false;
  p.face=sign(C.rim[i]-p.x)||dir(i);
  if(s.mode!=='rack'&&[0,10,20].includes(p.id))p.burst=p.id===10?149:102;
  if(p.hot&&p.id===20)p.cd[0]=0;
  p.ace=0;p.retreat=0;
  attach(s,i)
 }
 function serve(s,i){
  s.phase='play';s.wait=0;s.period++;s.release=null;
  const f=dir(i),a=s.p[i],q=s.p[1-i];
  for(const p of s.p){
   clear(p);p.face=dir(p.side);p.ace=p.shield=p.fresh=p.turn=p.stop=p.burst=p.retreat=0;p.buffer=null;
   p.jumpCd=0;p.cd[0]=p.cd[1]=p.cd[2]=0;
   if(s.mode==='gym'){p.energy=100;p.cd[3]=p.cd[4]=0;p.hot=0}
  }
  // Check the ball above the arc on a compact two-basket court.
  a.x=C.rim[i]-f*560;a.y=0;q.x=a.x+f*216;q.y=7;
  if(s.mode==='rack'){
   [a.x,a.y]=rackSpots[min(4,Math.floor(s.rack.index/5))];
   q.x=100;q.y=-128;a.energy=0;a.cd[3]=0
  }
  if(s.mode==='gym'){
   s.gym.begin=s.frame;
   [a.x,a.y]=gymSpots[s.gym.spot]||gymSpots[0];
   if(i){a.x=C.width-a.x;q.x=a.x-168;q.y=a.y}
   else{q.x=min(C.rim[0]-33,a.x+158);q.y=a.y}
   if(!s.gym.partner){q.x=185;q.y=72}
  }
  give(s,i,31);s.p[1-i].face=sign(a.x-q.x)||-f;
  if(s.mode==='gym')s.gym.serve=s.serial
 }
 function resetGym(s,opts={}){
  if(s.mode!=='gym')return;
  if(Object.keys(opts).length)s.early=null;
  Object.assign(s.gym,opts);s.winner=null;s.last=null;s.events=[];
  serve(s,s.gym.partner===2?1:0)
 }
 function active(s,i){return !i||s.mode==='duel'||s.mode==='gym'&&s.gym.partner!==0}
 function end(s,who){
  s.winner=who;s.phase='over';s.wait=0;
  emit(s,'end',who<2?who:0)
 }
 function finishTime(s){
  if(s.mode==='rack')return end(s,0);
  if(s.score[0]===s.score[1]){
   s.extra=true;s.time=0;
   emit(s,'overtime',s.attack)
  }else end(s,s.score[0]>s.score[1]?0:1)
 }
 function stoppage(s,phase,n,side){
  s.phase=phase;s.wait=n;s.next=side;s.owner=-1
 }
 function statMiss(s,i){
  if(s.ball.missed)return;
  s.ball.missed=true;s.stats[i].streak=0;
  emit(s,'miss',i,s.ball)
 }
 function rackNext(s,points){
  s.rack.marks.push(points);s.rack.index++;
  stoppage(s,'next',points?27:21,0)
 }
 function basket(s,i){
  const b=s.ball,a=s.p[i],st=s.stats[i],rack=s.mode==='rack';
  const pts=rack?(s.rack.index%5===4?2:1):b.worth;
  if(b.counted)return;
  b.counted=true;
  const swish=!b.rattled&&!b.banked&&!b.rimHit&&!b.dunk;
  s.score[i]+=pts;st.points+=pts;st.made++;st.streak++;st.best=max(st.best,st.streak);
  if(b.worth===3)st.threes++;
  if(b.dunk)st.dunks++;
  if(b.lay)st.layups++;
  if(b.perfect)st.perfect++;
  if(rack&&pts===2)st.bonus++;
  if(!rack){
   energy(a,(b.worth===3?25:20)+(b.perfect?6:0)+(b.dunk?4:0));
   energy(s.p[1-i],12);
   if(a.id===2&&a.hot&&b.worth===3)a.hot=min(680,a.hot+144);
   if(a.id===17&&a.hot&&b.worth===3)a.cd[3]=0
  }
  Object.assign(b,{mode:'net',x:C.rim[i],y:0,z:C.height,vx:0,vy:0,vz:b.dunk?-17:-9,age:0});
  const tag=b.putback?'补扣':b.dunk?({crush:'双手暴扣',glider:'滑翔扣篮',reverse:'反手暴扣',lob:'反身空接',windmill:'风车扣篮',two:'双手灌篮',hammer:'双手重扣',inferno:'暗炎战斧'}[b.style]||'战斧劈扣'):
   b.lay?(['jelly','rose'].includes(b.style)?'拉杆上篮':b.style==='scoop'?'反手上篮':b.banked?'擦板上篮':'挑篮'):b.rattled?'颠筐入网':b.banked?'擦板命中':b.perfect?'完美出手':swish?'空心入网':'命中';
  s.last={frame:s.frame,side:i,points:pts,tag,swish,style:b.style,kind:'basket'};
  emit(s,'basket',i,b,{points:pts,tag,swish,dunk:b.dunk,perfect:b.perfect,three:b.worth===3});
  if(rack)return rackNext(s,pts);
  stoppage(s,'score',s.mode==='gym'?46:76,1-i)
 }
 function deadBall(s,i,why){
  s.stats[i].loss++;s.owner=-1;
  s.last={frame:s.frame,side:i,tag:why,kind:'turn'};
  emit(s,'turn',i,s.p[i],{tag:why});s.ball.mode='dead';
  stoppage(s,'turn',55,1-i)
 }
 function afterWhistle(s){
  const b=s.ball;
  if(b.mode==='net'||b.mode==='free'&&s.phase==='next'){
   b.age++;b.z+=b.vz;b.spin+=.14;b.vz-=.28;
   if(b.z<C.ball){b.z=C.ball;b.vz=-b.vz*.51;b.vx=-dir(b.last)*2.8}
   if(b.age>6)b.x+=b.vx
  }
  for(const p of s.p){
   const d=p.act;
   if(d?.kind==='shot'||d?.kind==='dunk'||jump(d))advanceAction(s,p,{});
   else{
    clear(p);
    if(s.phase==='score'&&p.side===b.last&&s.wait>12){
     p.pose='flex';p.act={kind:'flex',t:min(65,77-s.wait),n:66}
    }
   }
  }
  if(--s.wait>0)return;
  if(s.mode==='rack')return s.time&&s.rack.index<25?serve(s,0):end(s,0);
  if(s.mode==='gym')return resetGym(s);
  if(s.phase==='score'&&(s.extra||max(...s.score)>=C.target))return end(s,b.last);
  if(!s.time&&!s.extra){finishTime(s);if(s.winner!==null)return}
  serve(s,s.next)
 }
 function dunkRange(p){
  const u=P[p.id];
  return 96+max(0,u.dunk-52)*3.35+(p.hot?([0,10,6,9,12,15,27,36].includes(p.id)?58:20):0)
   +(u.id===27?41:u.id===36?39:u.id===31&&p.turn?43:0)
 }
 function rimDistance(p){return dist(p,C.rim[p.side],0,1.46)}
 function canDunk(p){return P[p.id].dunk>=65&&rimDistance(p)<=dunkRange(p)}
 function contact(s,i,spot=s.p[i]){
  if(!active(s,1-i))return 0;
  const q=s.p[1-i],opp=P[q.id];
  const d=dist(spot,q.x,q.y,1.65),toward=sign(C.rim[i]-spot.x)||dir(i);
  const shade=(q.x-spot.x)*toward<-22?.32:1;
  const posture=q.act?.kind==='stagger'?.14:q.act?.kind==='steal'?.45:jump(q.act)?1.32:q.guard?1.09:.78;
  const reach=173+(opp.block-68)*.87+(q.ace?41:0)+(q.hot?13:0);
  return clamp((1-(d-40)/reach)*posture*shade*(.65+opp.block*.0039),0,1)
 }
 function rating(s,p,a={}){
  const u=P[p.id],d=dist(p,C.rim[p.side],0,2.14),v=value(p);
  const mid=d>205&&v===2;
  const penetration=rimDistance(p);
  const deep=max(0,d-596);
  const set=(a.planted??p.drive<.19),spec=!!a.special;
  const corner=abs(p.y)>=172;
  const close=d<=205;
  const tight=abs(s.score[0]-s.score[1])<=2&&(s.time<1220||max(...s.score)>=7);
  let raw=v===3?u.three:mid?u.mid:u.finish;
  let shade=contact(s,p.side,p)*.84;
  if(a.style==='fade'||a.style==='phantom'||a.style==='turn'||a.style==='hesitate')shade*=.72;
  if([1,11].includes(u.id)&&mid){
   const sweet=clamp(1-abs(d-314)/161);
   shade*=u.id===11?.61-.19*sweet:.78-.21*sweet;
   raw+=5*sweet
  }
  if(u.id===3&&mid)shade*=.66;
  if(u.id===5&&p.turn&&v!==3)raw+=11;
  if(u.id===8&&a.style==='hesitate'){raw+=5;shade*=.67}
  if(u.id===11&&a.style==='phantom'&&d<612)raw+=6;
  if(u.id===2&&v===3&&(p.fresh>0||set))raw+=9;
  if(u.id===7&&v===3&&corner)raw+=13;
  if([8,11].includes(u.id)&&tight)raw+=11;
  if(spec)raw+=7;
  if(a.style==='quick')shade*=.69;
  if(!set&&!spec&&v===3)raw-=6;
  let extraRange=0;
  if(p.hot){
   raw+=[1,2,7,8,11].includes(p.id)?14:7;
   shade*=[1,7,8,11].includes(p.id)?.57:.77;
   extraRange=[2,7,11].includes(p.id)?128:35
  }
  ({raw,shade,extraRange}=F.ability(s,p,a,{raw,shade,extraRange,mid,close,tight,set,worth:v}));
  const long=max(0,deep-extraRange);
  const far=1/(1+long/(u.three>90?190:124)+max(0,long-185)/118);
  const size=clamp((1.9+(raw-47)*.128+(close?1.25:0))*far*(1-.62*shade),.65,12.5);
  const assisted=clamp((.35+(raw-52)*.0084+(close?.09:0)+(mid?.045:0)+(p.id===37?.12:0))*(1-.84*shade)*far,.025,.95);
  return {d,worth:v,mid,close,shade,size,assisted,raw,penetration,corner}
 }
 function meter(s,i){
  const p=s.p[i],a=p.act;
  if(a?.kind!=='shot'||a.released)return null;
  const r=rating(s,{...p,x:a.fromX,y:a.fromY},a),limit=a.center+max(17,round((a.center-a.delay)*.68));
  return {...r,t:a.t,limit,center:a.center,lo:(a.center-r.size)/limit,hi:(a.center+r.size)/limit,
   progress:clamp(a.t/limit),auto:!!a.auto,key:a.key}
 }
function moveStart(p,kind,n,form,tx,ty){
  p.vx=p.vy=0;p.pose=kind;p.guard=false;p.drive=0;
  return p.act={kind,form,t:0,n,x:p.x,y:p.y,tx:boundX(tx),ty:boundY(ty)}
 }
 function launchShot(s,p,key,input,buffer=0){
  const u=P[p.id],i=p.side,ahead=sign(C.rim[i]-p.x)||dir(i);
  const special=key==='skill',rack=s.mode==='rack';
  const planted=p.drive<.22;
  const atRim=!rack&&rimDistance(p)<186;
  let style=special?u.off.style:atRim?((p.x-C.rim[i])*dir(i)>-64||abs(p.y)>103?'scoop':'lay'):
   (['air','fade'].includes(u.form)&&value(p)===2?'lean':u.form==='high'?'high':'jump');
  p.face=ahead;
  let delay=0,reach=0,lane=0,rise=41,tempo=u.release,form='jump',loft=0;
  const shift=sign(input.y)||(special&&['side','reap','luka','harden'].includes(style)&&abs(p.y)>145?-sign(p.y):sign(p.y))||1;
  if(special){
   ({delay,tempo,reach,lane,rise,form,loft}=F.shooting(p,style,value(p),shift));
   if([24,16,34].includes(p.id))p.shield=max(p.shield,delay+4)
  }else if(style==='lay'||style==='scoop'){
   reach=abs(C.rim[i]-p.x)-(style==='lay'?116:63);
   lane=-p.y*.83;tempo=26;rise=63;form='finish'
  }else if(style==='high'){rise=46;loft=7}
  else if(style==='lean'){reach=-33;rise=u.id===12?73:52;form='fade'}
  if(!special&&p.hot&&[1,11,12,18,26].includes(p.id))rise+=13;
  if(!special&&p.hot&&p.id===30)tempo-=3;
  if(rack){reach=lane=delay=0;tempo=max(28,u.release);style='jump'}
  // The takeoff point, never the drifting follow-through, determines shot value.
  const tx=p.x+ahead*reach,ty=p.y+lane;
  const a=moveStart(p,'shot',delay+tempo+52,style,tx,ty);
  Object.assign(a,{style,key,special,planted,delay,center:delay+tempo,rise,shift,buffer,motion:form,loft,after:0,
   released:false,auto:false,chosen:-1,releaseAt:0,fromX:p.x,fromY:p.y});
  emit(s,'load',i,p,{style})
 }
 function ballLaunch(s,p,a){
  const i=p.side,r=rating(s,{...p,x:a.fromX,y:a.fromY},a),rack=s.mode==='rack';
  const u=P[p.id];
  const diff=a.chosen-a.center,delta=abs(diff);
  const perfect=!a.auto&&delta<=r.size;
  const rnd=dice(s),noise=dice(s)*2-1;
  let off;
  if(a.auto){
   const reliable=clamp(r.assisted*(rack?.92:1),.03,.97);
   off=rnd<reliable?4+13*(rnd/reliable)**2:20+33*(rnd-reliable)/(1-reliable);
   if(noise<0)off=-off
  }else if(perfect){
   off=diff*3.3/max(1,r.size)
  }else{
   const slip=(delta-r.size)/max(3,r.size);
   off=sign(diff)*clamp(13.3+slip*18,13.3,96)
  }
  const tight=r.shade>.49;
  const style=a.style;
  const lay=style==='lay'||style==='scoop'||a.motion==='finish';
  const start=M.held(p,s.frame);
  const hoop=C.rim[i],face=sign(hoop-start.x)||dir(i);
  const glass=p.id===25&&(a.style==='glass'||r.mid&&abs(p.y)>46);
  const bank=(style==='lay'||lay&&style==='lin'||glass)&&(hoop-start.x)*dir(i)>12;
  const board=hoop+dir(i)*39;
  let tx=hoop+face*off;
  const ty=noise*(perfect?1.8:min(28,1+abs(off)*.265));
  if(bank)tx=board*2-tx;
  const length=hypot(tx-start.x,ty-start.y);
  const loft=a.loft;
  const travel=clamp(round(34+length*.058+loft),lay?29:37,86);
  const stats=s.stats[i],worth=rack?3:r.worth;
  stats.shots++;if(worth===3)stats.attempts3++;
  const b=Object.assign(ball(),start,{
   mode:'flight',id:p.id,last:i,style,worth,perfect,auto:a.auto,lay,special:a.special,
   vx:(tx-start.x)/travel,vy:(ty-start.y)/travel,vz:(C.height-start.z)/travel+C.gravity*travel*.5,
   spin:0,life:travel,shield:0,bank,board,attempt:true
  });
  s.owner=-1;s.ball=b;
  a.released=true;a.after=0;a.n=a.t+24;
  const mark=perfect?'完美':a.auto?'点投':delta<=r.size+1.6?'接近':diff<0?'偏早':'偏晚';
  const space=r.d>790?'超远距离':tight?'强干扰':r.shade>.19?'轻干扰':'空位';
  s.release={frame:s.frame,side:i,mark,space,perfect,worth,style,auto:a.auto,delta:diff,shade:r.shade};
  if(perfect)energy(p,3);
  emit(s,'release',i,b,{mark,space,perfect,worth,style})
 }
 function shotStep(s,p,a,input){
  if(a.released){
   a.after++;
   const hang=(a.style==='phantom'||p.id===12?28:22)+(p.hot&&[1,11,12].includes(p.id)?6:0);
   p.z=a.air*max(0,1-(a.after/hang)**1.65);
   if(a.after>=hang){p.act=null;p.z=0;p.pose='idle'}
   return
  }
  const t=a.t,short=a.center-a.delay;
  // Hardware timestamps measure the button interval independently of frame rate.
  // Validate against ticks so an old release can never be applied to a new possession.
  const edge=input.up?.[a.key];
  if(a.chosen<0&&(!input[a.key]||Number.isFinite(edge))){
   const stamp=Number.isFinite(edge)?clamp(edge-a.buffer,max(0,t-12),t+12):t;
   a.auto=stamp<=9;
   a.chosen=a.auto?a.center:stamp;
   a.releaseAt=a.auto?a.center:max(t,a.delay+round(short*.65))
  }
  const limit=a.center+max(17,round(short*.68));
  if(t>=limit&&a.chosen<0){a.chosen=t;a.releaseAt=t}
  const cut=a.chosen>=0&&t>=a.releaseAt;
  const u=ease((t-a.delay)/short);
  const foot=a.delay?clamp(t/a.delay):0;
  const motion=F.progress(a,foot,u);
  p.x=mix(a.x,a.tx,motion);p.y=mix(a.y,a.ty,motion);
  if(t<a.delay)p.y=boundY(p.y+a.shift*F.lateral(a,foot));
  if(['hesitate','luka'].includes(a.style)&&t<a.delay)p.x=boundX(p.x+41*p.face*bell(t/a.delay));
  const launch=a.delay+round(short*.33);
  if(t<=launch){a.fromX=p.x;a.fromY=p.y}
  if(a.delay&&t===a.delay){a.fromX=p.x;a.fromY=p.y}
  if(t>launch){
   const rise=clamp((t-launch)/(a.center-launch));
   p.z=a.rise*(1-(1-rise)**2)*(1-.77*clamp((t-a.center)/(limit-a.center))**2)
  }
  if(cut){
   a.gathered=true;a.air=max(0,p.z);ballLaunch(s,p,a)
  }
 }
 function startDunk(s,p,form,special=false,putback=false){
  const i=p.side,hoop=C.rim[i],f=dir(i),u=P[p.id];
  if((p.x-hoop)*f>0)form='reverse';
  const rev=form==='reverse'||form==='lob';
  const contact=clamp(round(21+abs(p.x-hoop)*.036+(rev?5:0)),22,43);
  p.face=f;
  const a=moveStart(p,'dunk',contact+25,form,hoop+(rev?53:-55)*f,0);
  const power=clamp((u.dunk-52)/50);
  const rise=clamp(114+(power-.7)*18-(u.height-1)*126+(p.hot?9:0),92,133);
  Object.assign(a,{rim:hoop,dir:f,reverse:rev,turn:round(.64*contact),contact,rise,putback,special,fromZ:p.z});
  p.shield=p.id===10&&p.hot?8:0;p.cd[1]=max(p.cd[1],74);
  emit(s,'takeoff',i,p,{style:form,special,putback})
 }
 function dunkStep(s,p,a){
  const t=a.t,k=clamp(t/a.contact);
  const u=1-(1-k)**1.46;
  p.x=mix(a.x,a.tx,u);p.y=mix(a.y,0,u);
  p.face=a.reverse&&t>=a.turn?-a.dir:a.dir;
  if(t<=a.contact){
   const z=clamp((t-3)/(a.contact-3));
   p.z=mix(a.fromZ,a.rise,1-(1-z)**2.17)+bell(z)*12;
   if(t===a.contact){
    const i=p.side;
    if(s.owner===i&&s.phase==='play'){
     s.owner=-1;
     s.stats[i].shots++;
     s.ball=Object.assign(ball(),{x:a.rim,y:0,z:C.height+12,mode:'flight',last:i,style:a.form,worth:2,id:p.id,
      vz:-9,spin:1,life:2,dunk:true,putback:a.putback,attempt:true,special:a.special});
     emit(s,'slam',i,s.ball,{style:a.form})
    }
   }
  }else{
   const drop=clamp((t-a.contact-6)/19);
   p.z=a.rise*(1-drop*drop);
   p.x=boundX(a.tx-p.face*25*ease(drop));
   if(t>=a.n)clear(p)
  }
 }
 function dash(s,p,form,input={}){
  const i=p.side,f=sign(C.rim[i]-p.x)||dir(i),u=P[p.id];
  const strong=form==='freight'||form==='inferno';
  const cross=form==='cross'||form==='snake',startToRim=form==='rim';
  let range=strong?(form==='inferno'?342:283):startToRim?233:165+(u.handle-75)*1.8;
  if(p.hot)range+=strong?47:18;
  if(u.id===36||u.id===32&&!cross)range+=53;
  if(cross&&[16,31,34].includes(p.id))range+=p.hot?64:31;
  if(cross&&p.hot&&p.id===20)range+=37;
  const beyond=abs(p.x-C.rim[i]);
  const backward=cross&&axis(input.x)*f<-.35;
  let y;
  if(cross){
   const side=sign(input.y)||(abs(p.y)>95?-sign(p.y):s.p[1-i].y>=p.y?-1:1);
   y=p.y+(form==='snake'||[16,34].includes(p.id)?135:108)*side;
   if(abs(input.y)>.68&&abs(input.x)<.38)range*=.43
  }else y=p.y+clamp(-p.y,-165,165);
  const n=strong?22:cross?17:21;
  const tx=p.x+(backward?-f*range*.74:f*min(max(0,beyond-(cross?34:116)),range));
  const a=moveStart(p,'dash',n,form,tx,y);
  a.finish=strong||startToRim;a.strong=strong;a.backward=backward;
  p.face=f;p.shield=max(p.shield,strong?n+3:cross?14:8);
  if(cross){
   const quick=p.hot&&[5,16,22,28,29,34].includes(p.id);
   p.cd[0]=quick?(p.id===34?22:31):(u.id===16?39:74-round((u.handle-70)*.73));
   if(u.id===34||u.id===19&&p.hot)p.shield=max(p.shield,26)
  }
  else p.cd[1]=p.id===29&&p.hot?40:69;
  emit(s,'drive',i,p,{style:form})
 }
 function driveStep(s,p,d){
  const t=clamp(d.t/d.n),k=d.form==='snake'?.15*t+.85*t**2:1-(1-t)**1.53;
  p.x=mix(d.x,d.tx,k);p.y=mix(d.y,d.ty,ease(t));
  if(d.sway)p.y=boundY(p.y+d.sway*sin(PI*t*(d.form==='flashdrive'||d.form==='greek'?2:1)));
  if(d.form==='snake')p.y=boundY(p.y-45*sign(d.ty-d.y)*sin(PI*t*2));
  const q=s.p[1-p.side];
  if(!d.strong&&active(s,q.side)&&q.guard&&dist(p,q.x,q.y,1.72)<75&&abs(d.ty-d.y)<77
    &&P[q.id].block+10>P[p.id].handle&&d.t>3){
   p.x=boundX(q.x-p.face*76);p.stop=8;clear(p);
   emit(s,'stop',q.side,q);return
  }
  const radius=P[p.id].dunk<65?167:d.radius||dunkRange(p);
  if(d.finish&&s.owner===p.side&&rimDistance(p)<=radius&&d.t>(d.sway?d.n*.65:4)){
   if(P[p.id].dunk<65){launchShot(s,p,'rush',{},0);p.act.auto=true;p.act.chosen=p.act.releaseAt=p.act.center;return}
   const form=d.specialForm||(d.strong?d.form:P[p.id].takeoff);
   startDunk(s,p,form,d.strong);return
  }
  if(d.t>=d.n){
   p.turn=64;if(d.backward)p.retreat=73;clear(p);
   if(d.finish)emit(s,'range',p.side,p)
  }
 }
 function pump(s,p,input){
  p.z=0;
  const a=moveStart(p,'fake',13,'fake',p.x-p.face*33,p.y+axis(input.y)*54);
  p.cd[0]=46;p.shield=max(10,p.shield);
  emit(s,'fake',p.side,p)
 }
 function attackingSkill(s,p,input,buffer){
  const u=P[p.id],move=u.off;
  p.cd[3]=move.cd*60;
  emit(s,'special',p.side,p,{defense:false});
  const style=move.style;
  if(style==='air'&&rimDistance(p)<303)return startDunk(s,p,'glider',true);
  if(shootingSkills.includes(style))return launchShot(s,p,'skill',input,buffer);
  const [limit,range,form,sway]=F.slams[style];
  if(rimDistance(p)<=limit)return startDunk(s,p,form,true);
  dash(s,p,'rim',input);
  const a=p.act;
  a.specialForm=form;a.strong=true;a.sway=sway*(sign(input.y)||(p.y>0?-1:1));
  a.n=style==='crush'?26:style==='greek'?24:style==='flashdrive'?18:22;
  a.form=style;a.radius=limit;
  p.shield=a.n+(p.hot&&p.id===10?10:3);
  a.tx=boundX(p.x+p.face*clamp(abs(C.rim[p.side]-p.x)-93,0,range*(p.hot?1.1:1)))
 }
 // Reach is evaluated in court space, using the same animated wrist as the renderer.
 function leap(s,p,form='',putback=false){
  const b=s.ball,j=1-p.side,q=s.p[j],u=P[p.id];
  const board=s.owner<0&&(!flying(s)||b.last===p.side||b.vz<=0||b.age>15);
  const special=!!form;
  const style=F.defense.block[form]?.[1]||form;
  const chase=style==='chase'||style==='shadow';
  const paint=board||q.act?.kind==='dunk';
  const skill=board?u.board:u.block;
  const heat=p.hot?([0,10,6,3,9,14,24,25,29,36].includes(p.id)?26:11):0;
  const rx=board&&b.mode!=='free'?C.rim[b.last]:b.x;
  const isJump=q.act?.kind==='shot';
  const dest=board?rx+b.vx*(b.mode==='free'?10:0):
   s.owner===-1?b.x+b.vx*6:q.act?.kind==='dunk'?C.rim[j]-dir(j)*25:q.x+q.face*(isJump?37:41);
  const depth=board?(b.mode==='free'?b.y+b.vy*9:0):paint?0:s.owner===-1?b.y:q.y;
  const f=sign(dest-p.x)||p.face;
  p.face=f;
  const stride=(skill-62)*1.08+(paint?125:39)+(special?68:0)+(F.defense.block[form]?.[0]||0)+(p.id===29?27:0)+heat;
  const delta=dest-f*33-p.x,dy=depth-p.y;
  const k=min(1,stride/max(1,hypot(delta,dy*1.33)));
  const n=style==='wall'?48:style==='swat'?33:chase?39:p.id===23?27:board?35:37;
  const a=moveStart(p,board?'board':'block',n,form||'jump',p.x+delta*k,p.y+dy*k);
  a.rise=clamp(44+(skill-49)*1.1+(special?15:0)+(['skywall','leap','spring'].includes(form)?19:0)+heat*.71,44,128);
  a.special=special;a.putback=putback;a.peak=style==='wall'?14:round(n*.437);
  p.jumpCd=n+(style==='swat'||p.id===9&&p.hot||p.id===23||form==='spring'?2:10);
  emit(s,'leap',p.side,p,{board,style:form})
 }
 function flyStep(p,d){
  const t=d.t,n=d.n,h=d.peak;
  const k=ease(t/(n*.63));
  p.x=mix(d.x,d.tx,k);p.y=mix(d.y,d.ty,k);
  const linger=F.blockStyle(d)==='wall'?12:0;
  const rise=t<h?(t-h)/h:max(0,t-h-linger)/(n-h-linger);
  p.z=d.rise*max(0,1-rise*rise);
  if(t>=n)clear(p)
 }
 function steal(s,p,form=''){
  const q=s.p[1-p.side],i=p.side,u=P[p.id];
  const dx=q.x-p.x,dy=q.y-p.y;
  p.face=sign(dx)||p.face;
  const cut=F.defense.cut[form];
  const stride=33+(u.steal-50)*.71+(cut?.[0]||0)+(p.hot?21:0);
  const k=min(1,stride/max(1,hypot(dx-p.face*67,dy)));
  const n=cut?.[1]||24;
const a=moveStart(p,'steal',n,form||'swipe',mix(p.x,q.x-p.face*67,k),p.y+dy*k);
  a.special=!!form;
  p.cd[2]=round(99-(u.steal-50)*.79);
  emit(s,'swipe',i,p)
 }
 function reachStep(s,p,d){
  const k=ease(d.t/(d.n*.48));
  p.x=mix(d.x,d.tx,k);p.y=mix(d.y,d.ty,k);
  if(d.t>=d.n)return clear(p)
 }
 function takeaway(s,p){
  const d=p.act,j=1-p.side,q=s.p[j],u=P[p.id],opp=P[q.id],b=s.ball;
  if(d.kind!=='steal'||d.tried||d.t<d.n*.32||d.t>d.n*.67||s.owner!==j||q.shield)return;
  if(q.z>5||q.act?.kind==='dunk'||q.id===8&&q.hot)return;
  const reach=100+(u.steal-68)*.91+(d.special?39:0)+(p.hot?([4,22,30,35].includes(u.id)?39:24):0)+(d.form==='claw'?27:0);
  const yFactor=[4,22,35].includes(u.id)||['poke','read','dig'].includes(d.form)?1.05:1.65;
  const low=b.z<65,gather=q.act?.kind==='shot';
  if(dist(p,q.x,q.y,yFactor)>reach||b.z>(F.defense.cut[d.form]?.[2]||151))return;
  const hand=point(p,[98,95]),gap=dist(hand,b.x,b.y,yFactor);
  const behind=(p.x-q.x)*q.face<0;
  if(!behind&&gap>96+(d.special?66:0)+(u.id===4?26:0))return;
  d.tried=true;
  const expose=(low?.22:0)+(gather?.08:0)+(behind?.22:0)+(q.drive>.7?.07:0);
  const talent=clamp((u.steal-opp.handle)*.0054,-.18,.105);
  const protection=[8,10,30,35].includes(q.id)||q.id===19&&q.hot?.14:opp.footwork==='post'&&q.drive<.32?.084:0;
  const advantage=(d.special?.384:.153)+(p.hot?.104:0)-protection+(d.form==='claw'?.115:0);
  const read=(['pick','dig','clamp','hookcut'].includes(d.form)&&(low||gather)||
   ['strip','pounce','ambush','swipe'].includes(d.form)&&gather||
   ['intercept','trap'].includes(d.form)&&abs(p.y-q.y)>29)?.28:0;
  if(dice(s)>clamp(advantage+expose+talent+read,.06,.97)){
   q.shield=max(q.shield,26);emit(s,'safe',j,q);return
  }
  const i=p.side;
  clear(p);clear(q);
  moveStart(q,'stagger',14,'loss',q.x-22*q.face,q.y);
  s.stats[i].steals++;s.stats[j].loss++;
  energy(p,19);energy(q,7);give(s,i,48);
  if(['deny','gamble','trap','poke'].includes(d.form)||p.id===22||p.id===16&&p.hot)p.burst=74;
  emit(s,'steal',i,p,{style:d.form});
  s.last={frame:s.frame,side:i,tag:d.form==='intercept'?'长臂抄截':'抢断',kind:'steal'}
 }
 function defenseSkill(s,p){
  const move=P[p.id].def;
  p.cd[4]=move.cd*60;
  emit(s,'special',p.side,p,{defense:true});
  if(F.defense.box[move.style]&&s.owner>=0){
   p.ace=F.defense.box[move.style];p.guard=true;return
  }
  if(s.owner<0||F.defense.block[move.style])leap(s,p,move.style);
  else steal(s,p,move.style)
 }
 function reject(s,p){
  const i=p.side,j=1-i,q=s.p[j],d=p.act,b=s.ball;
  const jam=s.owner===j&&q.act?.kind==='dunk';
  if(!jam&&(b.mode!=='flight'||b.last!==j||b.dunk||b.vz<=0||b.age>16||b.z>C.height+134))return;
  if(!jump(d)||d.contact||d.t<3||d.t>=d.n*.81||b.z<159||jam&&q.act.t>q.act.contact-1)return;
  const u=P[p.id],pose=M.sample(p,false,s.frame);
  const special=d.special;
  const extra=(p.hot?18:0)+(special?15:0)+(p.id===25&&p.hot?18:0);
  const size=(jam?36:21)+(u.block-55)*(jam?1.12:.66)+extra+(u.id===14?6:u.id===6?4:0);
  let best=Infinity;
  for(const key of ['near','far']){
   const h=point(p,pose[key]);
   const dy=(h.y-b.y)*1.43,dz=h.z+3-b.z;
   if(b.z>h.z+size*(jam?.98:.77)||b.z<h.z-(jam?135:72))continue;
   // A tall rim protector can meet the ball partway up the forearm.
   const wall=u.block>=95&&u.cm>=206;
   best=min(best,hypot(h.x-b.x,dy,dz*(dz>0?jam?.42:.79:wall?.71:.97)))
  }
  const finishGuard=q.act?.kind==='shot'&&q.act?.special&&[5,16,31,33,34].includes(q.id)&&b.lay;
  const resistance=jam?max(0,P[q.id].dunk-71)*.34+(q.act.special?11:0)+(q.hot?6:0)+(q.id===10?7:0)+(q.id===15?10:0)+([15,27,31].includes(q.id)&&q.hot?11:0):finishGuard?(q.hot?17:9):0;
  if(best>size-resistance)return;
  d.contact=true;
  const caught=(F.blockStyle(d)==='snatch'||d.form==='greatwall')&&best<=size*(d.form==='greatwall'?.57:.74);
  s.stats[i].blocks++;
  if(jam){
   s.stats[j].shots++;
   q.act.fromZ=q.z;q.act.t=q.act.contact+7;q.act.tx=q.x;q.act.rise=q.z;
   q.act.blocked=true;
   b.attempt=true;b.last=j
  }
  statMiss(s,j);energy(p,21);energy(q,8);
  const reverse=F.blockStyle(d)==='snatch'||u.block>=88&&(q.x-p.x)*q.face>0;
  const tag=caught?'反手抓帽':['shadow','chase'].includes(F.blockStyle(d))?'追身封盖':reverse?'反手封盖':d.form==='swat'?'狼王大帽':'封盖';
  s.last={frame:s.frame,side:i,tag,kind:'block'};
  emit(s,'block',i,b,{tag,caught,reverse});
  if(caught){
   landWithBall(s,p,false);return
  }
  s.owner=-1;
  Object.assign(b,{mode:'free',id:q.id,age:0,blocked:true,
   vx:clamp((b.x-p.x)*.068-dir(j)*6,-10,10),vy:(dice(s)-.5)*9,vz:-5-dice(s)*3});
  if(u.id===9||F.blockStyle(d)==='swat')p.jumpCd=min(p.jumpCd,d.n-d.t+1)
 }
 function landWithBall(s,p,putback){
  const high=p.z>5;
  give(s,p.side,38);
  if(putback&&P[p.id].dunk>=65&&rimDistance(p)<=dunkRange(p)+(p.id===23?65:14)){
   startDunk(s,p,P[p.id].takeoff,false,true)
  }else if(high){
   const start=p.z;
   const d=moveStart(p,'catch',clamp(round(sqrt(start)*1.65),7,18),'catch',p.x+p.face*13,p.y);
   d.rise=start
  }else clear(p)
 }
 function board(s){
  const b=s.ball;
  if(b.mode!=='free'||b.age<(b.blocked?6:3))return;
  let winner=null,quality=-Infinity;
  for(const p of s.p){
   const i=p.side,u=P[p.id],q=s.p[1-i],a=p.act;
   if(!active(s,i)||a&&!jump(a))continue;
   const air=jump(a),extra=(p.hot&&[3,6,9,14,15,21,23,37].includes(p.id)?29:0)+(u.id===9?15:u.id===23?27:0)+(p.ace?29:0);
   const reach=(air?86:63)+(u.board-72)*.9+extra;
   const cap=air?p.z+(252+(u.arms-1)*57)*u.height:144+(u.board-67)*.84;
   const gap=dist(p,b.x,b.y,1.32);
   if(gap>reach||b.z>cap||b.z<p.z-5)continue;
   const box=q.guard&&active(s,q.side)&&dist(q,p.x,p.y,1.48)<125&&dist(q,b.x,b.y)<gap;
   const priority=u.board*.59-gap*.9+(air?42:0)+(p.guard?16:0)+(p.ace?36:0)-(box?58:0);
   if(priority>quality){winner=p;quality=priority}
  }
  if(!winner)return;
  const p=winner,i=p.side,off=b.last===i,putback=!!p.act?.putback&&off;
  const rebound=!b.blocked;
  if(rebound){
   s.stats[i].rebounds++;if(off)s.stats[i].offensive++;
   s.last={frame:s.frame,side:i,tag:off?'前场篮板':'防守篮板',kind:'board'};
   emit(s,'board',i,b,{off});energy(p,10)
  }else emit(s,'loose',i,b);
  landWithBall(s,p,putback);
  if(p.id===23&&p.hot&&off)p.cd[3]=0;
  if(p.id===32){p.burst=112;if(p.hot)p.cd[1]=0}
 }
// One fixed step of the ball's ballistic trajectory. Test the continuous downward
 // intersection with the hoop plane, even if the ball crossed it between frames.
 function advanceBall(s){
  const b=s.ball,i=b.last,rx=C.rim[i],f=dir(i);
  if(b.mode==='roll'){
   b.age++;
   const k=b.age/b.span;
   const a=b.theta+b.lr*k*PI*.91;
   const r=b.r0*(1-.3*k);
   b.x=rx+r*cos(a);b.y=r*sin(a);b.z=C.height+7+sin(k*PI)*7;b.spin+=.22;
   if(b.age>=b.span){
    if(b.fall)return basket(s,i);
    return rimOut(s,b,f)
   }
   return
  }
  if(b.mode!=='free'&&b.mode!=='flight')return;
  const oz=b.z,ox=b.x,oy=b.y;
  b.age++;b.x+=b.vx;b.y+=b.vy;b.z+=b.vz-.5*C.gravity;b.vz-=C.gravity;
  b.spin-=clamp(b.vx*.025,-.25,.25)+.054*f;
  if(b.mode==='flight'){
   if(b.bank&&!b.banked&&(b.x-b.board)*f>=0){
    b.x=2*b.board-b.x;b.vx=-b.vx;b.banked=true;
    emit(s,'bank',i,b)
   }
   if(oz>=C.height&&b.z<=C.height&&b.vz<0){
    const ratio=(oz-C.height)/max(.001,oz-b.z);
    const dx=mix(ox,b.x,ratio)-rx,y=mix(oy,b.y,ratio),r=hypot(dx,y);
    if(r<=C.ring-C.ball-3)return basket(s,i);
    if(r<=C.ring+5){
     b.rimHit=true;
     emit(s,'rim',i,b);
     if(r<=23){
      Object.assign(b,{mode:'roll',age:0,span:9+round(dice(s)*8),
       theta:Math.atan2(y,dx),lr:sign(b.vx)||f,r0:r,rattled:true,fall:r<=18});
      return
     }
     return rimOut(s,b,f)
    }
    if(dx*f>37&&abs(y)<90){
     b.banked=true;b.x=rx+f*34;b.vx=-b.vx*.66;
     emit(s,'bank',i,b)
    }
    return rimOut(s,b,f,true)
   }
   if(b.age>b.life+6||b.z<C.ball)return rimOut(s,b,f,true)
  }else{
   if(b.z<C.ball){
    b.z=C.ball;
    if(b.vz<-2.2)emit(s,'bounce',i,b,{power:clamp(abs(b.vz)/10)});
    b.vz=b.vz< -1.2?-b.vz*.556:0;
    b.vx*=.812;b.vy*=.812;b.tries++
   }
   if(b.x<78||b.x>C.width-78){b.x=clamp(b.x,78,C.width-78);b.vx*=-.64}
   if(abs(b.y)>C.depth-8){b.y=sign(b.y)*(C.depth-8);b.vy*=-.77}
   board(s);
   if(s.owner<0&&b.age>=360){
    if(s.mode==='gym')stoppage(s,'next',25,0);
    else deadBall(s,s.attack,'争球换发')
   }
  }
 }
 function rimOut(s,b,f,wide=false){
  statMiss(s,b.last);
  b.mode='free';b.age=0;
  const kick=2.2+abs(b.vx)*.24+dice(s)*2.86;
  b.vx=wide?clamp(b.vx*.73,-7,7):(b.x*f>C.rim[b.last]*f+14&&dice(s)>.52?1:-1)*f*kick;
  b.vz=wide?min(-3,b.vz*.88):1.8+dice(s)*2.62;
  b.vy=wide?b.vy:(dice(s)-.5)*8;
  if(s.mode==='rack')return rackNext(s,0);
  if(s.mode==='gym'&&!s.gym.free)stoppage(s,'next',29,0);
  else s.shotClock=C.clock
 }
 function advanceAction(s,p,input){
  const d=p.act;
  if(!d)return;
  if(d.t===0&&s.owner===p.side&&['dunk','dash','shot','fake'].includes(d.kind)){
   d.origin=M.local(p,s.ball.x,s.ball.z);d.roll=s.ball.spin
  }
  d.t++;
  switch(d.kind){
   case 'shot':return shotStep(s,p,d,input);
   case 'dunk':return dunkStep(s,p,d);
   case 'block':case 'board':return flyStep(p,d);
   case 'dash':return driveStep(s,p,d);
   case 'steal':return reachStep(s,p,d);
   case 'catch':p.z=d.rise*(1-(d.t/d.n)**2);break
  }
  const t=ease(d.t/d.n);
  p.x=mix(d.x,d.tx,t);p.y=mix(d.y,d.ty,t);
  if(d.t>=d.n)clear(p)
 }
 function move(s,p,input){
  const i=p.side,u=P[p.id],carry=s.owner===i,q=s.p[1-i];
  const loose=s.owner<0;
  const f=sign((carry?C.rim[i]:loose?s.ball.x:q.x)-p.x)||p.face;
  p.face=f;p.lookUp=loose&&s.ball.z>183;
  const brace=!carry&&(input.burst||p.ace>0);
  p.guard=!!brace;
  let x=axis(input.x),y=axis(input.y),analog=hypot(x,y);
  if(brace&&analog<.1&&!loose){
   // Hold to square up. Any manual steering takes priority over this assist.
   const target=q.x+(sign(C.rim[q.side]-q.x)||dir(q.side))*88;
   const dx=target-p.x,dy=q.y-p.y;
   const length=max(33,hypot(dx,dy));
   x=dx/length*.92;y=dy/length*.92;analog=hypot(x,y)
  }else if(brace&&analog<.1&&loose){
   const b=s.ball,free=b.mode==='free',goal=C.rim[b.last];
   const t=free?clamp((b.vz+sqrt(max(0,b.vz*b.vz+2*C.gravity*(b.z-119))))/C.gravity,0,22):0;
   const dx=(free?boundX(b.x+b.vx*t):goal-dir(b.last)*(i===b.last?51:95))-p.x;
   const dy=(free?boundY(b.y+b.vy*t):0)-p.y;
   const length=max(38,hypot(dx,dy));
   x=dx/length;y=dy/length;analog=hypot(x,y)
  }
  const boost=(p.id===28&&s.shotClock>=420||brace&&p.id===22||p.hot&&[0,10,16,20,32,33,36].includes(p.id))?1.115:1;
  const speed=boost*(5.04+(u.pace-65)*.055)*(carry?1:1.055)*(p.hot?1.09:1)*(p.burst?1.12:1)
   *(p.stop?.55:1)*(brace?(p.ace?1.02:.927):1)/max(1,analog);
  // A released stick never drifts. A direction reversal changes the sign in the
  // very same simulation tick. The gait can settle without adding input latency.
  const filtered=(v,to)=>abs(to)<.005?0:v*to<0?to*.911:mix(v,to,.835);
  p.vx=filtered(p.vx,x*speed);p.vy=filtered(p.vy,y*speed*.847);
  p.x=boundX(p.x+p.vx);p.y=boundY(p.y+p.vy);
  p.pose=brace?'guard':analog>.03?'run':'idle';
  const v=hypot(p.vx,p.vy*1.34);
  p.drive=mix(p.drive,clamp(v/6.23),analog?.55:.38);
  if(p.drive<.025)p.drive=0;
  p.cycle+=v/(44*u.stride)*(brace?1.3:1);
  if(p.cycle>PI*2)p.cycle-=PI*2;
  if(carry){
   const prev=p.drib;
   p.drib=(prev+(.031+.016*p.drive)*(u.handle/90)**.36)%1;
   if(prev<.5&&p.drib>=.5)emit(s,'bounce',i,p,{power:.48})
  }
 }
 function spacing(s){
  if(!active(s,1))return;
  const a=s.p[0],b=s.p[1];
  if(a.act||b.act||a.z||b.z)return;
  const x=b.x-a.x,y=(b.y-a.y)*1.84;
  const length=hypot(x,y);
  const space=a.ace||b.ace?94:a.guard||b.guard?84:70;
  if(length>space)return;
  const prop=p=>(p.ace||p.hot&&[15,25].includes(p.id)?2.21:p.guard?1.55:1)*P[p.id].build*(p.id===35?1.22:1);
  const k=prop(a)/(prop(a)+prop(b));
  const dx=(length?x/length:1)*(space-length),dy=(length?y/length:0)*(space-length)/1.84;
  a.x=boundX(a.x-dx*(1-k));a.y=boundY(a.y-dy*(1-k));
  b.x=boundX(b.x+dx*k);b.y=boundY(b.y+dy*k)
 }
 function cool(s,p){
  for(let n=0;n<5;n++)if(p.cd[n])p.cd[n]--;
  for(const k of ['hot','fresh','jumpCd','shield','burst','stop','ace','turn','retreat'])if(p[k]>0)p[k]--;
  if(s.mode==='gym'&&!p.hot)p.energy=100;
  if(s.mode==='duel'&&s.frame%30===0)energy(p,1)
 }
 function setInput(p,input){
  let bits=0;
  for(let j=0;j<buttons.length;j++)if(input[buttons[j]])bits|=1<<j;
  const presses=(bits&~p.prev)|(input.tap&31);
  p.prev=bits;
  return presses
 }
 function command(s,p,input){
  const i=p.side,carrying=s.owner===i,rack=s.mode==='rack',fresh=setInput(p,input);
  if(held(fresh,4)&&p.energy>=100&&!rack&&!p.hot){
   p.hot=540;p.energy=0;p.cd[3]=p.cd[4]=0;
   emit(s,'heat',i,p)
  }
  if(p.act?.kind==='shot'&&!p.act.released&&held(fresh,1)&&!p.cd[0]&&p.z<=0&&!rack){
   p.buffer=null;return pump(s,p,input)
  }
  // Buffer one intent across the last few recovery frames. Do not carry a shot
  // command into an opponent possession, a new check ball or a cancelled gather.
  const key=held(fresh,3)?'skill':held(fresh,0)?'shoot':held(fresh,2)?'rush':held(fresh,1)?'burst':'';
  if(key&&!rack||key==='shoot'){
   p.buffer={key,since:s.frame,serial:s.serial,up:input.up?.[key],x:axis(input.x),y:axis(input.y)}
  }
  let intent=p.buffer;
  if(intent){
   if(intent.serial!==s.serial||s.frame-intent.since>10){p.buffer=null;intent=null}
   else if(Number.isFinite(input.up?.[intent.key]))intent.up=input.up[intent.key];
  }
  // A crossover can flow straight into a pull-up, signature or drive once the
  // outside foot has planted. Keep the real release interval after the plant.
  if(carrying&&intent&&p.act?.kind==='dash'&&!p.act.strong&&p.act.t>=7&&
     (intent.key==='shoot'||intent.key==='skill'&&!p.cd[3]||intent.key==='rush'&&!p.cd[1])){
   p.turn=64;if(p.act.backward)p.retreat=73;
   clear(p)
  }
  if(!p.act&&intent){
   const {key:k,x,y}=intent,delay=s.frame-intent.since;
   const event={...input,x,y};
   if(intent.up!=null)event.up={[k]:intent.up};
   p.buffer=null;
   if(k==='skill'&&!p.cd[carrying?3:4]&&!rack){
    if(carrying)attackingSkill(s,p,event,delay);
    else if(p.id===23&&s.owner<0){p.cd[4]=360;leap(s,p,'box',true);emit(s,'special',i,p,{defense:true})}
    else defenseSkill(s,p)
   }else if(k==='shoot'){
    if(carrying)launchShot(s,p,'shoot',event,delay);
    else if(!p.jumpCd)leap(s,p);
    else if(p.jumpCd<9)p.buffer=intent
   }else if(k==='rush'&&!rack){
    if(carrying){
     if(canDunk(p))startDunk(s,p,P[p.id].takeoff);
     else if(P[p.id].dunk<65&&rimDistance(p)<186){launchShot(s,p,'rush',event);p.act.auto=true;p.act.chosen=p.act.releaseAt=p.act.center}
     else if(!p.cd[1])dash(s,p,'rim',event);
     else if(p.cd[1]<9)p.buffer=intent
    }else if(s.owner<0){
     if(!p.jumpCd)leap(s,p,'',true)
    }else if(!p.cd[2])steal(s,p)
   }else if(k==='burst'&&carrying&&!p.cd[0]&&!rack){
    dash(s,p,p.id===5?'snake':'cross',event)
   }else if(k==='skill'&&!rack&&p.cd[carrying?3:4]<9||k==='burst'&&carrying&&p.cd[0]<9||k==='rush'&&s.owner>=0&&!carrying&&p.cd[2]<9){
    p.buffer=intent
   }
   if(p.act?.kind==='shot'&&Number.isFinite(event.up?.[k]))input=event
  }
  if(p.act)advanceAction(s,p,input);
  else if(!rack)move(s,p,input);
  else{
   p.drib=(p.drib+.034)%1;
   if(p.drib>=.5&&p.drib<.534)emit(s,'bounce',i,p,{power:.31})
  }
 }
 function step(s,a={},b={}){
  if(s.phase==='over')return s;
  s.frame++;s.events=[];
  const inputs=[a||{},b||{}];
  if(s.phase!=='play'){
   if(s.mode==='rack'&&s.time>0)s.time--;
   if(s.mode==='rack'||s.mode==='gym'){
    const input=inputs[0],a=s.p[0];
    const pressed=setInput(a,input);
    if(s.wait<=10&&held(pressed,0))s.early={since:s.frame,up:input.up?.shoot};
    if(s.early&&input.up?.shoot!=null)s.early.up=input.up.shoot
   }else for(const p of s.p)setInput(p,inputs[p.side]);
   afterWhistle(s);
   if(s.phase==='play'&&s.early){
    if(s.owner===0)s.p[0].buffer={key:'shoot',serial:s.serial,since:s.early.since,up:s.early.up,x:0,y:0};
    s.early=null
   }
   return s
  }
  const timed=s.mode==='duel';
  const initialOwner=s.owner;
  if(s.mode!=='gym'&&s.time>0&&!s.extra)s.time--;
  if(timed&&initialOwner!==-1)s.shotClock=max(0,s.shotClock-1);
  const first=s.owner>=0?s.owner:s.attack;
  for(const i of [first,1-first]){
   const p=s.p[i];if(!active(s,p.side))continue;
   cool(s,p);command(s,p,inputs[i])
  }
  spacing(s);
  if(s.owner>=0)attach(s,s.owner);
  const opponent=s.p[1-s.attack];
  if(active(s,opponent.side)&&opponent.act){
   if(opponent.act.kind==='steal')takeaway(s,opponent);
   else if(jump(opponent.act))reject(s,opponent)
  }
  advanceBall(s);
  if(s.phase!=='play')return s;
  if(!s.time&&!s.extra&&s.mode!=='gym'&&!flying(s))finishTime(s);
  if(s.phase==='play'&&timed&&s.owner!==-1&&!s.shotClock)deadBall(s,s.owner,'进攻超时');
  if(s.phase==='play'&&s.mode==='gym'&&s.gym.partner&&!s.gym.free&&s.owner===(s.gym.partner===1?1:0))stoppage(s,'next',32,0);
  return s
 }
 globalThis.Hoops=Object.freeze({create,step,resetGym,active,meter,rating,contact,dunkRange,rimDistance,canDunk,
  value,buttons,rackSpots,gymSpots,shootingSkills});
})();
