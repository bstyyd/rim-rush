// One executable practice string per roster slot. Times are simulation ticks,
// so hit-stop, screen refresh rate and slow devices do not change the route.
// Each entry contains initial spacing, end tick, expected hits and timed button presses.
(() => {
 'use strict';
 const routes=[
  [120,141,5,[0,'atk',41],[41,'s2'],[84,'s1']],
  [110,176,6,[0,'s1'],[31,'s2'],[71,'atk',60]],
  [207,133,8,[0,'s1'],[23,'ult']],
  [180,120,4,[0,'s1'],[36,'atk',25],[61,'s2']],
  [218,144,3,[0,'s1'],[32,'s2'],[67,'ult']],
  [238,122,3,[0,'s2'],[22,'s1'],[53,'ult']],
  [104,163,3,[0,'s1'],[39,'s2'],[85,'ult']],
  [346,131,3,[0,'s1'],[18,'s2'],[52,'ult']],
  [170,183,6,[0,'s1'],[41,'s2'],[79,'atk',66]],
  [194,136,3,[0,'s2'],[32,'s1'],[59,'ult']],
  [330,120,4,[0,'s2'],[43,'ult']],
  [119,118,7,[0,'atk',24],[25,'ult']]
 ].map(([gap,end,hits,...steps])=>({gap,end,hits,steps}));
 function place(s){
  const half=routes[s.p[0].id].gap/2;
  s.p[0].x=640-half;s.p[1].x=640+half
 }
 function inputs(id,t){
  const own={};
  for(const [start,key,span=1] of routes[id].steps)if(t>=start&&t<start+span)own[key]=true;
  // The defensive opener needs an actual incoming attack.
  const foe=id===6&&t===4?{atk:true}:{};
  return [own,foe]
 }
 globalThis.Drills={routes,place,inputs}
})();
