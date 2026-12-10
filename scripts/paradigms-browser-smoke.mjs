// Real browser test of both automatic paradigm readers, sharing the verified Core stores.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';import {readFile} from 'node:fs/promises';import {resolve,extname} from 'node:path';import {chromium,webkit} from 'playwright';
const name=process.argv[2]??'chromium',type={chromium,webkit}[name];if(!type)throw Error('Unknown browser');
const root=resolve(process.argv[3]??'build/lexicon-core'),overlay=resolve(process.argv[4]??'build/paradigms-overlay'),m=JSON.parse(await readFile(root+'/core-assets.json')),p=JSON.parse(await readFile(overlay+'/paradigms-assets.json'));
const coreAllowed=new Set([...m.files.map(f=>f.path),'core-assets.json']),addonAllowed=new Set([...p.files.map(f=>f.path),'paradigms-assets.json']);
assert([...addonAllowed].every(x=>!coreAllowed.has(x)));
const shell=['./',...m.shell.concat(p.shell).map(x=>'./lexicon-core/'+x)];
const sw='const SHELL='+JSON.stringify(shell)+';const CACHE="test-paradigms:"+self.registration.scope;self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL))));self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));self.addEventListener("fetch",e=>{if(e.request.method==="GET"&&SHELL.some(p=>new URL(p,self.registration.scope).href===e.request.url))e.respondWith(caches.open(CACHE).then(c=>c.match(e.request).then(r=>r||fetch(e.request))))});';
const html='<!doctype html><meta charset="utf-8"><input type="file" id="file"><script type="module">import {createLexiconCore} from "./lexicon-core/lexicon-core.mjs";import {createLexiconParadigms} from "./lexicon-core/lexicon-paradigms.mjs";window.core=createLexiconCore();window.paradigms=createLexiconParadigms();window.restart=()=>{core.close();paradigms.close();window.core=createLexiconCore();window.paradigms=createLexiconParadigms();};window.ready=true;</script>';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json','.txt':'text/plain; charset=utf-8'};
let unavailable=false;const denied=[],outside=[],errors=[];
const server=createServer(async(req,res)=>{
 if(unavailable){denied.push(req.url);res.writeHead(503).end();return;}
 try{const path=new URL(req.url,'http://localhost').pathname.match(/^\/(pilot|other)\/(.*)$/u)?.[2];
 if(path===''){res.writeHead(200,{'Content-Type':mime['.html']}).end(html);return;}
 if(path==='sw.js'){res.writeHead(200,{'Content-Type':mime['.js']}).end(sw);return;}
 const file=path?.startsWith('lexicon-core/')?path.slice('lexicon-core/'.length):null,dir=coreAllowed.has(file)?root:addonAllowed.has(file)?overlay:null;
 if(!dir){res.writeHead(404).end();return;}const bytes=await readFile(dir+'/'+file);res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream','Cache-Control':'no-store'}).end(bytes);
 }catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/';
let browser;
try{
 browser=await type.launch();const ctx=await browser.newContext({viewport:{width:820,height:1180},isMobile:true,hasTouch:true}),page=await ctx.newPage();
 page.on('pageerror',e=>errors.push(String(e)));ctx.on('request',r=>{if(!r.url().startsWith(url)&&!r.url().startsWith('blob:'))outside.push(r.url())});
 await ctx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
 await page.goto(url+'pilot/');await page.waitForFunction(()=>window.ready);
 await page.evaluate(async()=>{await navigator.serviceWorker.register('./sw.js');await navigator.serviceWorker.ready;if(!navigator.serviceWorker.controller)await new Promise(r=>navigator.serviceWorker.addEventListener('controllerchange',r,{once:true}));});
 assert.equal((await page.evaluate(()=>paradigms.greek('59590'))).status,'unavailable');
 assert.equal((await page.evaluate(()=>core.installMorphology('la'))).installed,true);
 await page.locator('#file').setInputFiles(resolve('.lexicon-local/eulexis-local.json'));
 assert.equal((await page.evaluate(()=>core.installMorphology('grc',{file:document.querySelector('#file').files[0]}))).lemmas,98518);
 const a=await page.evaluate(async()=>{const r=await core.analyze('amem');const c=r.candidates.find(x=>x.lemma==='amo');return paradigms.forCandidate(c);});
 assert.equal(a.status,'ok');assert.equal(a.total,264);assert.equal(a.selected,null);assert(a.readings.some(r=>r.surface.normalize('NFD').replace(/\p{M}/gu,'')==='amavi'));assert(a.readings.every(r=>r.evidence==='engine-generated'));
 const latin=await page.evaluate(()=>paradigms.latinCatalogue({limit:3}));assert.equal(latin.total,81981);assert.equal(latin.rows.length,3);
 const batch=await page.evaluate(ids=>paradigms.latinMany(ids),latin.rows.map(r=>r.sourceId));assert.equal(batch.length,3);
 const g=await page.evaluate(async()=>{const r=await core.analyze('ἔλυσα',{language:'grc'});const c=r.candidates.find(x=>x.lemma==='λύω');return paradigms.forCandidate(c,{limit:5});});
 assert.equal(g.status,'ok');assert.equal(g.sourceId,'59590');assert.equal(g.total,573);assert.equal(g.nextOffset,5);assert.equal(g.cache,'persistent');assert(Object.values(g.principalParts).every(x=>x.length));assert.equal(g.selected,null);
 const next=await page.evaluate(()=>paradigms.greek('59590',{offset:5,limit:5}));assert.equal(next.nextOffset,10);assert.notDeepEqual(next.readings,g.readings);
 const noun=await page.evaluate(()=>paradigms.greek('11556',{limit:5}));assert.equal(noun.total,47);assert.equal(noun.genitives.length,9);assert(Object.values(noun.principalParts).every(x=>!x.length));
 const catalogue=await page.evaluate(()=>paradigms.greekCatalogue(6,{limit:1000}));assert(catalogue.total>1000);
 // Discover a real decomposition and a real known identity without records from the same bucket.
 let compound=catalogue.rows.find(x=>x.compound),empty=catalogue.rows.find(x=>!x.readingCount);
 for(let offset=catalogue.nextOffset;(!compound||!empty)&&offset!==null;){const c=await page.evaluate(o=>paradigms.greekCatalogue(6,{offset:o,limit:1000}),offset);compound??=c.rows.find(x=>x.compound);empty??=c.rows.find(x=>!x.readingCount);offset=c.nextOffset;}
 assert(compound&&empty);const d=await page.evaluate(id=>paradigms.greek(id),compound.sourceId);assert.equal(d.lemma,null);assert(d.prefixes.length);assert.equal(d.lemmaStatus,'decomposed');
 const e=await page.evaluate(id=>paradigms.greek(id),empty.sourceId);assert.equal(e.status,'no-readings');assert.equal(e.total,0);
 const other=await ctx.newPage();await other.goto(url+'other/');await other.waitForFunction(()=>window.ready);assert.equal((await other.evaluate(()=>paradigms.greek('59590'))).status,'unavailable');await other.close();
 await page.evaluate(()=>restart());unavailable=true;
 // First restore the derived bucket from IndexedDB with all origin requests denied.
 const [offG,offL]=await page.evaluate(async()=>Promise.all([paradigms.greek('59590',{limit:5}),paradigms.latin('1273')]));
 assert.equal(offG.cache,'persistent');assert.deepEqual(offG.readings,g.readings);assert.equal(offL.total,264);
 // A different bucket must also be derivable from the installed original data offline.
 const offOther=await page.evaluate(()=>paradigms.greek('57943',{limit:5}));assert.equal(offOther.total,564);
 assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);assert.deepEqual(denied.filter(path=>path!=='/pilot/sw.js'),[]);
 console.log(JSON.stringify({browser:name,latinCatalogue:latin.total,latinAmo:a.total,greekLuo:g.total,greekNoun:noun.total,greekCompound:d.sourceId,emptyIdentity:e.sourceId,offlineDerivedBucket:true,offlineNewBucket:true,independentApps:true,originRequests:denied.filter(path=>path!=='/pilot/sw.js').length,rejectedServiceWorkerUpdates:denied.filter(path=>path==='/pilot/sw.js').length,externalRequests:outside.length}));
}finally{await browser?.close();await new Promise(r=>server.close(r));}
