'use strict';
const $ = s => document.querySelector(s);
const roster = [
 ['詹姆斯','LEBRON JAMES','热火',6,'#ff5723','勒布朗·詹姆斯'],
 ['科比','KOBE BRYANT','湖人',24,'#b661ff','科比·布莱恩特'],
 ['汤普森','KLAY THOMPSON','勇士',11,'#00caff','克莱·汤普森'],
 ['阿尔德里奇','LAMARCUS ALDRIDGE','马刺',12,'#cfedff','拉马库斯·阿尔德里奇'],
 ['乔治','PAUL GEORGE','训练装','','#b26bff','保罗·乔治'],
 ['亚历山大','S. GILGEOUS-ALEXANDER','雷霆',2,'#35bdff','谢伊·吉尔杰斯-亚历山大'],
 ['戴维斯','ANTHONY DAVIS','奇才',23,'#ff3754','安东尼·戴维斯'],
 ['雷·阿伦','RAY ALLEN','凯尔特人',20,'#61ffb6','雷·阿伦'],
 ['皮尔斯','PAUL PIERCE','凯尔特人',34,'#6beda5','保罗·皮尔斯'],
 ['加内特','KEVIN GARNETT','凯尔特人',5,'#abff3e','凯文·加内特'],
 ['詹姆斯','LEBRON JAMES','热火',6,'#ff3923','勒布朗·詹姆斯','碳纤黑面'],
 ['科比','KOBE BRYANT','湖人',24,'#ffcc49','科比·布莱恩特','透明面罩']
].map(([name,en,team,no,color,full,mask],id)=>({name,en,team,no,color,full,mask,id,
 title:name+(mask?' · 觉醒':''),left:id===1||id===3||id===11}));
const mediaUrl=name=>window.rimArt?.[name]||'assets/'+name+'.webp';
const imageAt = name => {const i=new Image();i.src=mediaUrl(name);return i};
const stages=['天台夜场','海滨落日','冠军主场','霓虹雨巷','高架街区','雪山极光','山城灯火','月下樱桥','地球轨道'];
const stageArt=[imageAt('court')];
let stage=0;
const getStage=i=>stageArt[i]||(stageArt[i]=imageAt('court'+i));
const faces=roster.map(p=>imageAt('h'+p.id)),portraits=roster.map(p=>imageAt('p'+p.id));
// The two sides use separately lettered jerseys. Only the unmarked purple practice shirt is reversible.
const alternates=[];
function matchupArt(id,side){
 const reverse=roster[id].left!==!!side;
 const sprite=reverse&&id!==4?(alternates[id]||(alternates[id]=imageAt('q'+id))):portraits[id];
 return {sprite,flip:reverse&&id===4?-1:1}
}
const paths={
 book:'M3 4q5-2 9 1 4-3 9-1v15q-5-2-9 1-4-3-9-1Z M12 5v15',
 sound:'M3 9h4l5-5v16l-5-5H3Z M16 8q4 4 0 8 M19 4q8 8 0 16',
 mute:'M3 9h4l5-5v16l-5-5H3Z M16 9l6 6m0-6-6 6',
 full:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
 play:'M5 4Q5 2 7 3l14 8q2 1 0 2L7 21q-2 1-2-1Z',
 pause:'M8 5v14m8-14v14',
 duo:'M15 20v-2a5 5 0 00-5-5H7a5 5 0 00-5 5v2M8.5 3a3.7 3.7 0 100 7.4 3.7 3.7 0 000-7.4M16 3a3.7 3.7 0 010 7.4m1 2.6q5 1 5 6v1',
 cpu:'M5 7h14q2 0 2 2v9q0 2-2 2H5q-2 0-2-2V9q0-2 2-2M8 12v2m8-2v2M12 3v4m-1-4h2M1 12v3m22-3v3',
 shuffle:'M3 6h3c5 0 6 12 12 12h3l-3-3m3 3-3 3M3 18q4 0 6-3m5-6q2-3 4-3h3l-3-3m3 3-3 3',
 bolt:'M14 1 3 14h7l-1 9L21 9h-8Z',
 close:'M5 5l14 14M19 5 5 19',
 drive:'M2 7h9L9 4l12 8-12 8 2-4H2m1-4h10',
 dunk:'M3 8h18M4 9l3 11h10l3-11M7 9l9 11m1-11L8 20M8 4l4 3 4-3M12 2v4',
 shoot:'M3 21Q5 0 21 5m-4-3 4 3-3 4M16 12a4 4 0 100 8 4 4 0 000-8',
 block:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6ZM7 11l4 4 6-7',
 evade:'M4 15v-5h5M4 10l6 6m10-7v5h-5m5 0-6-6M3 6q7-7 15-1M6 19q8 6 15-1',
 atk:'M2 12a10 10 0 1020 0 10 10 0 10-20 0M6 4l13 15M4 19 20 6M2 8q9 3 12-6M10 22q3-9 12-6',
 copy:'M8 8h12v13H8zM4 16H3V3h12v1'
};
const icon=k=>'<svg viewBox="0 0 24 24" fill="'+(['play','bolt'].includes(k)?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+(k==='pause'?4:2)+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
document.querySelectorAll('[data-icon]').forEach(b=>b.insertAdjacentHTML('afterbegin',icon(b.dataset.icon)));
function paintScene(){
 const el=$('#rays'),w=el.width=Math.round(el.clientWidth*1.4),h=el.height=Math.round(el.clientHeight*1.4),g=el.getContext('2d');
 if(!w||!h)return;
 let seed=73;const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 g.translate(w/2,h*.54);
 for(let j=0;j<2;j++){
  const hue=j?265:16;
  g.save();if(!j)g.scale(-1,1);
  g.globalCompositeOperation='screen';
  for(let n=0;n<145;n++){
   const a=(rand()-.5)*3.15,r=(.1+rand()**2*.7)*h,d=r+h*rand()*.6;
   g.save();g.rotate(a);g.fillStyle='hsla('+hue+',100%,66%,'+rand()*.49+')';
   g.beginPath();g.moveTo(r,0);g.lineTo(d,rand()*h*.022);g.lineTo(d,-rand()*h*.01);g.fill();g.restore();
  }
  for(let n=0;n<400;n++){
   const x=rand()*w/2,y=(rand()-.5)*h,r=rand()**4*h*.006+1;
   g.fillStyle='hsla('+(hue+rand()*19)+',100%,75%,'+rand()+')';
   g.save();g.translate(x,y);g.rotate(Math.atan2(y,x));g.fillRect(0,0,r*(.7+rand()*7),r);g.restore();
  }
  g.restore();
 }
 g.rotate(.235);g.shadowColor='#ffbc43';g.shadowBlur=12;
 g.beginPath();g.moveTo(0,-h*.66);for(let y=-.64;y<.65;y+=.026)g.lineTo((rand()-.5)*h*.032,h*y);
 g.strokeStyle='#ff922b';g.lineWidth=h*.011;g.stroke();g.strokeStyle='#fff9b8';g.lineWidth=h*.004;g.stroke()
}
new ResizeObserver(paintScene).observe($('#arena'));
