/* Presentation clock is separate from the fixed simulation tick for impact stops. */
'use strict';
const Renderer=(()=>{
 const canvas=$('#fight'),c=canvas.getContext('2d',{alpha:false});
 const TAU=2*Math.PI,cos=Math.cos,sin=Math.sin,abs=Math.abs,rand=Math.random;
 const clamp=(v,lo=0,hi=1)=>Math.min(hi,Math.max(lo,v)),mix=(a,b,t)=>a+(b-a)*t;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let quality=1,slow=0,fast=0,low=false;
 const sides=['#ff603a','#b48aff'],white='#fffbe4',ink='#0b0817',yellow='#ffcb32';
 const color=id=>roster[id].color;
 let W=0,H=0,cameraX=640,scale=0,pan=0,base=0;
 let cameraLift=0,clock=0,rings=[],sparks=[],ghosts=[],labels=[],lastFrame=-1,shake=0,burst=0,cut=null,ko=0;
 let lastPhase=[0,0],lastGround=[0,0],lastPose=['',''],flash=[0,0],trail=[[],[]];
 function resize(){
  const {clientWidth:w,clientHeight:h}=canvas;
  if(!w||!h)return;
  const native=Math.min(window.devicePixelRatio||1,2.25,1920/w,1160/h);
  const dpr=Math.min(native,Math.max(960/w,native*quality));
  W=canvas.width=Math.round(w*dpr);H=canvas.height=Math.round(h*dpr);scale=0
 }
 new ResizeObserver(resize).observe(canvas);
 function reset(){
  cameraX=640;cameraLift=scale=clock=shake=burst=ko=0;lastFrame=-1;cut=null;
  sparks=[];ghosts=[];labels=[];rings=[];lastPose=['',''];flash=[0,0];trail=[[],[]];lastPhase=[0,0];lastGround=[0,0];
  resize()
 }
 function line(x,y,u,v,style,width){
  c.strokeStyle=style;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
 }
 function poly(pts,fill,edge,width=1){
  c.beginPath();c.moveTo(pts[0],pts[1]);
  for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
  c.closePath();if(fill){c.fillStyle=fill;c.fill()}if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke()}
 }
 function oval(x,y,w,h,fill,line,size=1){
  c.beginPath();c.ellipse(x,y,Math.max(.01,w),Math.max(.01,h),0,0,TAU);
  if(fill){c.fillStyle=fill;c.fill()}if(line){c.strokeStyle=line;c.lineWidth=size;c.stroke()}
 }
 function light(x,y,r,col,value=1){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,col);g.addColorStop(1,col+'00');
  c.save();c.globalCompositeOperation='lighter';c.globalAlpha*=value;c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.restore()
 }
 function type(text,x,y,size,fill='#fff',align='center',outline=.105,slant=.16,latin=false){
  c.save();c.translate(x,y);c.transform(1,0,-slant,1,0,0);c.textAlign=align;c.textBaseline='middle';
  c.font='1000 '+size+'px '+(latin?'Impact,"Arial Black",sans-serif':'"Microsoft YaHei","PingFang SC",sans-serif');
  c.lineJoin='round';c.lineWidth=size*outline;c.strokeStyle=ink;c.fillStyle=fill;
  if(outline)c.strokeText(String(text),0,0);c.fillText(String(text),0,0);c.restore()
 }
 function speed(x,y,r,col,n,wide=1){
  c.save();c.translate(x,y);c.scale(1,wide);
  for(let i=0;i<n;i++){
   c.rotate(2.399);const a=.62+.36*sin(i*31),b=.7+.42*cos(i*153);
   poly([a*r,0,r*.96*b,r*.018,r*1.6*b,0],i%3===0?white:col)
  }
  c.restore()
 }
 function zap(x,y,x2,y2,col,n=8,width=3,amp=8,seed=0){
  c.beginPath();c.moveTo(x,y);
  const a=Math.atan2(y2-y,x2-x);
  for(let i=1;i<n;i++){
   const k=i/n,j=sin(i*21+seed+Math.floor(clock*.3)*.66)*amp;
   c.lineTo(mix(x,x2,k)+sin(a)*j,mix(y,y2,k)-cos(a)*j)
  }
  c.lineTo(x2,y2);c.lineWidth=width*2.5;c.strokeStyle=col;c.stroke();c.lineWidth=width*.65;c.strokeStyle=white;c.stroke()
 }
 function scatter(x,y,count,col,limit,mode='spark'){
  if(low)count=Math.ceil(count*.63);
  for(let i=0;i<count;i++){
   const a=mode==='rock'?-rand()*Math.PI:rand()*TAU;
   const v=(.23+rand()*.88)*limit;
   const life=mode==='rock'?19+rand()*23:9+rand()*17;
   sparks.push({x,y,vx:cos(a)*v,vy:sin(a)*v,age:0,life,r:1+rand()*(mode==='rock'?8:4),
    col:i%5?(i%3?col:yellow):white,mode,start:y})
  }
  if(sparks.length>245)sparks.splice(0,sparks.length-245)
 }
 function circle(kind,x,y,col,r,life,side=0,id=0){rings.push({kind,x,y,col,r,life,side,id,age:0})}
 function label(text,x,y,col,size,life,dir=0,mode='note'){labels.push({text,x,y,col,size,life,dir,age:0,mode})}
 function event(e,s){
  const {type:k,side:i,x,y,z,skill:n,damage:amt}=e;
  const p=s.p[i],id=p.id,col=color(id),Y=y-z;
  const heavy=n===2,awake=id>=10;
  switch(k){
   case 'clash':case 'break':{
    const same=k==='clash';
    sound('clash');shake=Math.max(shake,4.7);burst=Math.max(burst,.61);
    circle('hit',x,Y,same?'#a3faff':col,76,13,i,id);
    circle('muzzle',x,Y,color(s.p[1-i].id),87,19,1-i,s.p[1-i].id);
    scatter(x,Y,26,col,14);scatter(x,Y,18,color(s.p[1-i].id),10);
    label(same?'对消':'破球',x,Y-81,same?'#b2f7ff':yellow,32,31);
    break
   }
   case 'hit':{
    const force=heavy?1.65:amt>17?1.22:amt>=10?.96:.66;
    sound('hit');if(amt>=18||heavy)sound('heavy');
    shake=Math.max(shake,force*6.7);burst=Math.max(burst,force);
    flash[1-i]=amt>=10?6:4;
    circle('hit',x,Y,col,74*force,heavy?16:12,i,id);
    scatter(x,Y,Math.round(26*force),col,16*force);
    const prior=labels.filter(l=>l.mode==='damage'&&l.dir===p.face&&l.age<26).length;
    label('−'+amt,x+p.face*(60+(prior%3)*54),Y-98+(prior%2)*22,heavy?yellow:amt>10?'#ffe270':white,32+force*12,36,p.face,'damage');
    if(s.p[1-i].pose==='down'&&!s.p[1-i].hp)scatter(x,Y,42,yellow,24);
    break
   }
   case 'cast':case 'ult':{
    sound(k);
    const m=Fight.skills[id][n];
    if(k==='ult'){cut={side:i,id,t:0,life:34,name:m.name};burst=.65}
    else label(m.name,x,Y-245,col,27,46,i,'move');
    if(m.pose==='shoot')circle('charge',x,Y-150,col,80,16,i,id);
    if(m.pose==='drive')scatter(x,y-18,18,col,11);
    if(m.pose==='dunk'||m.pose==='block')circle('lift',x,y,col,116,19,i,id);
    break
   }
   case 'land':{
    sound('land');
    const m=Fight.skills[id][n],r=clamp(m?.reach||210,140,420);
    circle('crack',x,y,col,r,56,i,id);circle('wave',x,y,col,r,27,i,id);
    if(heavy||awake)circle('wave',x,y,white,r*.71,20,i,id);
    scatter(x,y,heavy?38:23,col,heavy?21:15,'rock');scatter(x,y-14,heavy?60:35,col,15);
    break
   }
   case 'shot':sound('shot');circle('muzzle',x,Y,col,52,11,i,id);scatter(x,Y,8,col,6);break;
   case 'protect':circle('lift',x,y,'#72ccff',95,26,i,id);label('倒地保护',x,y-126,'#bafaff',23,41);break;
   case 'evade':
    sound('evade');label('闪身',p.x,p.y-245,'#84fbff',30,34);
    for(let j=0;j<4;j++)ghosts.push({p:{...p,x:mix(x,p.x,j*.22),y:mix(y,p.y,j*.22)},age:j,life:15,frame:s.frame});
    scatter(x,Y-98,21,'#48eeff',12);circle('evade',x,Y-90,'#5ce7ff',82,15,i,id);break
  }
 }
 function advance(s,dt,done){
  clock+=dt;if(done)ko+=dt;
  shake*=Math.pow(.81,dt);burst*=Math.pow(.76,dt);
  for(let i=0;i<2;i++)flash[i]=Math.max(0,flash[i]-dt);
  if(cut){cut.t+=dt;if(cut.t>cut.life)cut=null}
  const alive=o=>(o.age+=dt)<o.life;
  labels=labels.filter(alive);rings=rings.filter(alive);ghosts=ghosts.filter(alive);sparks=sparks.filter(alive);
  for(const v of sparks){
   v.x+=v.vx*dt;v.y+=v.vy*dt;v.vy+=(v.mode==='rock'?.96:.34)*dt;
   v.vx*=Math.pow(.958,dt);
   if(v.mode==='rock'&&v.y>v.start){v.y=v.start;v.vy*=-.36;v.vx*=.65}
  }
  if(s.frame===lastFrame)return;
  lastFrame=s.frame;
  for(const [i,p] of s.p.entries()){
   const ph=p.phase;
   if(['drive','evade','shoot','dunk'].includes(p.pose)&&ph<.76&&(!ghosts.length||s.frame%2===0||abs(p.x-(trail[i][0]?.x||p.x))>30)){
    ghosts.push({p:{...p},frame:s.frame,age:0,life:p.id>=10?10:7})
   }
   if(p.pose==='run'||p.pose==='idle'){
    const dribble=Math.floor((s.frame*.124+p.id*.5+Math.PI*.5)/Math.PI);
    if(dribble!==lastGround[i]){sound('bounce');lastGround[i]=dribble}
   }
   if(['jab','hook'].includes(p.pose)&&ph>=.24&&(lastPhase[i]<.24||lastPose[i]!==p.pose))sound('swing');
   if(['drive','dunk'].includes(p.pose)&&ph<.64)scatter(p.x,p.y-p.z-65,2,color(p.id),5);
   const pivot=Athletes.anchor?.(p,s.frame);
   if(pivot&&['jab','hook','drive','dunk','shoot'].includes(p.pose)){
    if(lastPose[i]!==p.pose||ph<lastPhase[i])trail[i].length=0;
    trail[i].unshift(pivot);if(trail[i].length>7)trail[i].pop()
   }else trail[i].length=0;
   lastPhase[i]=ph;lastPose[i]=p.pose
  }
 }
 function hoop(mirror){
  c.save();if(mirror){c.translate(1280,0);c.scale(-1,1)}
  c.translate(-10,0);
  const col=mirror?'#d479ff':'#ff6745';
  poly([8,397,12,241,24,210,74,210,74,225,31,230,30,398],'#0b102b','#7694ce',2);
  poly([0,421,7,296,47,296,57,424],'#19214a','#151932',4);
  line(45,306,52,415,col,5);
  poly([32,127,91,144,91,244,32,228],'#324473c0','#bfd6ff',5);
  poly([59,180,88,186,88,230,59,224],'#5d87d25e',white,2);
  line(32,127,91,144,col,4);
  for(let i=0;i<=7;i++){
   line(90+i*10,225,102+(i+2)%8*6,264,'#c4e6ffc7',1.8);
   line(90+i*10,225,102+(i+5)%8*6,264,'#ffffffa3',1.4)
  }
  oval(125,225,38,5,null,'#781e27',8);oval(125,223,38,4,null,'#ff6331',5);c.restore()
 }
 function weather(){
  if(reduced)return;
  if(stage===1){
   light(612,316,116,'#ffb32c',.19+.05*cos(clock*.034));
   for(let j=0;j<6;j++){
    const x=1460-((j*24+clock*.76)%1700),y=148+cos(j*3.8)*22+j*4,dy=sin(clock*.19+j)*6;
    line(x,y,x-8,y-dy,ink+'c0',1.7);line(x,y,x+8,y-dy,ink+'c0',1.7)
   }
  }
  if(stage===3){
   for(let i=0;i<(low?79:175);i++){
    const x=(i*551+clock*2.2)%1827-225,y=(i*119+(10+i%6)*clock)%820-128;
    line(x,y,x+2.5,y+17,'#bcf1ff60',1.2);
    if(i<32){
     const k=(i*.107+clock*.054)%1;
     oval((i*371)%1433-65,435+(i*274)%195,k*24,k*4,null,'rgba(182,229,255,'+(.58*(1-k))+')',1.1)
    }
   }
  }
  if(stage===6){
   // Festival lanterns drift up past the bridge in the distance.
   for(let j=0;j<10;j++){
    const y=369-(j*79+clock*(.19+j*.013))%481;
    const x=119+j*117+sin(clock*.016+j)*25;
    const r=4+(j%4);
    c.save();c.translate(x,y);c.rotate(.13*sin(clock*.028+j));
    light(0,0,r*3.9,'#ff853e',.72);
    poly([-r,-r,r,-r,r*.68,r*1.1,-r*.68,r*1.1],'#ff963d','#ffb95b',1);
    oval(0,2,r*.5,r*.65,'#ffe49a');c.restore()
   }
  }
  if(stage===7){
   for(let j=0;j<(low?21:55);j++){
    const y=(clock*(.53+j%7*.15)+j*243)%764-163;
    const x=(clock*(.74+j%5*.1)+j*577+sin(j+clock*.02)*21)%1640-165;
    c.save();c.translate(x,y);c.rotate(j+clock*.03);
    c.scale(.44+.72*abs(cos(j+clock*.041)),1);
    c.fillStyle=j%3?'#ffe4f2da':'#ff81c4de';
    c.beginPath();c.moveTo(-7,0);c.quadraticCurveTo(2,-8,6,-2);c.lineTo(4,0);c.quadraticCurveTo(9,5,-2,3);c.fill();c.restore()
   }
  }
  if(stage===8){
   for(let j=0;j<25;j++){
    const x=90+(j*263)%1057,y=(j*113)%129-40;
    const k=Math.max(0,cos(j*2.7+clock*.033))**9;
    if(k>.03){
     light(x,y,13,'#b3fbff',k);
     line(x-k*8,y,x+k*8,y,white,1.1);line(x,y-5*k,x,y+5*k,white,1.2)
    }
   }
   const t=(clock*.013)%8;
   if(t<1){
    const x=996-t*433,y=t*131-55;
    line(x,y,x+68,y-20,'#86ffc58b',2);line(x,y,x+26,y-8,'#fff',2.5);light(x,y,13,'#fff7b4')
   }
  }
  if([2,4,5].includes(stage)){
   const snow=stage===5;
   for(let j=0;j<(snow?(low?65:122):30);j++){
    const y=(j*163+clock*(.59+(j%8)*.14))%700-125;
    const x=((j*691+clock*.47+sin(clock*.012+j*89)*52)%1547)-120;
    if(snow)oval(x,y,1+j%3*.5,1+j%3*.7,'#f1fbffaf');
    else{
     const dx=4*cos(j+clock*.06),dy=5*sin(clock*.042+j);
     poly([x,y-dy,x+dx,y-1,x-dx,y+dy,x-2*dx,y+1],stage===4?j%2?'#91bb36c0':'#f1d73dc0':j%2?'#ffca23ba':'#e29bffba')
    }
   }
  }
 }
 function backdrop(s){
  const scene=getStage(stage),court=scene.naturalWidth?scene:stageArt[0];
  const w=Math.max(1350,W/scale+54),yt=Math.min(-34,-base/scale-15),yb=Math.max(650,(H-base)/scale+15);
  const cutAt=Math.round(court.naturalHeight*[.68,.63,.69,.66,.72,.65,.68,.69,.66][stage]);
  if(court.naturalWidth){
   // Stretch only for unusually wide displays. Hold the far sideline at the same playable depth.
   const x=640-w/2;
   c.drawImage(court,0,0,court.naturalWidth,cutAt,x,yt,w,427-yt);
   c.drawImage(court,0,cutAt,court.naturalWidth,court.naturalHeight-cutAt,x,426,w,yb-426)
  }
  c.fillStyle=['#12103835','#38160930','#1c0c2a38','#12053640','#180e1835','#14112932','#190a1a5a','#2a163953','#0614274a'][stage];c.fillRect(640-w/2,yt,w,yb-yt);
  weather();
  if(stage===0||stage===2)for(let i=0;i<16;i++){
   const v=Math.max(0,sin(clock*.049+i*431))**32;if(v>.01)light(12+(i*211)%1240,295+(i*331)%91,19,'#b7cdff',v*.96)
  }
  hoop(0);hoop(1);
  c.save();c.translate(640,506);c.scale(1,.41);c.globalAlpha=.42;type('RIM RUSH',0,0,48,'#d7e1fb','center',.06,.18,true);c.restore();
  if(cut||s.p.some(p=>p.skill===2)){c.fillStyle='#0d072980';c.fillRect(640-w/2,yt,w,yb-yt)}
 }
function ring(e){
  const {x,y,kind:k,r,col}=e,f=clamp(e.age/e.life),u=1-f;
  c.save();c.translate(x,y);c.globalAlpha*=Math.min(1,u*2);
  if(k==='hit'){
   light(0,0,r*1.4,col,.6*u);
   c.rotate((e.side?1:-1)*.27);
   const w=r*(1-u**4);
   c.save();c.scale(1,.86);c.strokeStyle=col;c.lineWidth=7*u;c.beginPath();c.arc(0,0,w,1-f,4-f);c.stroke();c.strokeStyle=white;c.lineWidth=2.2*u;c.beginPath();c.arc(0,0,w*1.05,4.3-f,6.3-f);c.stroke();c.restore();
   const pts=[];
   for(let i=0;i<20;i++){
    const a=i*Math.PI/10,b=(i%2?.19:.41+.62*abs(cos(i*7.3)))*r*(.5+sin(f*Math.PI))*(1-f*f);
    pts.push(cos(a)*b,sin(a)*b*.76)
   }
   poly(pts,'#ffe577ee',col,3);
   c.scale(.71,.73);c.rotate(.07);poly(pts,'#fffdf1');light(0,0,r*.57,white,.84*u)
  }else if(k==='wave'){
   const w=(1-u**3)*r;
   oval(0,0,w,w*.32,col+'2c',col,16*u);
   oval(0,-4,w*.99,w*.32,null,white,5*u);
   oval(0,-8,w*.78,w*.27,null,col,3*u);
   c.globalCompositeOperation='screen';c.globalAlpha*=.81;
   for(let i=0;i<15;i++){
    const a=TAU*i/15,k=cos(a),z=sin(a),m=w*k,h=w*z*.31;
    const rise=(20+abs(sin(31*i))*r*.36)*u;
    poly([m-11,h,m+k*rise*.35,h-rise,m+11,h],i%2?col+'ad':white+'c9')
   }
   light(0,0,r*.73,col,u*.58);
  }else if(k==='crack'){
   c.scale(1,.38);
   for(let i=0;i<13;i++){
    c.rotate(2.39);const d=r*(.58+.34*sin(i*31))*(1-Math.max(0,1-5*f)**2);
    poly([12,-6,.43*d,5,.56*d,-12,d,10,.6*d,-3,.45*d,12,1,8],ink,col+'b0',1.2);
    line(.55*d,-5,d*.81,-24,ink,2.2);
   }
  }else if(k==='lift'){
   oval(0,0,r*(1-u**3),r*.35*(1-u**3),null,col,6*u);light(0,-20,r,col,.52*u)
  }else{
   const d=k==='charge'?u:1-u*u;
   oval(0,0,r*d,r*d,null,col,5*u);light(0,0,r,col,.56*u);
   speed(0,0,r*d,col,12)
  }
  c.restore()
 }
 function drawParticles(){
  for(const v of sparks){
   const f=1-v.age/v.life,x=v.x,y=v.y,r=v.r*f;
   c.globalAlpha=Math.min(1,f*2);
   if(v.mode==='rock'){
    poly([x-r,y-r,x+r*.5,y-r*1.2,x+r,y,x,y+r*1.6,x-r,y+r*.65],ink,v.col,1.6)
   }else{
    line(x,y,x-v.vx*1.6,y-v.vy*1.6,v.col,1.4*r);
    line(x,y,x-v.vx*.7,y-v.vy*.7,white,r*.6);
   }
  }
  c.globalAlpha=1
 }
 // These are tied to the move timeline, not the frame rate. The rim flexes
 // at the hand-off and the net stretches in the direction of the dunk.
 function spectralRim(p,front){
  if(p.pose!=='dunk'||p.id===9&&p.skill===0)return;
  const t=p.phase;
  if(t<.25||t>.81)return;
  const u=clamp((t-.18)/.5),lerp=u*u*(3-2*u);
  const fade=clamp((t-.25)*9)*clamp((.81-t)*7);
  const whip=clamp((t-.56)*5),flex=sin(whip*Math.PI);
  const hot=p.skill===2,col=color(p.id),gold=hot?'#ffdc56':col;
  const x=p.act?.rim??(p.x+p.face*104);
  c.save();c.translate(x,p.y+((p.act?.dy||0)*(1-lerp))-229+flex*12);
  c.scale(p.act?.board||p.face,1);c.globalAlpha*=fade;
  const radius=50*(.75+.25*fade),depth=8+flex*8,tail=51+flex*28;
  const arc=(from,to,color,w)=>{
   c.beginPath();c.ellipse(0,0,radius,depth,0,from,to);c.strokeStyle=color;c.lineWidth=w;c.stroke()
  };
  if(!front){
   light(0,0,106,gold,.42);
   c.globalCompositeOperation='screen';
   poly([60,-97,98,-114,98,5,60,19],col+'3a',col,3.5);
   poly([62,-39,79,-45,79,3,62,9],null,white,2);
   line(51,0,76,2,gold,6);
   line(60,-98,98,-115,white,2);
   // A net of crossed strands, narrowing under its own weight.
   for(let k=0;k<10;k++){
    const a=k*TAU/10;
    for(const dir of [-1,1]){
     c.beginPath();c.moveTo(radius*cos(a),depth*sin(a));
     for(let row=1;row<=4;row++){
      const f=row/4,angle=a+dir*f*1.26;
      c.lineTo((radius-20*f)*cos(angle)+flex*14*f,tail*f+depth*sin(angle)*(1-.6*f))
     }
     c.strokeStyle=k%2?white:gold;c.lineWidth=1.55;c.stroke()
    }
   }
   arc(Math.PI,TAU,gold,9);arc(Math.PI,TAU,white,3);
  }else{
   c.globalAlpha*=.92;
   arc(0,Math.PI,ink,10);arc(0,Math.PI,gold,7);arc(.08,Math.PI-.08,white,2.4);
   if(flex>.2){
    c.globalCompositeOperation='lighter';
    oval(0,0,48+flex*48,6+flex*22,null,col,3*flex);
    for(let j=-1;j<=1;j+=2)line(j*35,3,j*(55+flex*27),-flex*27,gold,2.5)
   }
  }
  c.restore()
 }
 function crown(x,y,r,opacity){
  c.save();c.translate(x,y);c.scale(r/64,r/64);c.globalAlpha*=opacity;
  c.globalCompositeOperation='screen';
  light(0,0,102,'#ff5a10',.55);
  const edge=[-65,-42,-24,-14,0,-61,23,-14,65,-42,44,6,-43,6];
  poly(edge,'#ff6b188f','#ffb926',9);poly(edge,null,'#fff3a4',2.7);
  line(-44,16,44,16,'#ffca30',6);
  for(const [a,b] of [[-65,-42],[0,-61],[65,-42]])oval(a,b,5,5,white);
  c.restore()
 }
 function signature(p){
  const id=p.id%10,t=p.phase;
  if(p.pose==='down'||p.stun||p.skill<0)return;
  const x=p.x,y=p.y-p.z,col=color(p.id);
  if(id===0&&p.pose==='dunk'&&p.skill===2&&t>.15&&t<.65){
   const f=clamp((t-.15)*6)*clamp((.65-t)*7);
   crown(x-p.face*118,y-157,72*f,.84*f)
  }
  if(id===9&&p.pose==='dunk'){
   const f=clamp(t*4)*clamp((.85-t)*4);
   c.save();c.globalCompositeOperation='screen';c.globalAlpha*=f*.79;c.translate(x,y-96);c.scale(p.face,1);
   for(let j=-1;j<2;j++){
    const u=22*j;
    poly([-84+u,-158,-42+u,-104,71+u,97,9+u,45],col+'b3',col,2);
    line(-83+u,-159,43+u,56,white,2.8)
   }
   c.restore()
  }
  if(id===6&&(p.pose==='dunk'||p.pose==='block')){
   const k=clamp(t*6)*clamp((.78-t)*5);
   c.save();c.translate(x,y-125);c.scale(p.face,1);c.globalAlpha*=.82*k;
   for(const j of [-1,1])for(let l=0;l<3;l++){
    const pt=145-l*10,dir=j*(pt+23*cos(t*5));
    poly([j*23,l*8,dir,-112+l*49,j*(pt-55),-54+l*40,j*20,42+l*5],l===0?'#fcfbffd3':col+'8b',col,3)
   }
   c.restore()
  }
  if((id===4||id===5||id===1)&&p.pose==='drive'){
   const f=clamp(t*7)*clamp((.81-t)*6);
   c.save();c.translate(x,y-77);c.scale(p.face,1);c.rotate(-.46);c.globalAlpha*=f*.83;c.globalCompositeOperation='screen';
   for(let j=0;j<3;j++){
    c.beginPath();c.ellipse(0,0,116+j*18,33+j*9,0,t*9+j*2,t*9+j*2+3.7);
    c.strokeStyle=col;c.lineWidth=9-j*2;c.stroke();c.strokeStyle=white;c.lineWidth=1.6;c.stroke()
   }
   c.restore()
  }
 }
 // The shot remains an orange, rotating basketball. Different shooters leave
 // different trails behind it: coils, splashes, a long arc, or a straight streak.
 function shotTrail(id,r,dist,col,f,high){
  if(dist<5)return;
  const type=id%10;
  c.save();c.globalCompositeOperation='screen';
  if(type===1||type===5){
   const rim=type===1?(id===11?'#ba56ff':'#ffd239'):'#e5fdff';
   for(let j=0;j<2;j++){
    const path=[],edge=[];
    const width=high?.34:.23;
    for(let k=0;k<=20;k++){
     const v=k/20,h=r*width*(1-v)*2;
     const y=sin(v*9.6-f*.69+j*Math.PI)*r*(1.18-.37*v);
     path.push(-v*dist,y-h);edge.unshift(-v*dist,y+h)
    }
    poly(path.concat(edge),j?col+'c4':rim+'c9',j?white:col,1.5);
   }
  }else if(type===2){
   for(let j=0;j<3;j++){
    const k=(f*.18+j*.34)%1;
    oval(-dist*k,cos(k*8)*r*.2,r*(.22+.17*k),r*(1+k*.7),null,j?'#5eeaffc0':'#e4fdff',2.8)
   }
   for(let k=0;k<13;k++){
    const t=(k*.613+f*.057)%1,h=cos(273*k+f*.9);
    oval(-dist*t,h*r*(1.08+t),r*.42*(1-t),r*.14*(1-t),k%2?'#7cfffa':'#ecffff')
   }
  }else if(type===3){
   for(let k=0;k<3;k++)oval(-dist*(.23+k*.31),-r*k*.27,r*.82,r*.82,null,'#e5faff9b',3-k*.75);
   line(-dist,0,-r,0,'#f7fcff',4)
  }else if(type===7){
   zap(-r*.56,-r*.25,-dist,-r*.77,col,11,high?5:3,high?18:10,f);
   for(let k=-2;k<3;k++)line(-r*.44,k*r*.58,-dist*(.73+.25*cos(k*5+f)),k*r*.77,white,2)
  }else{
   for(let j=0;j<3;j++)oval(-r*j*1.9,0,r*.54,r*(1.08-j*.24),null,col+'99',r*.09)
  }
  c.restore()
 }
 function drawProjectile(b,s){
  const p=s.p[b.owner],id=p.id,col=color(id),x=b.x,y=b.y-b.z,r=b.r,f=b.age*.61;
  const dist=Math.min(340,b.age*abs(b.vx)),high=b.skill===2;
  oval(x,b.y,r*1.26,r*.31,'#13081d96');
  c.save();c.translate(x,y);c.scale(Math.sign(b.vx)||1,1);
  c.rotate(Math.atan2((b.vy||0)+clamp((b.startZ-112)/Math.max(1,b.flight),0,14),abs(b.vx)));
  c.globalCompositeOperation='lighter';
  const g=c.createLinearGradient(-dist,0,r,0);
  g.addColorStop(0,col+'00');g.addColorStop(.66,col+'ac');g.addColorStop(1,white);
  for(let j=0;j<9;j++){
   const ty=(j-4)*r*.29,v=1-Math.abs(j-4)*.133;
   poly([0,ty-8,-dist*v*(.94+.06*sin(j+f)),ty*1.45+sin(j+f)*r*.38,0,ty+9],g)
  }
  shotTrail(id,r,dist,col,f,high);
  c.restore();
  light(x,y,r*3.4,col,.83);oval(x,y,r+3,r+3,null,white,high?6:3);
  Athletes.ball(c,x,y,r,Math.sign(b.vx)*b.age*.42);
 }
 function ribbon(p,i){
  const pts=trail[i],col=color(p.id);
  if(pts.length<2)return;
  c.save();c.globalCompositeOperation='lighter';c.lineCap='round';
  const punch=p.pose==='jab'||p.pose==='hook';
  for(let j=1;j<pts.length;j++){
   const a=pts[j-1],b=pts[j],r=(1-j/pts.length)*(punch?26:41);
   line(a.x,a.y,b.x,b.y,col+'65',r*1.4);line(a.x,a.y-2,b.x,b.y-2,white+'b0',r*.22);
  }
  const a=pts[0];
  if(p.phase<.65||p.pose==='dunk'){
   light(a.x,a.y,punch?38:68,col,.65);
   if(p.id>=10||p.skill===2){
    oval(a.x,a.y,27,27,null,col,4);oval(a.x,a.y,33,33,null,white,1.2)
   }
  }
  c.restore()
 }
 function athlete(p,i,s,seat){
  const {x,face,pose,id,phase:v}=p,y=p.y-p.z,col=color(id);
  c.save();c.translate(x,y);
  if(p.inv&&p.skill!==2){
   c.globalAlpha=.64+.21*cos(clock*.51);
   oval(0,-95,87,117,'#9ffbff1e','#a2fffa84',2.5)
  }
  if(p.id>=10&&pose!=='down'){
   light(0,-105,163,col,.35);
   for(let k=0;k<8;k++){
    const t=(clock*.017+k*.37)%1,dx=(57+28*sin(t*5+k))*(k%2?1:-1);
    line(dx,-25-185*t,dx+3,-32-185*t,col,3)
   }
  }
  if(p.skill>=0&&!p.stun&&v<.8){
   light(face*36,-102,134,col,.36);
   if(pose==='drive'){
    c.save();c.scale(face,1);
    for(let j=0;j<11;j++){
     const yy=-18-j*13+sin(j*4)*19;
     poly([66,yy,-215+cos(j*52+clock*.32)*82,yy+36,32,yy+8],j%3===0?'#fff6cddd':col+'c9')
    }
    if([4,5,10,11].includes(id))zap(78,-100,-180,-140,col,12,2,16);
    c.restore()
   }
   if(pose==='block'){
    const r=abs(sin(v*6.28));
    oval(face*72,-114,36+r*14,139,'#69eeff30','#acffff',4);
    zap(face*75,-234,face*62,-20,'#58dfff',10,2,11)
   }
  }
  if(flash[i]>0&&!reduced)c.filter='brightness('+Math.max(1,1+flash[i]*.4)+')';
  const drawPose=pose==='down'&&!p.hp?{...p,phase:clamp(ko/18)}:p;
  Athletes.draw(c,drawPose,s.visualFrame??s.frame,faces[id]);c.restore();
  if(s.p[1-i].skill<0&&p.pose!=='down'&&p.z<66&&p.skill<0&&!p.stun&&p.pose!=='evade'&&(s.frame<180||p.pose==='idle'||p.pose==='run')){
   const ty=y-257+sin(clock*.12)*3;
   poly([x-9,ty+14,x+9,ty+14,x,ty+23],sides[i],ink,2);
   type(i===seat?'YOU':linked?(i?'2P':'1P'):'CPU',x,ty,21,sides[i],'center',.23,.09,true)
  }
 }
 function drawLabels(){
  for(const l of labels){
   const t=l.age/l.life;
   const size=l.size*(.85+.34*Math.sin(Math.min(t*6,1)*Math.PI*.75));
   if(l.mode==='move')continue;
   const x=clamp(l.x+l.dir*t*65,(-pan+78*scale)/scale,(W-pan)/scale-78);
   const y=Math.max((H*.19-base)/scale,l.y-t*(l.mode==='damage'?102:29));
   c.save();c.globalAlpha=clamp((1-t)*3);
   type(l.text,x,y,size,l.col,'center',.14,.19,l.mode==='damage');c.restore()
  }
 }
 function superCut(){
  const {t,life,id,side,name}=cut,f=clamp(t/life),col=color(id),{sprite,flip}=matchupArt(id,side);
  c.save();c.globalAlpha=Math.min(1,f*10,(1-f)*6);c.fillStyle='#0d061a99';c.fillRect(0,0,W,H);
  const width=Math.min(W,H*2.48),d=width/1280,x=side?-1:1;
  c.translate(W*.5,H*.47);c.scale(d*x,d);c.rotate(-.072);
  c.translate((reduced?0:1)*(-950*(1-clamp(f*5))**3+950*clamp((f-.81)*5)**3),0);
  const g=c.createLinearGradient(-620,0,650,0);g.addColorStop(0,'#11091c');g.addColorStop(.63,col);g.addColorStop(1,'#11091c');
  c.fillStyle=g;c.fillRect(-1800,-167,3600,334);
  line(-1500,-165,1500,-165,col,14);line(-1500,167,1500,167,col,13);
  c.beginPath();c.rect(-1800,-165,3600,330);c.clip();
  for(let j=0;j<39;j++){
   const y=-168+(j*73)%340,x=-1200+(j*461+t*48)%2400;
   poly([x,y,x-400,y+4,x+110,y+8],j%4?'#ffffff59':col)
  }
  if(sprite.naturalWidth){
   c.save();c.translate(-366+f*64,0);c.translate(-30,0);c.scale(x*flip,1);c.drawImage(sprite,-445,-280,890,890);c.restore()
  }
  c.scale(x,1);
  type(roster[id].en,x*277,-88,42,white,'center',.14,.14,true);
  type(name,x*277,24,117,yellow,'center',.12,.2);
  c.restore()
 }
 function overlays(s,count,done){
  const n=Math.min(W,H*2)/1280;
  if(count>0)type(stages[stage],W*.5,H*.61,n*28,'#fffdd5','center',.16);
  for(const i of [0,1]){
   let l;
   for(let j=labels.length-1;j>=0;j--)if(labels[j].mode==='move'&&labels[j].dir===i){l=labels[j];break}
   if(!l)continue;
   const f=l.age/l.life;
   const slide=(reduced?0:1)*(-108*(1-clamp(f*5))**3+64*clamp((f-.8)*5)**3);
   c.save();c.globalAlpha=clamp((1-f)*4);
   c.translate(i?W*.85:W*.15,H*.207);c.scale(n,n);c.translate(i?-slide:slide,0);
   const w=22*l.text.length;
   poly([-w-32,-21,w+29,-21,w+16,20,-w-42,20],'#080918d0');
   line(-w-42,20,w+16,20,l.col,4);
   type(l.text,0,0,31,white,'center',.14,.18);c.restore()
  }
  for(const [i,p] of s.p.entries())if(p.combo>=2){
   c.save();c.translate(i?W*.84:W*.16,H*.326);c.scale(n,n);
   type(p.combo+' HIT',0,0,68+flash[1-i]*2,yellow,'center',.12,.21,true);
   type(p.damage+' 伤害',0,51,25,white,'center',.18);c.restore()
  }
  if(cut&&!done)superCut();
  if(count>0||done){
   const text=done?(s.time?'K.O.':'TIME UP'):count>65?'3':count>38?'2':count>15?'1':'开战';
   c.save();c.translate(W/2,H*.45);
   const v=done?clamp(ko/6):1;
   c.scale(n*v,n*v);c.rotate(-.08);
   const w=done?280:173;
   poly([-w-130,-56,w+135,-70,w+40,12,w+106,35,-w-76,62,-w-26,25],ink+'df');
   type(text,0,6,done?140:115,'#ee4809','center',.14,.14,done||count>15);
   type(text,0,-2,done?140:115,yellow,'center',0,.14,done||count>15);c.restore()
  }
 }
 function view(s,dt){
  const [a,b]=s.p,dx=abs(a.x-b.x);
  const compact=H>W*.86;
  const visible=Math.max(dx+240,compact?590:Math.min(1220,Math.max(865,W/H*526)));
  const factor=compact?1:1+(reduced?0:burst*.023);
  const target=Math.min(W/visible,H/(compact?548:605))*factor;
  scale=scale?mix(scale,target,clamp(dt*.117)):target;
  scale=Math.min(scale,W/(dx+180));
  const half=W/scale*.5,mid=(a.x+b.x)*.5;
  cameraX=mix(cameraX,mid,clamp(dt*.16));
  cameraX=clamp(cameraX,Math.max(a.x,b.x)-half+81,Math.min(a.x,b.x)+half-81);
  cameraX=half>=655?640:clamp(cameraX,half-15,1295-half);
  pan=W/2-cameraX*scale;
  base=H*(compact?.735:.736)-scale*505;
  if(W/H>1.7)base-=H*.018;
  // Look up before takeoff. At the apex the overhead ball must clear the status bars.
  let lift=0;
  for(const p of s.p){
   const dunk=p.pose==='dunk',sky=dunk?268:p.pose==='shoot'?241:222;
   const jump=dunk?Fight.skills[p.id][p.skill]?.jump||90:p.z;
   const headroom=Math.max(p.z||0,dunk&&p.phase<.5?jump*clamp(p.phase*5):0);
   const top=base+(p.y-headroom-sky)*scale;
   const middle=Math.abs(p.x*scale+pan-W*.5)<W*.09;
   lift=Math.max(lift,H*(middle?.22:.152)-top)
  }
  cameraLift=mix(cameraLift,lift,Math.min(1,(cameraLift<lift?.49:.115)*dt));
  base+=Math.min(H*.245,cameraLift);
  if(!reduced){pan+=sin(clock*2.76)*shake*scale;base+=cos(clock*1.92)*shake*scale*.7}
 }
 // Let slower phones keep simulation time and touch input independent from
 // particle density and the canvas pixel budget. HUD text stays full resolution.
 function adaptive(ms){
  if(ms>24){slow++;fast=0}
  else if(ms<18.9){fast++;slow=Math.max(0,slow-.42)}
  else{fast=0;slow=Math.max(0,slow-.15)}
  if(slow>32&&quality>.6){
   slow=0;quality=Math.max(.58,quality-.21);low=true;resize()
  }else if(fast>640&&quality<1){
   fast=0;quality=Math.min(1,quality+.21);low=quality<.91;resize()
  }
 }
 function paint(s,ms,seat,count,done){
  if(!W||!H)return;
  if(!done)adaptive(ms);
  const dt=clamp(ms*.06,.02,3);
  advance(s,dt,done);view(s,dt);
  const nearEdge=s.p.map(p=>(p.x*scale+pan)/W);
  game.classList.toggle('nearLeft',Math.min(...nearEdge)<.21);
  game.classList.toggle('nearRight',Math.max(...nearEdge)>.735);
  c.setTransform(1,0,0,1,0,0);
  c.fillStyle='#080919';c.fillRect(0,0,W,H);

  c.save();c.translate(pan,base);c.scale(scale,scale);
  backdrop(s);
  for(const e of rings)if(e.kind==='crack'||e.kind==='lift')ring(e);
  for(const [i,p] of s.p.entries()){
   const z=1-p.z*.002;
   oval(p.x,p.y,88*z,18*z,'#08051f85',sides[i]+'aa',2);
   oval(p.x,p.y,69*z,12*z,'#06051ecc');
   if(p.energy>=4)oval(p.x,p.y,94+sin(clock*.14)*6,22,null,yellow,2.5)
  }
  for(const p of s.p){spectralRim(p,false);signature(p)}
  for(const [idx,g] of ghosts.entries()){
   if((low||reduced)&&idx%2)continue;
   c.save();c.globalAlpha=clamp(1-g.age/g.life)*.21;c.globalCompositeOperation='lighter';
   c.translate(g.p.x,g.p.y-g.p.z);Athletes.draw(c,g.p,g.frame,faces[g.p.id]);c.restore()
  }
  for(const i of s.p[0].y<=s.p[1].y?[0,1]:[1,0]){
   const p=s.p[i];ribbon(p,i);athlete(p,i,s,seat)
  }
  for(const p of s.p)spectralRim(p,true);
  for(const b of s.balls)drawProjectile(b,s);
  for(const e of rings)if(e.kind!=='crack'&&e.kind!=='lift')ring(e);
  drawParticles();drawLabels();c.restore();
  const shade=c.createLinearGradient(0,0,0,H);
  shade.addColorStop(0,'#050612da');shade.addColorStop(.3,'#07072200');
  shade.addColorStop(.77,'#07061d00');shade.addColorStop(1,'#040519e6');
  c.fillStyle=shade;c.fillRect(0,0,W,H);overlays(s,count,done)
 }
 return {paint,reset,event}
})();
