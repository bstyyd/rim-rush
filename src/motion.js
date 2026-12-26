// Shared pose space. x runs toward the right baseline, y runs toward the viewer,
// z is height. All local anchors are relative to the soles and positive toward the face.
(() => {
 'use strict';
 const {PI,sin,cos,abs,hypot,min,max}=Math;
 const clamp=(n,lo=0,hi=1)=>max(lo,min(hi,n));
 const mix=(a,b,t)=>a+(b-a)*t;
 const ease=t=>(t=clamp(t),t*t*(3-2*t));
 const bell=t=>sin(PI*clamp(t));
 const lerp=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
 const C=Object.freeze({width:1920,mid:960,depth:272,base:494,skew:.333,rim:[1762,158],height:306,
  line:475,corner:209,ring:32,ball:15,gravity:.365,clock:840,match:5400,target:11,maxTarget:99,rackTime:3600});
 const direction=i=>i?-1:1;
 const distance=(p,x,y=0,k=1)=>hypot(p.x-x,(p.y-y)*k);
 const point=(p,xy)=>({x:p.x+p.face*xy[0]*starOf(p).height,y:p.y,z:p.z+xy[1]*starOf(p).height});
 const value=(p,i=p.side)=>abs(p.y)>C.corner||distance(p,C.rim[i],0,2.14)>C.line?3:2;
 const geom={clamp,mix,ease,bell,lerp,direction,distance,point,value};
 function local(p,x,z){
  const h=starOf(p).height;
  return [(x-p.x)*p.face/h,(z-p.z)/h]
 }
 function setBall(a,where,hand=0,both=false){
  a.ball=where;
  a.hand=hand;
  const [x,z]=where;
  a[hand?'far':'near']=[x-8,z+10];
  if(both)a[hand?'near':'far']=[x+10,z-5]
 }
 // Planted feet stay on the floor for the support half of a stride.
 function running(a,p,u,carry,guard){
  const s=p.cycle||0,w=p.drive||0;
  const absV=clamp(w),fwd=p.vx*p.face,dir=fwd<-.2?-1:1;
  const amp=absV*(p.sprinting?guard?42:57:guard?31:49)*u.stride;
  const lift=absV*(p.sprinting?guard?23:43:guard?13:38);
  const foot=(q,l)=>[
   l*10+sin(q)*amp*dir,11+max(0,cos(q))*lift,.02+max(0,cos(q))*.68*absV*dir
  ];
  const stride=sin(s)*dir;
  a.back=lerp(a.back,foot(s,-1),absV);a.front=lerp(a.front,foot(s+PI,1),absV);
  a.hip[1]+=(6*abs(cos(s))-4.6)*absV;
  a.lean+=dir*absV*(guard?.1:.19);
  if(!guard){
   a.far=lerp(a.far,[37+44*stride,120+29*stride],absV);
   if(!carry)a.near=lerp(a.near,[4-49*stride,123-23*stride],absV)
  }
 }
 function dribbling(a,p,u,t){
  const speed=p.drive||0;
  // A piecewise parabola with a sharp change in velocity at floor contact.
  const phase=(p.drib||0)%1,k=abs(phase-.5)*2;
  const bounce=1-(1-k)*(1-k);
  const behind=u.footwork==='post',long=u.footwork==='long';
  const height=(behind?89:long?100:[16,30,34].includes(p.id)?78:94)-speed*12;
  const x=-48+speed*(p.sprinting?85:68)+sin(t*.14+p.id)*4+sin(phase*PI)*6;
  const z=C.ball/u.height+bounce*(height-C.ball/u.height);
  setBall(a,[x,z]);
  a.near=[x-mix(5,0,bounce),max(77,z+13)+sin(phase*2*PI)*6];
  a.roll=phase*PI*2;
  a.open=1;
  a.far[0]+=behind?2:4;a.far[1]+=behind?-14:-7+8*sin(t*.095+p.side);
  a.hip[1]-=2.3*(1-bounce);a.lean+=.035*(1-bounce);a.yaw-=.12;
  if(behind||u.footwork==='slither'){a.lean+=.044;a.hip[1]-=4}
 }
 // Wide anchored hips, the off hand frames the defender. Keep the live ball
 // low on the side of the body opposite the defender during a back-down.
 function protect(a,p,u){
  const phase=p.drib,ground=sin(phase*PI),push=sin(p.cycle),weight=sin(phase*2*PI);
  const f=clamp((180-p.post+1)/7),w=ease(f);
  const x=52+6*ground+push*p.drive*7;
  const z=C.ball/u.height+(82-C.ball/u.height)*(1-4*min(phase,1-phase)**2);
  a.hip[1]-=w*(12+5*ground);a.hip[0]-=w*9;
  a.lean=mix(a.lean,.11+.065*weight,w);a.yaw=mix(a.yaw,-.81-.12*push,w);
  a.tilt=-.14*w;
  a.back[0]-=w*(20+push*6);a.front[0]+=w*11;
  const to=lerp([-a.ball[0],a.ball[1]],[x,z],w);
  setBall(a,to);
  a.near=[to[0]-4,max(61,z+14)+weight*4];
  a.far=lerp(a.far,[-63-7*ground,123+push*7],w);
  a.open=1
 }
 function handle(a,p,act,b){
  const t=clamp(act.t/act.n),r=bell(t);
  const s=act.form;
  if(s==='fake'){
   a.hip[1]-=11*r;a.lean-=.25*r;a.tilt-=.18*r;
   setBall(a,lerp([35,138],[42,198],r),0,true);
   a.near[1]-=16;
   return
  }
  const dribble=a.ball;
  const cross=s==='cross'||s==='snake'||act.escape;
  const rush=act.strong;
  a.lean+=(rush?.25:cross?.20:.14)*r;
  a.hip[1]-=(cross?23:12)*r;
  a.hip[0]+=7*r;
  a.yaw=.55*sin(t*2*PI);
  if(s==='spin'||s==='powerRoll'){
   a.yaw=-.96*cos(t*PI*1.29);
   a.tilt=-.13*r;a.lean-=.15*r;
   a.back[0]+=38*r;a.front[1]+=20*r
  }
  if(s==='crush'){a.yaw=-.93*r;a.lean=-.28*r}
  if(s==='flashdrive'||s==='greek'||s==='reverseCut')a.yaw=.92*sin(t*2*PI);
  a.back[0]-=17*r;a.front[0]+=19*r;
  const z=16+abs(cos(t*PI*(cross?1:2))) * (cross?60:77);
  const x=cross?mix(-53,68,ease(t)):-45+98*ease(t);
  setBall(a,[x,z],t>.54?1:0);
  const ballhand=[x-3,max(z+13,63)];
  if(t>.54){a.far=ballhand;a.near=[-36-21*r,121+5*r]}
  else{a.near=ballhand;a.far=[74+14*r,127+8*r]}
  a.roll=8*t;
  // Bounce from the outside hand back into the live dribble instead of
  // switching hands instantly when the dash ends.
  if(dribble&&act.n-act.t<6){
   const k=ease((act.t-act.n+6)/6);
   const v=lerp(a.ball,dribble,k);
   v[1]=max(C.ball/starOf(p).height,v[1]-47*bell(k));
   setBall(a,v,k<.5?1:0);
   a[a.hand?'far':'near'][1]=max(62,v[1]+10)
  }
 }
 function gatherPose(a,p,g){
  const u=starOf(p),style=g.style,m=g.motion;
  const start=g.delay,center=max(1,g.center-start);
  const prep=start?ease(g.t/start):1;
  const shot=clamp((g.t-start)/center),float=m==='runner'||m==='finish',hook=m==='hook'||m==='pivot';
  const high=style==='turn'||m==='high'||style==='high'||u.form==='high';
  const fade=style==='pivotFade'||['fade','double','fake','knee','sombor'].includes(m);
  const lift=ease((shot-.12)/.87);
  const finish=g.released?ease(g.after/13):0;
  const reaching=g.released||g.gathered;
  if(g.released||g.gathered)a.yaw=.1*(1-finish);
  if(g.t<start){
   if(m==='cross'||m==='double'){
    const side=sin(PI*2*prep);
    a.hip[1]-=17*abs(side);a.lean+=.31*side;
    a.back[0]-=21*side;a.front[0]+=18*side;
    a.yaw=.79*side;
    setBall(a,[12+side*65,21+abs(cos(PI*2*prep))*77],side>0?1:0);
    a[a.hand?'far':'near'][1]=max(62,a.ball[1]+11);
    a[a.hand?'near':'far']=[-side*68,133];
    return
   }
   if(hook){
    const twist=sin(PI*prep*(m==='pivot'?3:1));
    a.hip[1]-=11*abs(twist);a.lean=-.18*twist;
    a.yaw=.93*twist;a.front[0]+=18*twist;
    a.tilt=-.2*abs(twist);
    setBall(a,[31+twist*36,117+22*abs(twist)],0,true);
    a.near[1]-=13;return
   }
   if(style==='pivotFade'||style==='turn'||style==='phantom'){
    a.yaw=(style==='turn'?-1:1)*bell(g.t/start);
    if(style==='pivotFade')a.yaw=-1.07*sin(prep*PI*1.8)*bell(prep);
    a.hip[1]-=10*bell(prep);a.lean=-.09;
    setBall(a,[30+26*sin(prep*PI),121+15*prep],0,true);
    a.near[1]-=15;a.tilt=-.075;
    a.back[0]=-34+25*prep;a.front[0]=42-18*prep
   }else if(style==='hesitate'){
    const fake=bell(prep);
    a.hip[1]-=8*fake;
    setBall(a,[40,107+78*fake],0,true);a.near[1]-=17;
    a.tilt=-.25*fake
   }else if(float){
    const side=sin(2*PI*prep);
    a.lean=.18+.18*side;a.hip[1]-=12*abs(side);
    setBall(a,[27+38*side,114+17*abs(side)],0,true);
    a.near[1]-=18
   }else{
    const k=bell(g.t/start);
    a.lean=.23*(1-prep);a.hip[1]-=13*k;
    setBall(a,[-39+78*prep,98-70*k]);
    a.near[1]=max(76,a.near[1]);a.far=[70,138]
   }
   return
  }
  const follow=g.released?clamp(g.after/22):0;
  const t=reaching?1:lift;
  const crouch=bell(shot*1.92)*(1-t);
  const highPoint=(hook?264:float?247:high?264:m==='pull'?256:u.form==='snap'?246:253)+(u.arms-1)*56;
  const forward=hook?19:float?69:high?30:fade?25:39;
  a.hip[1]=98-(m==='pull'?4:14)*crouch+6*t-6*finish;
  a.lean=(.17+.12*crouch)*(1-t)+(fade?-.235:float?.138:-.025)*t+.1*finish;
  a.tilt=-.125-.15*t;
  a.front=lerp([35,11,0],float?[52,55,.4]:fade?[50,22,.13]:[16,13,.34],t);
  a.back=lerp([-38,12,0],float?[-41,12,.85]:fade?[-23,20,.48]:[-18,15,.55],t);
  const pos=[mix(38,forward,t)+21*bell(t),mix(123,highPoint,t)];
  if(m==='knee'||m==='sombor'){
   const leg=m==='knee'?'front':'back';
   a[leg]=lerp(a[leg],[64,m==='knee'?59:51,.82],t*(1-finish*.7));
   a.lean-=.08*t;
   a.yaw=(leg==='front'?1:-1)*.48*t
  }
  if(hook){
   a.yaw=.81*t;a.lean=-.16*t;a.front[1]+=32*t;
   pos[0]-=64*bell(t);pos[1]-=18*bell(t);
   a.far=[76,132+28*t]
  }
  if(style==='wrongfoot'&&float){
   a.front=lerp(a.front,[27,16,.83],t);
   a.back=lerp(a.back,[40,61,.3],t);
   a.yaw=-.53*t;a.lean-=.16*t
  }
  if(m==='finish'){
   const scoop=style==='switch'||style==='jelly'||style==='scoop'||style==='rose'||p.id===12;
   const pull=scoop?bell(t**1.24):0;
   pos[0]-=69*pull;pos[1]-=38*pull;
   a.lean+=.18*pull;a.yaw=-.68*pull;
   a.front[1]+=14*pull
  }
  if(!g.released){
   setBall(a,pos,0,!hook);
   a.near=[pos[0]-10,pos[1]-10];
   if(!hook)a.far=[pos[0]+12,pos[1]-7];
   if(float)a.far=lerp(a.far,[-32,131],ease((t-.4)/.6));
   a.roll=.9*t
  }else{
   a.near=lerp([forward-7,highPoint-8],[67,239],ease(follow*3));
   a.near=lerp(a.near,[54,162],ease((follow-.45)/.62));
   a.far=lerp([forward+8,highPoint-17],[43,116],ease(follow*1.6));
   a.follow=1-finish*.7;a.hand=0;
   if(float)a.far=[-18,133];
   if(hook){a.far=[72,147];a.near[0]-=18*(1-finish)}
  }
 }
 function dunkPose(a,p,d){
  const t=clamp(d.t/d.contact),after=max(0,d.t-d.contact),k=ease((t-.53)/.47);
  const form=d.form,reverse=form==='reverse'||form==='lob',two=['two','hammer','crush'].includes(form);
  const inFlight=ease((d.t-4)/max(4,d.contact-4));
  const landing=ease((after-8)/max(1,d.n-d.contact-8));
  const rise=bell(t),jump=clamp(inFlight*2)*(1-landing);
  a.hip[1]+=6*jump-13*bell(t*3);
  a.lean=(.34*(1-k)-.12*k)*(1-landing);
  a.tilt=-.27*(1-landing);
  a.yaw=reverse?sin(t*PI)*1.19:form==='windmill'?-.48*rise:0;
  a.back=lerp([-45,12,0],[-58,38,.96],jump);
  a.front=lerp([36,11,.05],[41,57,.72],jump);
  if(reverse&&d.t>d.contact*.64){
   a.back=[-52*jump-20,14+34*jump,.74*jump];a.front=[35,15+20*jump,.65*jump]
  }
  let bx=44,bz=136;
  if(form==='glider'){
   bx=mix(55,-36,ease(t*1.7));bz=mix(136,251,ease(t*1.64));
   a.back=[-65,15+42*jump,.86*jump];a.front=[44,14+54*jump,.75*jump]
  }else if(form==='windmill'){
   const angle=-.7-t*1.57*PI;
   bx=11+81*cos(angle);bz=164+80*sin(angle)
  }else if(form==='tomahawk'||form==='inferno'||form==='freight'){
   bx=mix(53,-50,ease(t*1.75));bz=mix(129,253,ease(t*1.64))
  }else if(reverse){
   // Use the actual facing when interpolating across a reverse. The ball
   // continues on the same arc while the player's local x axis changes sign.
   bx=p.face===d.dir?36:-36;bz=137+109*ease(t*1.37)
  }else{bx=mix(47,15,ease(t*1.6));bz=mix(117,267,ease(t*1.7))}
  if(d.combo==='powerRoll'){
   // Gather outside the shoulder, then bring both hands up as the torso unwinds.
   const twist=bell(clamp(t/.76));
   bx-=48*twist;bz-=21*twist;a.yaw-=1.03*twist;
   a.front[1]+=21*twist;a.back[0]+=29*twist;a.lean-=.21*twist
  }else if(d.combo==='wheel'&&!reverse){
   a.lean-=.23*rise;a.back[0]-=16*rise;a.front[1]+=18*rise
  }else if(d.combo==='reverseCut'){
   const cradle=bell(clamp(t/.59));bz-=42*cradle;a.front[1]+=22*cradle
  }
  const rim=local(p,d.rim,C.height+11),grip=local(p,d.rim,C.height+1);
  let pos=lerp([bx,bz],rim,k);
  if(t>.55)pos[1]+=bell((t-.55)/.45)*23;
  if(form==='lob'&&t<.74){
   // The ball briefly floats above the shoulder before being caught again.
   const b=bell(t/.74);pos[0]+=37*b*p.face*d.dir;pos[1]+=74*b;
   a.lob=b
  }
  // Keep the free arm in front of the silhouette. A glider reaches out
  // while a windmill uses the lower arm to counterbalance the ball.
  const turnSpan=reverse?ease(abs(d.t-d.turn+.5)/5):1;
  if(two)a.far=[pos[0]+9+3*k,pos[1]-8-k];
  else{
   const wing=form==='glider'?[86,185]:form==='windmill'?[79,115]:
    reverse?[75,130]:[91,145];
   const reach=lerp([57,119],wing,ease(t/.46));
   a.far=lerp(reach,[66,109],ease((t-.46)/.54));a.far[0]*=turnSpan
  }
  // Meet the rim continuously instead of switching grips in a single frame.
  a.near=[pos[0]-(10-3*k)*turnSpan,pos[1]-8-max(0,(a.lob||0)*76)];
  a.hand=0;
  if(t<1){a.ball=pos;a.roll=t*4.7}
  else{
   a.near=lerp([grip[0]-7,grip[1]+2],[-42,97],landing);
   a.near[0]+=14*bell(landing);
   a.far=lerp(two?[grip[0]+12,grip[1]+1]:[66,109],[57,103],landing);
   a.hang=1-landing;a.follow=1-landing
  }
 }
 function defensePose(a,p,d){
  const t=clamp(d.t/d.n),k=ease(t/.29)*(1-ease((t-.66)/.34)),b=bell(t);
  const style=Signatures.blockStyle(d),snatch=style==='snatch',reb=d.kind==='board',wall=style==='wall';
  const behind=style==='chase'||style==='shadow';
  const swipe=style==='swat'||snatch;
  const reach=starOf(p).arms;
  a.hip[1]+=5*k-13*bell(t*5.5);a.lean=(behind?.22:wall?0:.1)*k;
  a.back=lerp(a.back,[-46,27,.81],b);a.front=lerp(a.front,[29,34,.55],b);
  a.tilt=-.28*k;
  a.yaw=swipe?sin(t*PI*2)*.63:0;
  const bias=swipe?51*cos(t*PI):0;
  const dx=(behind?54:wall?26:reb?39:45)+bias;
  const top=176+84*reach;
  const two=reb||wall||snatch;
  a.near=lerp(a.near,[dx,top-(behind?11:0)-abs(bias)*.38],k);
  a.far=lerp(a.far,two?[reb?12:29,top]:[72,148],k);
  a.swat=swipe;a.open=1;
 }
 function sample(p,carry,frame){
  const u=starOf(p),a0=p.act,breath=sin(frame*.089+p.id);
  const guard=!carry&&(p.guard||p.pose==='guard'||p.pose==='box');
  const a={hip:[0,(guard?87:98.5)+1.25*breath],lean:(guard?.24:carry?.157:.129)+.018*breath,tilt:0,yaw:0,
   back:[-35,11,.01],front:[34,11,.02],near:[-50,101],far:[68,121],
   ball:null,hand:-1,roll:0,open:+!a0,follow:0,hang:0};
  if(guard){
   a.back[0]=-52;a.front[0]=48;a.open=1;
   a.near=[-80,153+9*breath];a.far=[63,205+11*breath]
  }
  if(!guard&&!a0){
   const lanky=u.footwork==='long'||u.footwork==='post';
   a.front[0]+=(u.stride-1)*34;a.back[0]-=(u.build-1)*23;
   if(lanky)a.hip[1]+=1.7;
   if(!carry){a.near=[-47+6*breath,92+5*breath];a.far=[57+4*breath,99+6*breath];a.tilt=-.052}
  }
  running(a,p,u,carry,guard);
  if(carry){dribbling(a,p,u,frame);if(p.post&&!a0)protect(a,p,u)}
  if(a0){
   const d=a0,t=clamp(d.t/d.n),k=bell(t);
   if(['dash','fake'].includes(d.kind)&&carry)handle(a,p,d,k);
   if(d.kind==='shot')gatherPose(a,p,d);
   if(d.kind==='dunk')dunkPose(a,p,d);
   if(d.kind==='block'||d.kind==='board')defensePose(a,p,d);
   if(d.kind==='steal'||d.kind==='deny'){
    const reach=sin(PI*clamp(t/.79));
    a.hip[1]-=12*reach;a.lean+=.38*reach;a.yaw=.52*reach;
    a.near=lerp(a.near,[99,77],reach);a.far=lerp(a.far,[80,129],reach);
    a.front[0]+=23*reach;a.open=1
   }
   if(d.kind==='catch'){
    const down=ease(t);
    a.tilt=-.16*(1-t);
    const settle=ease((t-.42)/.58);
    setBall(a,lerp([37,222-102*down],a.ball||[0,100],settle),0,true);
    a.near[1]-=15;a.hip[1]+=7*(1-t);
    a.back[0]+=16*(1-t);a.front[1]+=24*(1-t)
   }
   if(d.kind==='stagger'){
    a.hip[1]-=12*k;a.lean-=.48*k;
    a.near=[-64,104];a.far=[83,145]
   }
   if(d.kind==='flex'){
    a.lean=-.04;a.near=[-69,176+64*k];a.far=[65,163+62*k];a.hip[1]=109;a.tilt=-.21
   }
  }
  // Bring the ball up from its actual dribble position. A running gather never
  // teleports from the bouncing hand to the far side of the player's chest.
  if(carry&&!a0&&p.secure>0&&p.caughtX!=null){
   const t=ease((10-p.secure)/9);
   const v=lerp([p.caughtX,p.caughtZ],a.ball,t);
   setBall(a,v);
   a.near[1]=max(57,v[1]+10);
   a.hip[1]-=16*(1-t);a.lean+=.24*(1-t)
  }
  const gather=a0?.kind==='catch'?min(5,a0.n*.45):8;
  if(carry&&a0?.origin&&a.ball&&a0.t<gather){
   const o=a0.origin,t=ease(a0.t/gather);
   const v=lerp(o,a.ball,t);
   v[1]+=11*bell(t);
   a.ball=v;
   const key=a.hand?'far':'near';
   a[key]=lerp([v[0]-5,max(69,v[1]+10)],a[key],t);
   a.roll=mix(a0.roll,a.roll,t)
  }
  if(carry&&!a0&&[5,16,28,30,31,34].includes(p.id)){
   a.hip[1]-=4;a.lean+=.062;a.front[0]+=5
  }
  if(!carry)a.ball=null;
  if(!a0&&!carry&&!guard&&p.lookUp){
   a.tilt=-.26;a.near[1]+=18;a.far[1]+=24
  }
  return a
 }
 function held(p,frame){
  const a=sample(p,true,frame);
  return point(p,a.ball||[50,182])
 }
 globalThis.Court=C;globalThis.Motion={...geom,sample,held,local};
})();
