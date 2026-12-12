'use strict';
importScripts('./bundle-version.js');
const root=self.registration.scope;
const prefix='rim-rush:'+root+':';
const store=prefix+RELEASE;
const urls=FILES.map(name=>new URL(name,root).href);
const allowed=new Set(urls);
// The match does not depend on the cache. Only install a complete, consistent
// release, and let active matches finish before activating an updated version.
self.addEventListener('install',event=>{
 event.waitUntil(caches.open(store).then(cache=>cache.addAll(urls.map(url=>new Request(url,{cache:'reload'})))))
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==store).map(k=>caches.delete(k)));
  await self.clients.claim();
 })())
});
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET'||!event.request.url.startsWith(root))return;
 const url=new URL(event.request.url);url.hash='';url.search='';
 const resource=url.href===root?root+'index.html':url.href;
 if(!allowed.has(resource))return;
 event.respondWith((async()=>{
  const cached=await caches.match(resource,{cacheName:store});
  return cached||fetch(event.request)
 })())
});
