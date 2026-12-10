const cacheName='panelcraft-assets-v4';
const voiceCacheName='panelcraft-flite-0.1.1';
const files=[
  './','./index.html','./mark.svg','./manifest.webmanifest','./studio.css','./studio.js',
  './project.js','./renderer.js','./backgrounds.js','./cast.js','./animatic.js','./screenplay.js',
  './workspace.js','./drafting.js','./timeline.js','./timeline.css','./review.js','./review.css',
  './deck.js','./collaboration.js','./collaboration.css','./font-library.js','./motion.js','./dialogue.js',
  './custom-assets.js','./custom-animation.js','./custom-animation.css','./custom-keyframes.js','./scene-export.js','./voice-effects.js'
];
const staticUrls=new Set(files.map(file=>new URL(file,self.registration.scope).pathname));
const voicePath=new URL('./vendor/flite/',self.registration.scope).pathname;

self.addEventListener('install',event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(files)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('panelcraft-assets-')&&key!==cacheName).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  const {request}=event;
  const url=new URL(request.url);
  if (request.method!=='GET' || url.origin!==self.location.origin) return;
  if (url.pathname.startsWith(voicePath) && /\.(?:wasm|js|mjs)$/.test(url.pathname)) {
    event.respondWith((async()=>{
      const cache=await caches.open(voiceCacheName);
      const cached=await cache.match(request);
      if (cached) return cached;
      const response=await fetch(request);
      if (response.ok) await cache.put(request,response.clone()).catch(()=>{});
      return response;
    })());
    return;
  }
  if (!staticUrls.has(url.pathname)) return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    try {
      const response=await fetch(request);
      if (response.ok) {
        await cache.put(request,response.clone());
        return response;
      }
      return await cache.match(request) || response;
    } catch {
      return await cache.match(request,{ignoreSearch:true}) || (request.mode==='navigate' && await cache.match('./')) || Response.error();
    }
  })());
});
