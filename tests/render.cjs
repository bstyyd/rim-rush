// The windmill and its afterimages briefly overlap at the apex. Exercise the
// real rendering path and the offscreen layers on both phone pixel densities.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const url=process.env.GAME_URL||'http://127.0.0.1:38177/rim-rush/';
const server=process.env.GAME_URL?null:require('./preview.cjs');
async function verify(){
 const browser=await chromium.launch({channel:'chrome'});
 try{
  for(const scale of [1,2]){
   const errors=[];
   const page=await browser.newPage({isMobile:true,userAgent:'Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Mobile Safari/537.36',hasTouch:true,viewport:{width:848,height:392},deviceScaleFactor:scale,serviceWorkers:'block'});
   page.on('pageerror',err=>errors.push(err.message));
   await page.goto(url);
   const result=await page.evaluate(async()=>{
    const fresh=fn=>{
     const first=fn();
     first.dispatchEvent(new Event('contextlost'));
     const next=fn();
     return first!==next&&next===fn()
    };
    const floor=fresh(()=>Arena.plankFloor());
    const kit=fresh(()=>Athletes.shirtSprite(Athletes.uniforms[27],1));
    const ctx=document.createElement('canvas').getContext('2d');
    const venue=Arena.createVenue(ctx,false);
    const sample=Hoops.create(27,18,{seed:8});
    let board;
    ctx.drawImage=img=>{board=img};
    const glass=fresh(()=>{venue.hoop(sample,0);return board});
    choices=[27,18];changeMap(8);
    await Promise.all([faceAt(27),faceAt(18),getStage(8)].map(img=>img.decode()));
    Renderer.tune('high');start();paused=true;countdown=0;
    state=Hoops.create(27,18,{seed:7424318,mode:'gym',gym:{spot:1}});
    const canvas=document.getElementById('court'),pen=canvas.getContext('2d');
    let losses=0,empty=0;
    canvas.addEventListener('contextlost',()=>losses++);
    const frame=()=>new Promise(requestAnimationFrame);
    for(let i=0;i<72;i++){
     Hoops.step(state,{skill:i===7},{shoot:i===35});
     for(const e of state.events)gameEvent(e);
     Renderer.paint(state,1000/60);
     if(i>=47&&i<=58){
      const pixel=pen.getImageData(canvas.width/2,canvas.height/2,1,1).data;
      if(!pixel[3]||!(pixel[0]+pixel[1]+pixel[2]))empty++
     }
     if(i%3===0||i>=44)await frame()
    }
    return {floor,kit,glass,losses,empty,width:canvas.width,dunks:state.stats[0].dunks}
   });
   assert.deepEqual(errors,[]);
   assert.deepEqual(result,{floor:true,kit:true,glass:true,losses:0,empty:0,width:848*scale,dunks:1});
   console.log('Windmill and canvas recovery passed',result);
   if(scale===2){
    const mobile=await page.evaluate(()=>{
     Renderer.tune('auto');
     const paint=()=>Renderer.paint(state,100,0,0,false,null,1000/90);
     paint();
     const early=Renderer.metrics(),rates=[Renderer.rate(false,false),Renderer.rate(false,true)];
     for(let i=0;i<906;i++)paint();
     const long=Renderer.metrics();
     const court=document.getElementById('court');
     court.dispatchEvent(new Event('contextlost'));paint();
     court.dispatchEvent(new Event('contextrestored'));paint();
     const recovered=Renderer.metrics().lite&&court.getContext('2d').getImageData(100,100,1,1).data[2]>0;
     Renderer.tune('economy');paint();rates.push(Renderer.rate(false,false));
     Renderer.tune('high');paint();
     return {early,long,rates,recovered,hd:document.getElementById('court').width};
    });
    assert.deepEqual(mobile.rates,[60,30,30]);
    assert.ok(mobile.early.width<848*1.6&&!mobile.early.resting);
    assert.ok(mobile.long.width<mobile.early.width&&mobile.long.resting);
    assert.equal(mobile.hd,1696);assert.ok(mobile.recovered);
    const maxError=await page.evaluate(()=>{
     const canvas=document.createElement('canvas');
     canvas.width=240;canvas.height=300;
     const c=canvas.getContext('2d',{willReadFrequently:true});
     const render=(p,bake)=>{
      c.clearRect(0,0,240,300);c.save();c.translate(120,260);
      Athletes.draw(c,p,0,null,false,Athletes.standing(p),bake);c.restore();
      return c.getImageData(0,0,240,300).data
     };
     return Math.max(...Players.map(({id})=>{
      const p=Hoops.create(id,1).p[0],vector=render(p,false),sheet=render(p,true);
      let pixels=0,diff=0;
      for(let i=0;i<vector.length;i+=4){
       if(!vector[i+3]&&!sheet[i+3])continue;
       pixels++;
       for(let k=0;k<4;k++)diff+=Math.abs(vector[i+k]-sheet[i+k])
      }
      return diff/(pixels*4)
     }))
    });
    console.log('Worst mean channel difference across all kits',maxError);
    assert.ok(maxError<12);
    console.log('Mobile render budget passed',mobile)
   }
   await page.close()
  }
 }finally{server?.close();await browser.close()}
}
verify().catch(e=>{console.error(e);server?.close();process.exitCode=1});
