// Every available pairing must have a genuine route through each practice drill.
// Only send normal controls. The chase drill permits different jump cues because
// different matchups have different reach, elevation and release points.
const assert=require('node:assert/strict');
for(const name of ['players','motion','signatures','hoops','ai'])require('../src/'+name);
function qualify(lesson,me,them,delay){
 const s=Hoops.create(me.id,them.id,{mode:'gym',gym:{lesson}}),g=s.gym;
 for(let n=0;n<520&&!g.result;n++){
  const [p,q]=s.p;
  const input=lesson===1?{post:n===62,burst:n===81}:
   lesson===2?{post:n===29,x:n>=35&&n<63?1:0,shoot:n>=69&&(!p.act||p.act.t<p.act.center-1)}:
   lesson===3?{x:n>=45?-1:0,sprint:n>=45,shoot:q.act?.t===delay}:{burst:true};
  Hoops.step(s,input,CPU.cpu(s,1))
 }
 assert.equal(g.tries,1);
 if(lesson===3&&g.success)assert.equal(s.stats[0].blocks,1);
 return g.success
}
const jumps=[12,7,10,14,16,9,6,17,19,2,4,15,20,24];
const names=['','protect','post','chase','contest'];
for(const lesson of [1,2,3,4]){
 let n=0;
 for(const me of Players)for(const them of Players){
  const ok=lesson===3?jumps.some(dt=>qualify(lesson,me,them,dt)):qualify(lesson,me,them);
  assert.ok(ok,names[lesson]+': '+me.title+' vs '+them.title);
  n++
 }
 console.log(names[lesson],n,'pairings passed')
}
