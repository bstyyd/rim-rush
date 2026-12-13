// Signature routes are sampled behind the real ball. Contacts are drawn on
// the far side of the glass so the ball and the scorer remain legible.
'use strict';
const Flair=(()=>{
 const {sin,cos,max,min,hypot,PI}=Math,TAU=2*PI;
 const {ease}=Motion;
 const gold='#ffce48',ice='#b1f5ff',cream='#fffbdd';
 const families=['crown','coil','wave','star','twist','spark','shield','star','twist','claws','crown','coil',
  'wings','wave','wall','teeth','cross','spark','eclipse','cross','orbit','wings','shield','twist','twist',
  'wall','wings','orbit','star','spark','coil','rose','spark','star','wings','claws','wall','orbit','cross'];
 const accents=[gold,gold,ice,ice,'#de7fff',ice,cream,cream,gold,cream,'#ffac22','#ffdf4c',
  cream,gold,gold,'#be83ff','#45daff',cream,ice,cream,gold,cream,cream,gold,ice,ice,cream,cream,cream,gold,ice,
  '#ffd9e5',ice,gold,'#d489ff',cream,cream,ice,cream];
 function create(c,reduced){
  const {line,poly,oval,light}=Arena.drawTools(c);
  let hits=[];
  function event(e,s){
   if(reduced)return;
   const goal=e.type==='basket',block=e.type==='block',heat=e.type==='heat';
   if(!goal&&!block&&!heat)return;
   const p=s.p[e.side],id=p.id;
   if(goal&&!e.perfect&&!e.three&&!e.dunk&&!p.hot&&!s.ball.special)return;
   const x=e.x,y=Court.base+e.y*Court.skew-e.z;
   hits.push({x,y:y-(heat?136:0),id,age:0,life:goal?36:26,kind:families[id],power:heat||p.hot||e.dunk?1:.79,block,heat});
   if(hits.length>4)hits.shift()
  }
  function flight(nodes,p,b,time,lite){
   if(reduced||nodes.length<3||b.blocked)return;
   const kind=families[p.id],a=Players[p.id].color,b2=accents[p.id];
   const ribbon=['coil','orbit','cross','twist','eclipse','wave'].includes(kind);
   const sparks=kind==='spark'||kind==='claws';
   const step=lite?2:1;
   c.save();
   for(const side of [-1,1]){
    let last=null;
    for(let i=0;i<nodes.length-1;i+=step){
     const n=nodes[i],d=nodes[i+1],dx=n.x-d.x,dy=n.y-d.y,len=hypot(dx,dy);
     if(len>92||len<.05){last=null;continue}
     const k=1-i/nodes.length;
     const w=ribbon?sin(i*(kind==='wave'?.51:.69)-time*.21)*18+3:
      sparks?11+9*cos(13.9*i+Math.floor(time*.36)):13+sin(i*.71+time*.21)*4;
     const r=(10+3*k+w*(ribbon?1:.63))*side*Math.sqrt(k);
     const x=n.x-dy*r/len,y=n.y+dx*r/len;
     if(last){
      const color=side<0?a:b2;
      c.globalAlpha=k*.94;
      line(x,y,last.x,last.y,color,k*(sparks?4.4:3.2));
      if(!lite&&i%4===1){
       if(kind==='rose'){
        oval(x,y,5*k,3*k,'#ff7794');oval(x+6*k,y+2*k,3*k,5*k,'#ffd8ec')
       }else{
        const s=side>0?10*k:6*k;
        poly([x,y-s,x+2,y-2,x+s,y,x+2,y+2,x,y+s,x-2,y+2,x-s,y,x-2,y-2],cream)
       }
      }
     }
     last={x,y}
    }
   }
   if(kind==='wave'||kind==='orbit'||kind==='eclipse'){
    const first=nodes[0];c.translate(first.x,first.y);c.rotate(time*.14);c.globalAlpha=.92;
    oval(0,0,kind==='wave'?29:36,12,null,b2,2.61)
   }
   c.restore()
  }
  function shape(h,k,lite){
   const a=Players[h.id].color,b=accents[h.id],l=1-k;
   const x=ease(k*2.6),amp=h.power*(h.heat?1.3:1);
   c.save();
   c.translate(h.x,h.y);c.scale(amp,amp);
   if(!lite)light(0,0,133,a,l*.47);
   c.globalAlpha=min(1,l*1.58)*min(1,k*13);
   if(h.block){
    for(let d=0;d<3;d++){
     const r=36+x*(28+d*21);
     poly([-r,-r*.41,r*.03,-r*.65,r,-r*.41,r*.79,-r*.35,0,-r*.54,-r*.83,-r*.28],d===1?cream:a)
    }
   }
   if(h.kind==='crown'){
    const y=-39-41*x;
    c.save();c.translate(0,y);c.scale(.65+x*.5,.65+x*.5);
    poly([-52,-34,-21,-10,0,-48,21,-10,52,-34,37,8,-37,8],h.id===10?'#331336ee':'#ff7728f7',gold,5);
    line(-34,17,34,17,cream,5);poly([-8,-9,0,-21,8,-9,0,3],gold);c.restore()
   }else if(h.kind==='wall'){
    for(const d of [-1,1])for(let i=0;i<4;i++){
     const x0=(43+i*21)*d,y=42-(105-i*17)*x;
     const corners=[x0-10,y+8,x0-10,y,x0-4,y,x0-4,y+7,x0+4,y+7,x0+4,y,x0+10,y,x0+10,33,x0-10,33];
     poly(corners,a+'5c',b,2.6);
     if(!lite)line(x0,16,x0,y+13,a,4)
    }
   }else if(h.kind==='wings'||h.kind==='shield'){
    for(const d of [-1,1])for(let i=0;i<5;i++){
     const r=35+(99-i*12)*x,y=-8+13*i;
     poly([d*27,y,d*r,y-x*(93-i*12),d*(r-7),y-x*(62-i*9),d*36,y+9],i%2?b:a,cream,1.7)
    }
   }else if(h.kind==='claws'||h.kind==='cross'||h.kind==='teeth'||h.kind==='spark'){
    for(const d of [-1,1]){
     c.save();c.scale(d,1);
     if(h.kind==='claws'||h.kind==='cross')for(let i=0;i<3;i++){
      const px=41+i*19;
      poly([px-53*x,79*x,px+2,-13,px+71*x,-104*x,px+12,0],i===1?b:a,cream,1.6)
     }
     else if(h.kind==='teeth')for(let i=0;i<5;i++){
      const px=38+i*18,py=-68+6*i;
      for(const j of [-1,1]){
       const y=j*(py-53*(1-x));
       poly([px-10,y,px+10,y,px-3,y+j*33],cream,'#ad5aff',3)
      }
     }else{
      const r=164*x;
      poly([21,-9,r*.61,-55,r*.49,-13,r,-61,r*.31,19,r*.39,-18,21,9],a,b,3)
     }
     c.restore()
    }
   }else if(['orbit','coil','twist','eclipse','wave'].includes(h.kind)){
    c.rotate(h.kind==='wave'?-.41:k*2.47);
    const n=h.kind==='orbit'?3:2;
    for(let i=0;i<n;i++){
     c.rotate(PI/n);
     const radius=37+x*91;
     c.beginPath();c.ellipse(0,0,radius,radius*(h.kind==='eclipse'?.66:.36),0,-2.8,2.24);
     c.strokeStyle=i===0?a:b;c.lineWidth=3+4*l;c.stroke();
     oval(radius,0,9*l,9*l,cream)
    }
   }else{
    const petals=h.kind==='rose';
    for(let i=0;i<(petals?12:9);i++){
     c.rotate(TAU/(petals?12:9));const r=31+x*79;
     if(petals){
      oval(r,0,22*l+3,11,a,b,2)
     }else poly([27,0,r*.76,-8,r*(i%2?.96:1.33),0,r*.76,8],i%2?cream:a,b,1.6)
    }
   }
   c.restore()
  }
  function paint(dt,lite){
   if(!hits.length)return;
   for(const h of hits){h.age+=dt;if(h.age<h.life)shape(h,h.age/h.life,lite)}
   hits=hits.filter(h=>h.age<h.life)
  }
  return {event,paint,flight,clear(){hits=[]}}
 }
 return {create}
})();
