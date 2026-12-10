// Real provider and same-origin isolation; no private dictionary in this test.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,join} from 'node:path';
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
import {glossFixtures,diagnoseGlosses} from './lexical-gloss-fixtures.mjs';
const name=process.argv[2]??'chromium',type={chromium,webkit}[name];
if(!type)throw Error('Unknown browser');
const root=resolve('build/lexicon-core'),models=resolve('build/bergamot');
const m=JSON.parse(await readFile(join(root,'core-assets.json'),'utf8'));
const modelManifest=JSON.parse(await readFile(join(models,'assets.json'),'utf8'));
const allowed=new Set([...m.files.map(f=>f.path),'core-assets.json']);
const modelAllowed=new Set([...modelManifest.entries.map(f=>f.path),'assets.json']);
const shell=['./index.html',...m.shell.map(p=>'./lexicon-core/'+p)];
function serveFromCache(){
 const C='portable-bergamot-test:'+self.registration.scope;
 const base=new URL('./lexicon-translation/bergamot/',self.registration.scope);
 const cache='magistergaffiot-bergamot-0.4.9-e7957fc4:'+new URL('./lexicon-core/',self.registration.scope).pathname;
 const workers=['worker/translator-worker.js','worker/bergamot-translator-worker.js','worker/bergamot-translator-worker.wasm'].map(p=>new URL(p,base).href);
 self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(SHELL))));
 self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
 self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  if(workers.includes(e.request.url)){
   e.respondWith(caches.open(cache).then(async c=>{
    if(await c.match(new URL('assets.json',base).href)){
     const hit=await c.match(e.request);if(hit)return hit;
    }
    return fetch(e.request);
   }));return;
  }
  e.respondWith(caches.open(C).then(c=>c.match(e.request).then(hit=>hit||fetch(e.request))));
 });
}
const worker='const SHELL='+JSON.stringify(shell)+';('+serveFromCache.toString()+')();';
const html='<!doctype html><meta charset="utf-8"><script type="module">import {createLexiconClassicum} from "./lexicon-core/lexicon-classicum.mjs";window.lexicon=createLexiconClassicum();await navigator.serviceWorker.register("./sw.js").catch(()=>{});window.ready=true;</script>';
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.wasm':'application/wasm'};
let offline=false,denied=[];
const server=createServer(async(req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1');
 if(offline){denied.push(url.pathname);res.writeHead(503).end();return;}
 try{
  const path=url.pathname.match(/^\/(?:a|b)\/(.*)$/u)?.[1];
  if(path===''||path==='index.html'){res.writeHead(200,{'Content-Type':'text/html'}).end(html);return;}
  if(path==='sw.js'){res.writeHead(200,{'Content-Type':'text/javascript'}).end(worker);return;}
  const cp='lexicon-core/',mp='lexicon-translation/bergamot/';
  let file=null;
  if(path?.startsWith(cp)&&allowed.has(path.slice(cp.length)))file=join(root,path.slice(cp.length));
  if(path?.startsWith(mp)&&modelAllowed.has(path.slice(mp.length)))file=join(models,path.slice(mp.length));
  if(!file){res.writeHead(404).end();return;}
  res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream'}).end(await readFile(file));
 }catch(error){res.writeHead(500).end(String(error));}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await type.launch({headless:true});
 const ctx=await browser.newContext(),errors=[],outside=[];
 ctx.on('request',req=>{if(!req.url().startsWith(origin+'/')&&!req.url().startsWith('blob:')&&!req.url().startsWith('data:'))outside.push(req.url());});
 const start=async route=>{const page=await ctx.newPage();page.on('pageerror',e=>errors.push(String(e)));await page.goto(origin+'/'+route+'/index.html');await page.waitForFunction(()=>window.ready&&!!navigator.serviceWorker.controller,{}, {timeout:60000});return page;};
 const a=await start('a'),b=await start('b');
 assert.equal(await a.evaluate(()=>lexicon.localTranslation.status()),false);
 assert.equal(await b.evaluate(()=>lexicon.localTranslation.status()),false);
 await a.evaluate(()=>lexicon.localTranslation.install());
 assert.equal(await a.evaluate(()=>lexicon.localTranslation.status()),true);
 assert.equal(await b.evaluate(()=>lexicon.localTranslation.status()),false);
 await b.evaluate(()=>lexicon.localTranslation.remove());
 assert.equal(await a.evaluate(()=>lexicon.localTranslation.status()),true);
 const translate=page=>page.evaluate(()=>lexicon.translateGlosses([{language:'la',authority:'Gaffiot 2016',ordinal:0,index:0,source:'combat, bataille'}],
    {targetLanguage:'es',localApi:lexicon.localTranslation.createApi()}));
 const first=await translate(a);assert.equal(first.items[0].status,'candidate',JSON.stringify(first));assert.match(first.items[0].translated,/combate|batalla|lucha/i);assert.equal(first.items[0].provider,'bergamot');
 await b.close();await a.close();
 offline=true;
 if(name==='chromium')await ctx.setOffline(true);
 const c=await start('a');
 const second=await translate(c);assert.equal(second.items[0].status,'candidate',JSON.stringify(second));assert.match(second.items[0].translated,/combate|batalla|lucha/i);
 const translated=await c.evaluate(rows=>lexicon.translateGlosses(rows.map((fr,index)=>({language:'la',authority:'Gaffiot 2016',ordinal:0,index,source:fr})),{targetLanguage:'es',localApi:lexicon.localTranslation.createApi()}),glossFixtures.map(f=>f.fr));
 assert.equal(translated.items.length,glossFixtures.length);
 assert(translated.items.every((r,i)=>r.source===glossFixtures[i].fr&&!r.verified&&Array.isArray(r.attempts)));
 console.log('LEXICAL_TRANSLATION_DIAGNOSTIC '+JSON.stringify(diagnoseGlosses(glossFixtures,translated.items)));
 const verbIds=new Set(['send','receive','unbind','lead','leave','go','take','fear','obey','repent','remember','ask']);
 const verbs=glossFixtures.filter(f=>verbIds.has(f.id));
 const context=await c.evaluate(rows=>lexicon.translateGlosses(rows.map((fr,index)=>({language:'la',authority:'Gaffiot 2016',ordinal:0,index,source:fr,lexicalClass:'verb'})),{targetLanguage:'es',localApi:lexicon.localTranslation.createApi(),verbContext:true}),verbs.map(f=>f.fr));
 assert(context.items.every((r,i)=>r.source===verbs[i].fr&&!r.verified));
 const projected=context.items.map(r=>({...r,translated:r.contextual?.proposal??null,status:r.contextual?.status==='candidate'?'candidate':r.contextual?.status==='partial'?'partial':'unavailable',provider:r.contextual?.provider??null}));
 console.log('VERB_CONTEXT_DIAGNOSTIC '+JSON.stringify({direct:diagnoseGlosses(verbs,context.items),contextual:diagnoseGlosses(verbs,projected),evidence:context.items.map((r,i)=>({id:verbs[i].id,contextual:r.contextual}))}));
 assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
 assert.deepEqual(denied.filter(p=>!p.endsWith('/sw.js')),[]);
 console.log(JSON.stringify({browser:name,realBergamot:true,offline:true,isolatedCaches:true,translation:second.items[0].translated,externalRequests:outside.length}));
 await ctx.close();
}finally{await browser?.close();await new Promise(r=>server.close(r));}
