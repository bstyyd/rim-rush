// Individual footwork, release and defensive animations share court-space targets.
(() => {
 'use strict';
 const {abs,min,max,sign,sin,PI}=Math,{clamp,ease,bell,distance:dist}=Motion,C=Court;
 // Delay to plant, time to green center, forward displacement, lateral displacement,
 // lift, release type, arc adjustment. A step back can move a shot behind the line.
 const jumps={
  // Awakening follow-ups. These have their own plant, travel and lift.
  curl3:[13,21,-28,100,44,'slide',1],snap3:[10,25,-144,24,47,'snap',5],
  sway3:[17,26,-107,114,51,'double',6],pivotFade:[16,27,-92,34,71,'turn',4],
  tower:[10,26,-14,87,70,'high',6],stutter:[21,23,71,56,51,'cross',3],
  window:[13,25,54,84,51,'bank',9],wrongfoot:[9,22,146,0,54,'runner',18],
  switch:[19,24,196,0,77,'finish',8],anchorHook:[15,27,112,0,61,'hook',11],
  upUnder:[21,25,138,0,50,'pivot',7],
  fade:[8,32,-118,0,63,'fade',2],phantom:[11,29,-161,53,74,'fade',4],
  turn:[15,32,-49,0,54,'turn',7],quick:[0,23,17,0,34,'snap',-3],
  corner:[13,26,-70,0,43,'slide',0],side:[12,30,-99,108,55,'slide',2],
  hesitate:[18,32,-105,0,47,'fake',3],euro:[19,25,211,0,57,'runner',11],
  air:[10,31,-128,33,90,'fade',4],deep:[7,22,-52,15,33,'snap',8],
  skyhook:[12,28,118,0,36,'hook',10],answer:[20,24,44,99,62,'cross',4],
  pull:[0,24,6,0,74,'pull',0],reap:[10,26,19,94,56,'high',3],
  harden:[18,29,-173,46,47,'double',5],babyhook:[14,25,169,0,52,'hook',8],
  bird:[6,31,-8,17,48,'high',11],dream:[23,25,140,0,64,'pivot',8],
  glass:[11,30,7,63,45,'bank',5],dirk:[10,32,-88,13,64,'knee',7],
  runner:[8,24,160,0,53,'runner',9],snakepull:[15,24,100,70,46,'cross',1],
  rose:[13,27,268,0,80,'finish',5],lin:[11,26,213,0,65,'finish',5],
  jelly:[17,26,199,0,66,'finish',6],clutch:[13,28,-51,94,60,'fade',6],
  sombor:[12,34,-95,77,43,'sombor',15],luka:[20,32,-137,81,45,'double',6]
 };
 const slams={
  // [finishing radius, drive distance, primary animation, lateral feint]
  reverseCut:[320,327,'reverse',116],wheel:[301,341,'windmill',96],powerRoll:[281,294,'crush',59],
  freight:[270,310,'freight',0],inferno:[345,359,'inferno',19],
  lob:[411,310,'lob',47],hammer:[377,313,'hammer',21],crush:[310,332,'crush',41],
  wingdunk:[275,339,'glider',108],worm:[304,312,'two',29],orbit:[362,345,'windmill',66],
  flashdrive:[271,347,'reverse',123],thunder:[330,361,'tomahawk',21],greek:[352,389,'glider',111]
 };
 const defense={
  // Mechanics are shared only where the reads are alike. Parameters tune reach,
  // vertical hang time, recovery or the optimal height of the steal.
  block:{
   chase:[72,'chase'],shadow:[115,'shadow'],close:[92,'close'],wall:[0,'wall'],
   snatch:[18,'snatch'],swat:[11,'swat'],greatwall:[-43,'wall'],anchor:[8,'swat'],
   lift:[55,'swat'],stretch:[94,'close'],mirror:[29,'snatch'],vertical:[-18,'wall'],
   screen:[77,'close'],skywall:[41,'jump'],flashblock:[102,'chase'],leap:[71,'jump'],
   spring:[48,'swat'],erasure:[138,'shadow']
  },
  cut:{
   strip:[80,20,198],intercept:[100,21,159],pick:[74,18,151],deny:[85,22,161],flash:[109,16,182],
   pounce:[113,19,198],dig:[87,19,135],quickpick:[84,14,149],hookcut:[51,22,166],
   read:[122,21,170],ambush:[91,19,190],trap:[114,20,163],poke:[86,15,146],
   clamp:[83,16,152],gamble:[109,20,158],tip:[94,16,148],claw:[119,21,189],swipe:[73,20,195]
  },
  box:{body:193,box:269,boxread:234}
 };
 const blockStyle=d=>defense.block[d?.form]?.[1]||d?.form;
 function shooting(p,style,v,shift){
  let [delay,tempo,reach,lane,rise,form,loft]=jumps[style];
  const i=p.side,gap=abs(C.rim[i]-p.x),r=dist(p,C.rim[i],0,1.46);
  lane*=shift;
  if(['curl3','sway3','tower','stutter'].includes(style)&&abs(p.y)>54)lane=-sign(p.y)*abs(lane);
  if(style==='corner'){
   lane=clamp(shift*222-p.y,-214,214);
   if(abs(p.y+lane)<C.corner)lane=shift*218-p.y
  }
  if(form==='finish'&&r>413){
   form=style==='jelly'?'cross':style==='lin'?'pull':'runner';
   if(form!=='runner'){lane=style==='jelly'?shift*78:0;reach=style==='lin'?3:-47;rise=53}
  }
  if(['finish','runner','hook','pivot'].includes(form)){
   const stop=form==='hook'||form==='pivot'?120:style==='lin'?117:form==='runner'?94:52;
   reach=clamp(gap-stop,-53,reach);
   lane=clamp(-p.y,-181,181);
   if(form==='hook'||form==='pivot')lane+=shift*23
  }
  if(form==='bank'){
   lane=clamp(shift*108-p.y,-96,96);
   reach=clamp(gap-228,-75,78)
  }
  if(style==='switch'||style==='upUnder')lane+=shift*39;
  if(style==='anchorHook')lane-=shift*67;
  if(form==='cross'&&v===3&&style!=='jelly')reach*=1.16;
  // Keep the same input cadence but scale plant, stride and lift to the player.
  if(Cards[p.pick]?.chain?.style===style){
   const u=starOf(p),stride=clamp((u.cm-198)*.003+(u.pace-85)*.002,-.1,.11);
   delay+=Math.round(clamp((87-u.handle)/8,-2,3));
   tempo+=Math.round(clamp((u.release-32)/3,-2,3));
   rise+=clamp((u.dunk-85)*.26,-6,4);
   if(!['hook','pivot','finish','runner','bank'].includes(form))reach*=1+stride;
   if(form!=='bank')lane*=1+stride*.5
  }
  if(p.hot){
   if([1,11,12,18,26].includes(p.id))rise+=13;
   if([1,4,11,12,19,38].includes(p.id))reach*=1.18;
   if(p.id===30)tempo-=3
  }
  return {delay,tempo,reach,lane,rise,form,loft}
 }
 function lateral(a,k){
  if(k>=1)return 0;
  const stage=sin(k*2*PI);
  if(a.style==='stutter')return sin(4*PI*k)*54*(1-k*.42);
  if(a.style==='switch')return stage*75;
  if(a.style==='curl3')return -sin(PI*k)*50;
  if(a.style==='upUnder')return sin(PI*k*3)*62;
  if(a.style==='pivotFade')return -stage*54;
  switch(a.motion){
   case 'cross':return stage*(a.style==='answer'?93:65);
   case 'runner':return stage*(a.style==='euro'?61:21);
   case 'pivot':return sin(k*PI*3)*54;
   case 'finish':return stage*(a.style==='jelly'?81:56);
   case 'hook':return sin(k*PI)*(a.style==='babyhook'?47:20);
   case 'turn':return stage*35;
   case 'double':return -23*stage;
   default:return 0
  }
 }
 function progress(a,k,drift){
  if(a.motion==='finish'||a.motion==='runner'||a.motion==='hook')return .74*k**1.31+.26*drift;
  if(a.motion==='double')return .58*ease(k*2)+.42*ease(k*2-1);
  if(['knee','sombor','fade'].includes(a.motion))return .46*ease(k)+.54*drift;
  if(a.special&&a.delay)return ease(k);
  return drift
 }
 function ability(s,p,a,r){
  let {raw,shade,extraRange}=r;
  const {id,hot,side}=p;
  const mid=r.mid,three=r.worth===3,close=r.close,planted=r.set,skill=!!a.special;
  const fast=p.turn>0;
  switch(id){
   case 12:if(!three){shade*=.69;if(close)raw+=6}break;
   case 13:if(three){extraRange+=148;if(skill||a.braked)raw+=4}break;
   case 14:if(close||planted&&mid)shade*=.73;break;
   case 15:if(close)raw+=7;break;
   case 16:if(fast&&mid)raw+=11;break;
   case 17:if(s.score[side]<s.score[1-side])raw+=9;break;
   case 18:if(mid)shade*=.54;break;
   case 19:if(three&&p.retreat)raw+=13;break;
   case 21:if(planted||r.tight)raw+=9;break;
   case 24:if(close||skill)shade*=.74;break;
   case 25:if(mid&&abs(p.y)>46)raw+=11;break;
   case 26:if(!close)shade*=.61;break;
   case 28:if(s.shotClock>=420)raw+=9;break;
   case 29:if(!three&&fast)raw+=9;break;
   case 30:if(mid&&(fast||planted||a.braked))raw+=10;break;
   case 31:if(skill&&a.motion==='finish')shade*=.61;break;
   case 33:raw+=min(3,s.stats[side].streak)*(hot?8:5);break;
   case 34:if(close)shade*=.47;break;
   case 35:if(hot&&r.tight)raw+=12;break;
   case 37:if(close||hot&&planted)raw+=10;break;
   case 38:if(three&&p.retreat)raw+=10;break
  }
  if(skill&&['fade','double','hook','pivot','knee','sombor','cross'].includes(a.motion))shade*=.74;
  if(skill&&[13,19,38].includes(id))extraRange+=98;
  if(skill&&id===21)extraRange+=58;
  if(hot){
   if([13,18,19,26,38].includes(id))extraRange+=144;
   if([14,17,18,21,24,25,26,28,31,34,35,37].includes(id))shade*=.67;
   if(id===38&&r.tight)shade*=.49;
   if(three&&[13,17,21,28].includes(id))raw+=10
  }
  return {raw,shade,extraRange}
 }
 // Light the passive on an actual opportunity. A name alone is not an activation.
 // Each row corresponds to a handling, shot or coverage rule in the simulation.
 function spotlight(s,p){
  if(s.mode==='rack')return false;
  const a=p.act,id=p.id,kind=a?.kind,own=s.owner===p.side,shot=kind==='shot'&&!a.released;
  const three=shot&&Motion.value(p)===3,close=shot&&dist(p,C.rim[p.side],0,2.14)<=205;
  const mid=shot&&!three&&!close,dash=kind==='dash',jump=kind==='block',board=kind==='board';
  const lead=s.score[p.side]-s.score[1-p.side];
  const tight=abs(lead)<=2&&(s.time<1220||max(...s.score)>=7);
  const cutting=s.p[1-p.side].act?.kind==='steal';
  switch(id){
   case 0:case 10:case 20:return own&&p.burst>0&&p.drive>.6&&!p.post;
   case 1:return mid;
   case 2:return three&&(p.fresh>0||a.planted);
   case 3:return mid;
   case 4:return kind==='steal'||kind==='dunk'&&a.form==='windmill';
   case 5:return dash&&a.form==='snake'||shot&&p.turn>0&&!three;
   case 6:return jump||board||kind==='dunk'&&a.putback;
   case 7:return three&&abs(p.y)>=172;
   case 8:return p.post>0||shot&&(a.style==='hesitate'||tight||cutting);
   case 9:return board;
   case 11:return mid||shot&&tight;
   case 12:return shot&&!three;
   case 13:return three&&(dist(p,C.rim[p.side],0,2.14)>565||a.braked);
   case 14:return close||mid&&a.planted||jump;
   case 15:return p.post>0||p.stance>=8||kind==='dunk';
   case 16:return dash&&a.form!=='rim'||mid&&p.turn>0;
   case 17:return shot&&lead<0;
   case 18:return mid||shot&&a.style==='reap';
   case 19:return three&&p.retreat>0||dash&&a.backward;
   case 21:return shot&&(a.planted||tight);
   case 22:return p.stance>4&&p.drive>.24||p.burst>0;
   case 23:return board||jump||kind==='dunk'&&a.putback;
   case 24:return p.post>0||dash&&a.form==='spin'||shot&&(close||a.special);
   case 25:return mid&&abs(p.y)>46||shot&&a.style==='glass';
   case 26:return shot&&!close;
   case 27:return kind==='dunk';
   case 28:return own&&s.shotClock>=420&&(p.drive>.5||shot);
   case 29:return jump||close&&p.turn>0;
   case 30:return mid&&(p.turn>0||a.planted||a.braked)||own&&cutting;
   case 31:return dash||p.turn>0&&kind==='dunk'||shot&&a.special;
   case 32:return p.burst>0&&p.drive>.5||dash&&a.finish;
   case 33:return shot&&s.stats[p.side].streak>0;
   case 34:return dash&&!a.finish||close;
   case 35:return p.stance>=7||own&&cutting;
   case 36:return dash||kind==='dunk';
   case 37:return close;
   case 38:return three&&p.retreat>0||dash&&a.backward;
   default:return false
  }
 }
 const shootingSkills=Object.keys(jumps);
 globalThis.Signatures=Object.freeze({jumps,slams,defense,blockStyle,shootingSkills,shooting,lateral,progress,ability,spotlight})
})();
