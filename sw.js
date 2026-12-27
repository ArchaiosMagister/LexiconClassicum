const CACHE='magistergaffiot-shell-lexicon-classicum-v1.4.1-3d83c5cb-a2326241-agrupacion1:'+self.registration.scope;const SHELL=['./reading-groups.mjs','./concordance-la.json.gz','./concordance-grc.json.gz','./concordance.mjs','./corpus-use.mjs','./word-use.mjs','./perseus-la.json.gz','./perseus-grc.json.gz','./dictionary-pins.mjs','./dictionary-history.mjs','./dictionary-updates.mjs','./latin-display.mjs','./school-search.mjs','./people.mjs','./person-index.mjs','./corpus-lexicon.mjs','./school-note-data.mjs','./revised-latin.mjs','./recovery.mjs','./reference-assets.mjs','./study-view.mjs','./school-analysis.mjs','./vocabulary-client.mjs','./spanish-senses.mjs','./vocabulary.mjs','./vocabulary-worker.mjs','./collatinus-gloss.js','./portable-identity.mjs','./portable-greek-citation.mjs','./portable-analysis.mjs','./portable-glosses.mjs','./search-suggestions.mjs','./local-resources.mjs','./vendor/morpheus/Alpheios-UPSTREAM-LICENSE','./vendor/morpheus/libmorpheus-data-NOTICE','./vendor/morpheus/libmorpheus-data-LICENSE','./vendor/morpheus/MORPHEUS-DATA.json','./latin-enunciation.mjs','./app-lexicon.mjs','./lexicon-classicum.mjs','./bailly-meanings.mjs','./bilingual.css','./bilingual-ui.mjs','./bailly-reader-view.mjs','./paradigm-view.mjs','./lexicon-paradigms.mjs','./greek-paradigms.mjs','./greek-paradigms-worker.mjs','./latin-paradigms-worker.js','./lexicon-compounds-rho.mjs','./morpheus-pack.mjs','./morpheus-store.mjs','./morpheus-reader.mjs','./morpheus-worker.mjs','./','./index.html','./style.css','./app.mjs','./core.mjs','./reading-tools.mjs','./reader-ui.mjs','./translation.mjs','./online-translation.mjs','./bergamot.mjs','./page-index.mjs','./pdf-runtime.mjs','./pdf-viewer.mjs','./dictionary-worker.mjs','./morph-worker.js','./bailly-install.mjs','./bailly-store.mjs','./bailly-worker.mjs','./bailly-editorial.mjs','./lexicon-normalizers.mjs','./bailly-candidates.mjs','./bailly-font.mjs','./greek-query.mjs','./lexicon-storage.mjs','./lexicon-contract.mjs','./lexicon-greek-tags.mjs','./lexicon-compounds.mjs','./lexicon-entry-evidence.mjs','./lexicon-core.mjs','./latin-family-candidates.mjs','./eulexis-worker.mjs','./eulexis-data.mjs','./eulexis-pack-pin.mjs','./vendor/eulexis/greek.js','./vendor/eulexis/greek-tagged.js','./vendor/eulexis/GPL-3.txt','./vendor/eulexis/PROVENANCE.md','./manifest.webmanifest','./icon.svg','./icon-192.png','./icon-512.png','./fonts/GentiumPlus-Regular.ttf','./fonts/GentiumPlus-Italic.ttf','./fonts/GentiumPlus-Bold.ttf','./fonts/GentiumPlus-BoldItalic.ttf','./fonts/OFL.txt'];
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 try{
  for(let i=0;i<SHELL.length;i+=8){
   await cache.addAll(SHELL.slice(i,i+8).map(path=>new Request(path,{cache:'no-cache'})));
  }
 }catch(error){await caches.delete(CACHE);throw error;}
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 await self.clients.claim();
 const index=new URL('./index.html',self.registration.scope).href;
 for(const key of await caches.keys()){
  if(key===CACHE||!key.startsWith('magistergaffiot-shell-'))continue;
  if(await (await caches.open(key)).match(index))await caches.delete(key);
 }
})()));
self.addEventListener('fetch',event=>{if(event.request.method!=='GET')return;const url=new URL(event.request.url),scope=new URL(self.registration.scope);if(url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname))return;
if(event.request.mode==='navigate'&&(url.pathname===scope.pathname||url.pathname===new URL('./index.html',scope).pathname)){event.respondWith(caches.open(CACHE).then(cache=>cache.match(new URL('./index.html',scope).href).then(hit=>hit||fetch(event.request))));return;}
const pdfBase=new URL('./build/pdfjs/',scope);
if(url.pathname.startsWith(pdfBase.pathname)&&!url.search){
  event.respondWith(caches.open('magistergaffiot-pdfjs-6.0.227').then(async cache=>{
    if(await cache.match(new URL('assets.json',pdfBase).href)){const hit=await cache.match(event.request);if(hit)return hit;}
    return new Response('Visor PDF no instalado',{status:503});
  }));return;
}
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
