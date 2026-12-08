const CACHE='magistergaffiot-shell-0.1.13';const SHELL=['./','./index.html','./style.css','./app.mjs','./core.mjs','./translation.mjs','./bergamot.mjs','./page-index.mjs','./dictionary-worker.mjs','./morph-worker.js','./manifest.webmanifest','./icon.svg','./fonts/GentiumPlus-Regular.ttf','./fonts/GentiumPlus-Italic.ttf','./fonts/GentiumPlus-Bold.ttf','./fonts/GentiumPlus-BoldItalic.ttf','./fonts/OFL.txt'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL.map(path=>new Request(path,{cache:'reload'}))))));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith('magistergaffiot-shell-')&&key!==CACHE)await caches.delete(key);await self.clients.claim();})()));
self.addEventListener('fetch',event=>{if(event.request.method!=='GET')return;const url=new URL(event.request.url),scope=new URL(self.registration.scope);if(url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname))return;
if(event.request.mode==='navigate'&&(url.pathname===scope.pathname||url.pathname===new URL('./index.html',scope).pathname)){event.respondWith(caches.open(CACHE).then(cache=>cache.match(new URL('./index.html',scope).href).then(hit=>hit||fetch(event.request))));return;}
const optional=['translator-worker.js','bergamot-translator-worker.js','bergamot-translator-worker.wasm'];
if(optional.some(name=>new URL('./build/bergamot/worker/'+name,scope).href===url.href)){
  event.respondWith(caches.open('magistergaffiot-bergamot-0.4.9-e7957fc4').then(async cache=>{
    const installed=await cache.match(new URL('./build/bergamot/assets.json',scope).href);
    if(installed){const hit=await cache.match(event.request);if(hit)return hit;}
    return new Response('Motor no instalado',{status:503});
  }));return;
}
if(!SHELL.some(path=>new URL(path,scope).href===url.href))return;
event.respondWith(caches.open(CACHE).then(cache=>cache.match(event.request).then(hit=>hit||fetch(event.request))));});

self.addEventListener('message',event=>{if(event.data?.type==='MAGISTERGAFFIOT_ACTIVATE')event.waitUntil(self.skipWaiting());});
