const cacheName = 'daily-home-v1';
const shell = ['./','./index.html','./home.css','./home.js','./manifest.webmanifest','./icon-180.png','./icon-192.png','./icon-512.png'];
self.addEventListener('install', e=>e.waitUntil((async()=>{
  const cache = await caches.open(cacheName);
  await cache.addAll(shell.map(url=>new Request(url,{cache:'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate', e=>e.waitUntil((async()=>{
  for(const name of await caches.keys()){
    if(name.startsWith('daily-home-') && name!==cacheName) await caches.delete(name);
  }
  await self.clients.claim();
})()));
self.addEventListener('fetch', e=>{
  if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    return await cache.match(e.request,{ignoreSearch:true}) || fetch(e.request);
  })());
});
