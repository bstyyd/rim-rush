// Optional rebuild of the small WebP previews. The full-size artwork stays intact.
// Run with sharp available to Node. No native image library is needed at runtime.
'use strict';
const fs=require('node:fs'),path=require('node:path'),sharp=require('sharp');
const asset=name=>path.resolve(__dirname,'../assets/'+name+'.webp');
async function render(){
 const store=async(image,name,quality)=>{
  const result=await image.webp({quality,effort:6,alphaQuality:90}).toBuffer();
  fs.writeFileSync(asset(name),result);
  console.log(name,result.length)
 };
 for(const id of [0,1])await store(sharp(asset('p'+id)).resize(364),'opening'+id,75);
 const tile=112;
 for(let row=0;row<4;row++){
  const pictures=[];
  for(let i=0;i<10;i++){
   const id=10*row+i;if(id>=39)break;
   const input=await sharp(asset('h'+id)).resize(tile,tile,{fit:'contain',background:'#00000000'}).png().toBuffer();
   pictures.push({input,left:i*tile,top:0})
  }
  await store(sharp({create:{width:tile*10,height:tile,channels:4,background:'#00000000'}}).composite(pictures),'picks'+row,75)
 }
 for(const [key,cols] of [['skills',3],['ultimate',4],['heat',4]]){
  await store(sharp(asset(key)).resize(96*cols),'mini'+key,73)
 }
}
render().catch(e=>{console.error(e);process.exitCode=1});
