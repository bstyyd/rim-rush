'use strict';
importScripts('./bundle-version.js');
const root=self.registration.scope;
const prefix='rim-rush:'+root+':';
const store=prefix+RELEASE;
const urls=FILES.map(name=>new URL(name,root).href);
const allowed=new Set(urls);

// Reject a mixture of files from two Pages deployments. Text files on a
// Windows development checkout can use CRLF. Match the build's normalization.
async function verified(response,i){
 if(!response||response.status!==200)return false;
 let data=await response.clone().arrayBuffer();
 if(!/\.(?:mp3|webp|png)$/.test(FILES[i])){
  const str=new TextDecoder('utf-8',{ignoreBOM:true}).decode(data);
  data=new TextEncoder().encode(str.replaceAll('\r\n','\n'))
 }
 const digest=await crypto.subtle.digest('SHA-256',data);
 return btoa(String.fromCharCode(...new Uint8Array(digest)))===SUMS[i]
}
async function install(){
 const dest=await caches.open(store);
 const previous=(await caches.keys()).filter(k=>k.startsWith(prefix)&&k!==store);
 const prior=previous.length?await caches.open(previous[previous.length-1]):null;
 let cursor=0;
 async function copy(i){
  const url=urls[i];
  // Reuse successful partial downloads and unchanged pictures or music.
  if(await verified(await dest.match(url),i))return;
  if(prior){
   const old=await prior.match(url);
   if(await verified(old,i))return dest.put(url,old)
  }
  for(let attempt=0;attempt<3;attempt++){
   let response;
   try{response=await fetch(url,{cache:attempt?'reload':'force-cache',priority:'low'})}
   catch(e){if(attempt===2)throw e}
   if(await verified(response,i))return dest.put(url,response);
   if(attempt===1)await new Promise(resolve=>setTimeout(resolve,850))
  }
  throw Error('Incomplete release: '+FILES[i])
 }
 // Leave connections available for the current court and song. Installing a
 // worker never replaces the active version in the middle of a match.
 async function worker(){
  while(cursor<urls.length)await copy(cursor++)
 }
 await Promise.all(Array.from({length:5},worker))
}
self.addEventListener('install',e=>e.waitUntil(install()));
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==store).map(k=>caches.delete(k)));
  await self.clients.claim()
 })())
});

// Some mobile audio elements check that partial MP3 reads are available.
async function sliceAudio(response,range){
 const match=/^bytes=(\d*)-(\d*)$/.exec(range);
 if(!match||(!match[1]&&!match[2]))return response;
 const data=await response.arrayBuffer(),size=data.byteLength;
 const start=match[1]?Number(match[1]):Math.max(0,size-Number(match[2]));
 const end=match[1]&&match[2]?Math.min(size-1,Number(match[2])):size-1;
 if(start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
 return new Response(data.slice(start,end+1),{status:206,headers:{
  'Content-Type':'audio/mpeg','Accept-Ranges':'bytes','Content-Length':String(end-start+1),
  'Content-Range':'bytes '+start+'-'+end+'/'+size
 }})
}
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET'||!event.request.url.startsWith(root))return;
 const url=new URL(event.request.url);url.hash='';url.search='';
 const resource=url.href===root?root+'index.html':url.href;
 if(!allowed.has(resource))return;
 event.respondWith((async()=>{
  const cached=await caches.match(resource,{cacheName:store});
  if(!cached)return fetch(event.request);
  const range=event.request.headers.get('range');
  return range&&resource.endsWith('.mp3')?sliceAudio(cached,range):cached
 })())
});
