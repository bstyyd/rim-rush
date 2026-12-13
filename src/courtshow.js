// The skyline uses the same world transform as its venue. Flashes stay behind
// the players. All of this uses presentation time and never changes the match.
'use strict';
const CourtShow=(()=>{
 const {sin,cos,PI,max,min,abs,sqrt}=Math,TAU=2*PI;
 const {clamp,ease,bell}=Motion;
 function create(c,reduced){
  const {line,oval,poly,light}=Arena.drawTools(c);
  let now=0,beat=0,lite=false,show=null,energy=0,age=0;
  function trigger(e){
   if(reduced)return;
   if(e.type==='basket'||e.type==='block'||e.type==='heat'){
    const goal=e.type==='basket';
    show={at:now,stage,side:e.side,goal,n:goal?66:36,power:goal?(e.three||e.dunk||e.perfect?1:.8):.51}
   }
  }
  function clear(){show=null;energy=0}
  // Coordinates here refer to a 1280 x 460 crop of the individual painting.
  function star(x,y,r,col,k=1){
   c.globalAlpha=k;
   poly([x,y-r,x+r*.17,y-r*.18,x+r,y,x+r*.17,y+r*.18,x,y+r,x-r*.17,y+r*.17,x-r,y,x-r*.17,y-r*.17],col);
   c.globalAlpha=1
  }
  function beam(x,y,end,base,tint,strength){
   const w=lite?47:73;
   c.globalAlpha=strength;
   const g=c.createLinearGradient(x,y,end,base);
   g.addColorStop(0,tint+'de');g.addColorStop(.54,tint+'7a');g.addColorStop(1,tint+'00');
   poly([x-6,y,x+6,y,end+w,base,end-w,base],g);
   poly([x-4,y,x+4,y,end+18,base,end-18,base],g);
   c.globalAlpha=1
  }
  function firework(x,y,r,col,delayed=0){
   const k=(age-delayed)/41;
   if(k<0||k>1)return;
   const n=lite?17:31,drop=k*k*42;
   const t=1-(1-k)**2;
   if(!lite)light(x,y,75,col,.56*(1-k));
   for(let i=0;i<n;i++){
    const a=i*TAU/n,rx=r*cos(a)*(i%2?.81:1),ry=r*sin(a)*(i%2?.78:1);
    const dx=x+rx*t,dy=y+ry*t+drop;
    c.globalAlpha=clamp(1.56-1.56*k)*show.power;
    line(dx,dy,dx-rx*(1-k)*.49,dy-ry*(1-k)*.49-11*k,i%4?col:'#fff7d0',3.6);
    if(!lite)oval(dx,dy,2.57,2.57,'#fffce8')
   }
   c.globalAlpha=1
  }
  function cameraLights(tint){
   const n=lite?11:23;
   for(let j=0;j<n;j++){
    const x=123+(j*379)%1051,y=296+(j*83)%114;
    const flash=max(0,cos(j*2.9+now*.092))**18*(.52+energy*.72+beat*.21);
    if(flash<.12)continue;
    star(x,y,7+10*flash,'#fff',min(1,flash*1.34));
    if(!lite)light(x,y,25,tint,min(1,flash))
   }
  }
  function rooftop(){
   for(const [x,d] of [[112,1],[1168,-1]]){
    const target=x+d*(298+218*cos(now*.009+x*.08));
    beam(x,56,target,375,'#81aeff',.46+beat*.21+energy*.31);
    if(!lite)beam(x,59,x+d*(595+166*sin(now*.014)),330,'#6b5cff',.49+energy*.26);
    light(x,57,74,'#b6ebff',.34+.24*beat)
   }
   cameraLights('#d0dbff');
   if(energy){
    const x=show.side?912:381;
    firework(x,218,104,'#ffb446');firework(1336-x,235,116,'#929aff',7);
    if(!lite)firework(x+88,174,83,'#58deff',13)
   }
  }
  function water(cx,y,tint,count){
   for(let j=0;j<count;j++){
    const k=j/count,w=11+53*k,x=cx+sin(j*4.9+now*.019)*w;
    const s=.5+.5*cos(j*54+now*.082);
    c.globalAlpha=.19+.57*s;
    line(x,y+k*42,x+8+w*.45*s,y+k*42,tint,1.6+s)
   }
   c.globalAlpha=1
  }
  function beach(){
   light(616,355,134+beat*17,'#fff768',.26+energy*.49);
   water(617,382,'#fffbbe',lite?10:22);
   for(let j=0;j<5;j++){
    const x=1208-((j*29+now*.62)%1310),y=198+sin(j*5.2)*21+cos(now*.012+j)*14,dy=sin(now*.19+j)*7;
    line(x,y,x-10,y-dy,'#312037df',2.5);line(x,y,x+10,y-dy,'#312037df',2.5)
   }
   if(!energy)return;
   const k=ease(age/59);
   for(let j=0;j<3;j++){
    const r=53+(k*283+j*67)%356;
    c.globalAlpha=energy*(.88-r/445);
    oval(615,360,r,r*.84,null,j===0?'#fbffc9':'#ffce5e',6-j)
   }
   for(let h=0;h<2;h++){
    const f=h?1:-1;
    c.globalAlpha=energy*.57;
    for(let j=0;j<(lite?10:24);j++){
     const x=604+f*(k*489+j*14-187),y=401-54*sin(PI*j/26)*k+cos(j+now*.11)*6;
     line(x,y,x-f*(23+j%7*2),y+3,'#fff8c6',3.5)
    }
   }
   c.globalAlpha=1
  }
  function stadium(){
   for(const d of [-1,1]){
    for(let j=0;j<(lite?1:3);j++){
     const x=640+d*(213+j*145),y=124-j*32;
     beam(x,y,640+d*(298*sin(now*.018+j+1.72*d)),441,j===1?'#ad8dff':'#fff4a4',.53+energy*.38+beat*.12)
    }
   }
   cameraLights('#ffdc87');
   if(!energy)return;
   for(const d of [-1,1]){
    const k=age/55;light(640+335*d,375,111,'#ffa828',energy*.46);
    for(let i=0;i<(lite?18:68);i++){
     const t=k*(.61+(i%11)*.052);
     const x=640+d*(357-t*(161+143*cos(i*4.8)))+sin(now*.113+i)*8;
     const y=420-(558+345*abs(sin(i*.36)))*t+588*t*t;
     const dx=5.4*cos(now*.164+i),dy=6*sin(now*.135+i*1.16);
     c.globalAlpha=min(1,energy*1.29);
     poly([x,y-dy,x+dx,y-4,x+dx+2,y+dy,x,y+4],['#ffe14d','#fafaff','#bb84ff'][i%3])
    }
   }
   c.globalAlpha=1
  }
  function neon(){
   for(const [x,y,col] of [[124,240,'#ff3294'],[1183,187,'#29fbff'],[631,367,'#26e5ff']]){
    light(x,y,73+beat*12,col,.47+beat*.23+energy*.39)
   }
   if(!energy)return;
   const k=clamp(age/11),d=show.side?1:-1;
   c.globalAlpha=energy;
   let x=680+d*266,y=95;
   for(let j=1;j<15*k;j++){
    const X=680+d*(286-3*j+sin(j*1.93)*34),Y=95+j*21;
    if(!lite)line(x,y,X,Y,'#65f5ff62',14);
    line(x,y,X,Y,'#adfcff',3);
    if(j===7||j===11){
     line(x,y,x+78*d,Y+23,'#ff9cf7',2);
     line(x+78*d,Y+23,x+68*d,Y+51,'#ebdfff',1.6)
    }
    x=X;y=Y
   }
   c.globalAlpha=1
  }
  function railway(){
   // Light passing from window to window on the raised rail line.
   const x=1320-(now*4.06%2000);
   for(let i=0;i<22;i++){
    const a=260+32*i,k=clamp(1-abs(a-x)/145);
    if(k){
     c.globalAlpha=k*.88;
     line(a,115,a+19,115,'#ffefaf',9);
     line(a+2,92,a+13,92,'#fffde4',2.5)
    }
   }
   c.globalAlpha=1;
   if(x>135&&x<1056)light(x,118,57,'#ffdd6a',.42);
   if(!energy)return;
   for(const d of [-1,1]){
    const X=640+d*297,y=346;
    for(let j=0;j<(lite?12:35);j++){
     const a=TAU*j/21,r=29+j%7*17,drift=clamp(age/39);
     const dx=r*cos(a)*drift,dy=sin(a)*r*drift+drift*drift*27;
     const col=['#ffdd39','#5bffdf','#f7804d','#ffffff'][j%4];
     c.globalAlpha=energy;
     line(X+dx,y+dy,X+dx*.64,y+dy*.62,col,2+j%5*1.4)
    }
    star(X,y,57*energy,'#ffd856',energy);star(X,y,42*energy,'#fffcdf',energy);
   }
  }
  function glacier(){
   const waves=lite?1:2;
   for(let j=0;j<waves;j++){
    const g=c.createLinearGradient(0,0,0,163+j*41);
    g.addColorStop(0,'#097fef00');g.addColorStop(.6,j?'#8c53f10d':'#68ffbf3e');
    g.addColorStop(1,j?'#9853ffb2':'#48ffdcc9');
    c.beginPath();c.moveTo(46,0);
    for(let x=46;x<1240;x+=lite?44:16){
     const y=86+sin(now*.012+x*.0083+j)*41+cos(x*.023+now*.009)*10+energy*41+34*j;
     c.lineTo(x,y)
    }
    c.lineTo(1241,0);c.closePath();c.fillStyle=g;c.fill()
   }
   if(!energy)return;
   const k=age/51;
   for(let i=0;i<(lite?8:21);i++){
    const x=(379*i+now*.67)%1013+124,y=377-(135+i%7*43)*k;
    const r=6+i%5*3;
    c.globalAlpha=energy*.98;
    for(let j=0;j<3;j++){
     const a=now*.026+i+j*PI/3,dx=r*cos(a),dy=r*sin(a);
     line(x-dx,y-dy,x+dx,y+dy,'#cfffff',2.7)
    }
   }
   c.globalAlpha=1
  }
  function river(){
   water(301,379,'#ffac49',lite?6:13);
   water(889,381,'#ffe482',lite?6:13);
   for(let j=0;j<9;j++){
    const x=(j*79+(j%2?now*.75:-now*.9)+45400)%586;
    const y=252+(x-215)*.145+(j%2?0:6);
    line(x,y,x-14,y-1.8,j%2?'#fff1b5':'#ff6243',2.1)
   }
   if(!energy)return;
   firework(373,233,126,'#ffb12c');
   firework(948,216,109,'#ff5573',9);
   if(!lite){
    firework(687,208,144,'#ffe3a4',6);
    firework(287,173,83,'#fff089',18)
   }
  }
  function blossoms(){
   light(644,104,117+beat*16,'#ffecf2',.13+energy*.51);
   water(645,352,'#fff1ed',lite?9:18);
   for(let j=0;j<(lite?4:11);j++){
    const x=154+(137*j)%968+cos(now*.01+j*23)*23,y=309+35*sin(j*3.5+now*.021);
    star(x,y,7,'#ffe591',.54+.44*sin(now*.073+j))
   }
   if(!energy)return;
   for(let j=0;j<(lite?6:19);j++){
    const phase=j*2.415+age*.026,r=(j%4*32+54)*(1+age*.026);
    const x=644+cos(phase)*r*1.88,y=180+sin(phase)*r*.87+age*.81;
    c.globalAlpha=energy;
    const sz=6+3*(j%4);
    for(let p=0;p<5;p++){
     const a=phase+p*TAU/5;
     oval(x+sz*.66*cos(a),y+sz*.66*sin(a),sz*.55,sz*.53,j%2?'#ffddf1':'#ff86c9')
    }
    oval(x,y,sz*.27,sz*.27,'#fff5b3')
   }
   c.globalAlpha=1
  }
  function orbit(){
   const t=now*.0087;
   light(226,165,85,'#ffc364',.2+.26*beat);
   for(let j=0;j<2;j++){
    const a=t+j*2.15,x=650+463*cos(a),y=223+117*sin(a)-.143*(x-650);
    c.globalAlpha=.42;
    c.strokeStyle='#a0f4ff';c.lineWidth=1.7;
    c.beginPath();
    for(let n=0;n<38;n++){
     const b=a-n*.021,X=650+463*cos(b),Y=223+117*sin(b)-.143*(X-650);
     if(n===0)c.moveTo(X,Y);else c.lineTo(X,Y)
    }
    c.stroke();c.globalAlpha=1;
    star(x,y,11,'#efffff')
   }
   if(!energy)return;
   for(let j=0;j<(lite?7:18);j++){
    const q=clamp((age-j*.7)/36),x=1330-j*37-q*475,y=133+q*417-(j*103%144);
    const k=energy*bell(q);
    c.globalAlpha=k;
    line(x,y,x+63,y-46,j%2?'#55ffc2':'#6cdcff',4.2);
    line(x,y,x+41,y-31,'#e9fffe',2);
    star(x,y,13,'#fff',k)
   }
   c.globalAlpha=1
  }
  const scenes=[rooftop,beach,stadium,neon,railway,glacier,river,blossoms,orbit];
  function sky(x,y,w,h,time,economy){
   if(reduced)return;
   now=time;lite=economy;
   if(show&&show.stage!==stage)clear();
   age=show?max(0,now-show.at):0;
   if(show&&age>=show.n)clear();
   energy=show?show.power*min(1,age/4)*clamp((show.n-age)/24):0;
   beat=Deck.pulse();
   c.save();c.translate(x,y);c.scale(w/1280,h/460);
   scenes[stage]();
   c.restore()
  }
  function sideline(view,back){
   if(reduced)return;
   const colors=Arena.palette[stage],y=back-7;
   c.save();c.lineCap='butt';
   const distance=(now*6.1)%592;
   for(let j=-2;j<6;j++){
    const x=j*592+distance;
    if(x<view.x-118||x>view.x+view.w+114)continue;
    c.globalAlpha=.48+beat*.44;
    for(let k=0;k<5;k++){
     line(x-k*21,y,x-k*21+17,y,k<2?'#fffefe':colors[2],3.8);
     c.globalAlpha*=.81
    }
   }
   if(energy){
    const dir=show.side?-1:1;
    const o=Court.rim[show.side]-dir*age*23;
    for(let i=0;i<12;i++){
     c.globalAlpha=energy*(1-i/12);
     const x=o+i*30*dir;
     line(x,y,x+dir*26,y,i%3?colors[2]:'#fffde4',9);
     if(!lite)line(x,y+6,x+dir*26,y+6,colors[4],3)
    }
    c.globalAlpha=energy*.76;
    const rx=26+age*6;
    oval(Court.rim[show.side],Court.base,rx,rx*Court.skew*.58,null,colors[2],3.8*energy+.3)
   }
   c.restore()
  }
  return {trigger,clear,sky,sideline}
 }
 return {create}
})();
