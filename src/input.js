// A single time base for pointer capture, keyboard, local play and room packets.
(() => {
 'use strict';
 const {hypot,min,max,round}=Math;
 const STEP=1000/60,buttons=Hoops.buttons;
 const mapping={KeyJ:'shoot',Space:'shoot',KeyK:'burst',KeyU:'rush',KeyI:'skill',KeyO:'heat',KeyL:'post'};
 // The bindings are also the source of the on-screen key labels.
 const keyLabels=Object.freeze(Object.fromEntries(Object.entries(mapping)
  .filter(([code])=>code.startsWith('Key')).map(([code,id])=>[id,code.slice(3)])));
 const dirs={KeyA:0,ArrowLeft:0,KeyD:1,ArrowRight:1,KeyW:2,ArrowUp:2,KeyS:3,ArrowDown:3};
 function stamp(e){
  const n=performance.now();
  const t=e?.timeStamp>1e12?e.timeStamp-performance.timeOrigin:e?.timeStamp;
  return Number.isFinite(t)&&t>0&&Math.abs(n-t)<9000?t:n
 }
 function radial(x,y,dead=.085){
  const mag=hypot(x,y);
  if(mag<=dead)return {x:0,y:0};
  // Radial dead zone, then a small lock near each cardinal axis for straight cuts.
  const v=min(1,(mag-dead)/(1-dead));
  if(Math.abs(x)<mag*.067)x=0;
  if(Math.abs(y)<mag*.067)y=0;
  const k=v/hypot(x,y);
  return {x:x*k,y:y*k}
 }
 // Pace paints on display timestamps. JS callbacks delivered a few ms
 // early/late must not turn a 60 Hz panel into alternating 16/33 ms draws.
 class DisplayClock {
  reset(){this.due=0;this.last=0;this.pulses=0;this.hz=0}
  constructor(){this.reset()}
  take(stamp,hz){
   this.pulses++;
   if(hz&&hz===this.hz&&stamp+.6<this.due)return false;
   const interval=hz?1000/hz:0;
   const missed=stamp-this.due;
   if(hz!==this.hz||!this.due||missed>interval*.8)this.due=stamp;
   this.due+=interval;this.hz=hz;
   this.refresh=this.last?min(100,stamp-this.last)/this.pulses:0;
   this.last=stamp;this.pulses=0;
   return true
  }
 }
 class Timeline {
  constructor(){this.reset()}
  reset(){
   this.events=[];this.press={};this.live={};this.axes={x:0,y:0};this.bits=0;this.now=-1
  }
  push(e){
   const q=this.events;
   e.t=max(e.t,q.length?q[q.length-1].t:-1);
   q.push(e);
   if(q.length>256)q.splice(0,1)
  }
  button(key,on,t){
   const mask=1<<buttons.indexOf(key);
   if(!!this.live[key]===on)return;
   this.live[key]=on;
   if(on)this.press[key]=t;
   const age=on?0:min(180,max(0,(t-this.press[key])/STEP));
   this.push({t,key,mask,on,age})
  }
  axis(x,y,t,sprint=false){this.push({x,y,t,sprint})}
  read(at=Infinity){
   const q=this.events;
   let n=0,tap=0,up;
   while(n<q.length&&q[n].t<=at){
    const e=q[n++];
    if(e.key){
     if(e.on){
      this.bits|=e.mask;tap|=e.mask;
      if(up)delete up[e.key]
     }else{
      this.bits&=~e.mask;
      if(e.key==='shoot'||e.key==='skill'){
       up=up||{};up[e.key]=round(e.age*100)/100
      }
     }
    }else this.axes=e
   }
   if(n)q.splice(0,n);
   this.now=at;
   const data={x:round(this.axes.x*1024)/1024,y:round(this.axes.y*1024)/1024};
   if(this.axes.sprint)data.sprint=true;
   if(tap)data.tap=tap;
   if(up)data.up=up;
   for(let i=0;i<buttons.length;i++)if(this.bits&1<<i)data[buttons[i]]=true;
   return data
  }
  age(key,now){return this.live[key]?max(0,now-this.press[key])/STEP:null}
 }
 // The returned continuous input is safe to use for one more tick after a packet.
 function hold(data){
  const {up,tap,...rest}=data;
  return rest
 }
 // Window size only changes control placement. A small window or a
 // coarse pointer alone does not turn a desktop into a phone.
 const isMobile=()=>navigator.userAgentData?.mobile||/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)||
  (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 function install({game,joystick,pad,ready,escape,help,unlock,enabled,sensitivity,keyMode='auto',paceMode='auto',paceChanged}){
  const deck=new Timeline(),cap=joystick.querySelector('#stick');
  const keys=new Set(),fingers=new Map(),members=Object.fromEntries(buttons.map(k=>[k,new Set()]));
  let owner=null,cx=0,cy=0,travel=1,turn=false,x=0,y=0;
  let sprint=false,outer=1;
  const gears=Array.from(game.querySelectorAll('[data-pace]'));
  function setPace(mode){
   paceMode=mode;
   for(const b of gears)b.setAttribute('aria-pressed',b.dataset.pace===mode);
   if(owner!==null)applySpeed(performance.now());
  }
  setPace(paceMode);
  for(const b of gears)b.onclick=()=>{
   if(!ready())return;
   setPace(b.dataset.pace);paceChanged?.(paceMode)
  };
  const shift=code=>code==='ShiftLeft'||code==='ShiftRight';
  const mobile=isMobile();
  let hardware=false;
  const autoKeys=()=>hardware||!mobile;
  function syncKeys(){
   const on=keyMode==='on'||(keyMode==='auto'&&autoKeys());
   game.classList.toggle('keyboard',on);
   document.body.classList.toggle('showsKeys',on)
  }
  const pc=()=>{if(!hardware){hardware=true;syncKeys()}};
  function setKeyMode(mode){keyMode=mode;syncKeys()}
  syncKeys();
  window.addEventListener('pointerdown',e=>{if(!mobile&&e.pointerType==='mouse')pc()},{passive:true,capture:true});
  const kb=(i)=>{for(const code of keys)if(dirs[code]===i)return 1;return 0};
  function direction(t){
   const dx=kb(1)-kb(0),dy=kb(3)-kb(2);
   deck.axis(x||dx,y||dy,t,sprint||keys.has('ShiftLeft')||keys.has('ShiftRight'))
  }
  function set(key,source,on,t){
   const set=members[key];
   if(on)set.add(source);else set.delete(source);
   deck.button(key,!!set.size,t);
   document.getElementById(key)?.classList.toggle('press',!!set.size);
   if(on)unlock?.()
  }
  function stop(t){
   owner=null;x=y=0;sprint=false;
   joystick.classList.remove('dragging','boost');cap.style.transform='';
   direction(t)
  }
  function reset(){
   keys.clear();fingers.clear();stop(performance.now());deck.reset();
   for(const k of buttons)members[k].clear();
   pad.querySelectorAll('.press').forEach(el=>el.classList.remove('press'))
  }
  let distance=0;
  function applySpeed(t){
   // Enter through the outer ring, exit through the inner ring. These
   // thresholds stay put regardless of sensitivity or direction.
   sprint=(x!==0||y!==0)&&(paceMode==='sprint'||paceMode==='auto'&&distance>=outer*(sprint?.83:1));
   joystick.classList.toggle('boost',sprint);
   direction(t);
   const radius=sprint?71:54;
   cap.style.transform='translate3d('+(x*radius).toFixed(1)+'%,'+(y*radius).toFixed(1)+'%,0)'
  }
  function move(e){
   if(e.pointerId!==owner)return;
   const dx=e.clientX-cx,dy=e.clientY-cy;
   const unit=radial((turn?dy:dx)/travel,(turn?-dx:dy)/travel);
   x=unit.x;y=unit.y;
   distance=hypot(dx,dy);
   applySpeed(stamp(e))
  }
  function grab(e){
   if(owner!==null||!ready()||!enabled('stick'))return;
   turn=matchMedia('(orientation: portrait)').matches;
   const j=joystick.getBoundingClientRect();
   if(!j.width)return;
   cx=j.left+j.width*.5;cy=j.top+j.height*.5;
   if(hypot(e.clientX-cx,e.clientY-cy)>j.width*.565)return;
   travel=j.width*.29/(sensitivity?.()||1);
   outer=.36*j.width;
   owner=e.pointerId;
   try{joystick.setPointerCapture(owner)}catch{}
   joystick.classList.add('dragging');move(e);unlock?.()
  }
  game.addEventListener('pointerdown',e=>{
   if(!ready()||e.button>0)return;
   const btn=e.target.closest('button');
   if(btn&&pad.contains(btn)){
    e.preventDefault();
    if(!enabled(btn.id))return;
    const id=e.pointerId;
    fingers.set(id,btn.id);
    try{btn.setPointerCapture(id)}catch{}
    set(btn.id,id,true,stamp(e));return
   }
   if(!btn&&(joystick.contains(e.target)||e.pointerType!=='mouse'||e.target===game)){
    grab(e)
   }
  });
  const finish=e=>{
   const id=e.pointerId,k=fingers.get(id),t=stamp(e);
   if(id===owner)stop(t);
   if(k){fingers.delete(id);set(k,id,false,t)}
  };
  // Capture at the window too, covering a pointer that ends beyond the canvas.
  window.addEventListener('pointermove',move,{passive:true});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(event,finish,true);
  window.addEventListener('keydown',e=>{
   if(!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.repeat&&(e.code==='KeyH'||e.code==='Slash')&&help?.()){
    e.preventDefault();pc();return
   }
   if(e.code==='Escape'&&!e.repeat&&escape()){e.preventDefault();return}
   if(!ready()||e.ctrlKey||e.metaKey||e.altKey)return;
   const k=mapping[e.code];
   if(!k&&dirs[e.code]==null&&!shift(e.code))return;
   pc();
   e.preventDefault();if(e.repeat||keys.has(e.code))return;
   keys.add(e.code);
   if(k){if(enabled(k))set(k,e.code,true,stamp(e))}
   else direction(stamp(e))
  });
  window.addEventListener('keyup',e=>{
   if(!keys.delete(e.code))return;
   const k=mapping[e.code];
   if(k)set(k,e.code,false,stamp(e));
   else direction(stamp(e))
  });
  window.addEventListener('blur',reset);
  window.addEventListener('orientationchange',reset);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)reset()});
  game.addEventListener('contextmenu',e=>e.preventDefault());
  function rebase(at){
   for(const key of buttons)if(deck.live[key])deck.press[key]=Math.max(at,deck.press[key])
  }
  return {autoKeys,setKeyMode,rebase,read:t=>deck.read(t),age:(key,t)=>deck.age(key,t),reset,get stick(){return {x,y}}}
 }
 globalThis.Controls=Object.freeze({DisplayClock,Timeline,radial,STEP,isMobile,install,hold,mapping,keyLabels});
})();
