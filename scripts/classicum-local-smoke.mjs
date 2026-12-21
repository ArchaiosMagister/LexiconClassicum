// Local qualification. Private input files are selected from disk, never served.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium,webkit} from 'playwright';

const name=process.argv[2]??'chromium',type={chromium,webkit}[name];
if(!type)throw Error('Use chromium or webkit');
const prefix='/classicum/',input=resolve('.lexicon-local');
const sw=await readFile('sw.js','utf8');
const publicPaths=new Set([...sw.matchAll(/'\.\/([^']+)'/gu)].map(match=>match[1]));
for(const name of ['datos.js','incluidos.js','shim.js','motor.js'])publicPaths.add('vendor/collatinus/'+name);
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.wasm':'application/wasm'};
let offline=false,revision=1;
const denied=[],external=[],errors=[];
const server=createServer(async(req,res)=>{
 if(offline){denied.push(req.url);res.writeHead(503).end();return;}
 const path=new URL(req.url,'http://127.0.0.1').pathname;
 const file=path.startsWith(prefix)?path.slice(prefix.length)||'index.html':null;
 if(file==='sw.js'){
  res.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'no-store'}).end(sw.replace(/shell-lexicon-classicum-v[\d.]+:/u,`shell-smoke-${revision}:`));return;
 }
 if(!publicPaths.has(file)&&!/^build\/bergamot\/(?:assets\.json|registry\.json|translator\.js|worker\/[\w.-]+|models\/[\w.-]+)$/u.test(file??'')){
  res.writeHead(404).end();return;
 }
 try{res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream','Cache-Control':'no-store'}).end(await readFile(file));}
 catch{res.destroy();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await type.launch();
 const ctx=await browser.newContext({viewport:{width:820,height:1180},isMobile:true,hasTouch:true});
 await ctx.route(u=>/^https?:$/u.test(u.protocol)&&u.origin!==origin,r=>{external.push(r.request().url());return r.abort();});
 await ctx.addInitScript(()=>{
  Object.defineProperty(globalThis,'Translator',{configurable:true,value:undefined});
  Object.defineProperty(navigator,'clipboard',{configurable:true,value:{async write([item]){
   window.copied={text:await (await item.getType('text/plain')).text(),html:await (await item.getType('text/html')).text()};
  },async writeText(text){window.copied={text,html:null};}}});
 });
 let stage='install';
 const page=await ctx.newPage();page.on('pageerror',error=>errors.push({stage,message:error.message,stack:error.stack||null}));
 await page.goto(origin+prefix);
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{}, {timeout:60000});
 const text=(id,pattern)=>page.waitForFunction(({id,pattern})=>new RegExp(pattern,'u').test(document.getElementById(id).textContent),{id,pattern},{timeout:180000});
 const file=(id,name)=>page.locator('#'+id).setInputFiles(resolve(input,name));
 await page.waitForFunction(()=>!document.getElementById('import-button').disabled);
 await file('file','gaffiot.json');await text('dictionary-status','72\\.163');
 async function latin(word){await page.locator('#query').fill(word);await page.locator('#search-gaffiot').click();await text('status','^[0-9]+ resultados?');}
 await latin('amaverat');
 assert.match(await page.locator('#lemma').textContent(),/ămō/u);
 await latin('proelium');
 await page.locator('#copy-head').click();
 await page.waitForFunction(()=>window.copied?.text.includes('œ'));
 assert.match((await page.evaluate(()=>window.copied)).html,/font-style:italic/u);
 await latin('audeo');
 await page.locator('#reading .entry-more > summary').click();await page.locator('#copy-format').selectOption('teacher');
 assert.match(await page.locator('#entry-enunciation').textContent(),/audeo, ausus sum \(2ª, semidep\.\)/u);
 await page.locator('#language-grc').click();
 await file('grc-file-bailly','bailly.json');await text('grc-bailly-status','110\\.646');
 await file('grc-file-eulexis','eulexis-local.json');await text('grc-eulexis-status','98\\.518');
 await file('grc-file-morpheus','morpheus-alpheios-0.6.0.lcmorph');await text('grc-morpheus-status','1\\.615\\.771');
 const search=async(query,ordinal=null)=>{
  await page.locator('#grc-query').fill(query);await page.locator('#grc-search').click();
  await text('grc-status','^[0-9]+ entradas?');
  if(ordinal!==null){const result=page.locator('#grc-results button[data-ordinal="'+ordinal+'"]');if(await result.isVisible())await result.click();}
  await page.locator('#grc-entry').waitFor({state:'visible',timeout:60000});
 };
 await page.locator('#grc-query').fill('δέω');await page.locator('#grc-search').click();await text('grc-status','^3 entradas');
 assert.deepEqual((await page.locator('#grc-results button').evaluateAll(nodes=>nodes.map(node=>Number(node.dataset.ordinal)))).sort(),[20302,20303,20304]);
 await search('λύω');
 const sense=page.locator('#grc-senses').getByRole('button',{name:'délier',exact:true});
 await sense.first().click();
 assert.equal(await page.locator('#grc-meaning').inputValue(),'délier');
 await page.locator('#grc-meaning-language').selectOption('es');
 await page.locator('#grc-translate').click();await text('grc-meaning-status','Traducción automática');
 assert.match(await page.locator('#grc-meaning').inputValue(),/desat|solt|liber/u);
 await page.locator('#grc-format').evaluate(el=>{el.value='expanded';el.dispatchEvent(new Event('change'));});
 await page.locator('#grc-copy-meaning').click();await page.waitForFunction(()=>window.copied?.html?.includes('lang="grc"'));
 const copied=await page.evaluate(()=>window.copied);
 assert.match(copied.html,/lang="grc" style="font-style:normal"/u);
 assert.match(copied.text.normalize('NFC'),/λύω, λύσω, ἔλυσα, λέλυκα/u);
 await page.evaluate(()=>{
  window.originalFetch=globalThis.fetch;
  globalThis.fetch=async (url,options)=>{
   if(new URL(url,location.href).hostname!=='www.apertium.org')return window.originalFetch(url,options);
   if(options.body.get('langpair')!=='fra|cat')throw Error('Incorrect Valencian language pair');
   return new Response(JSON.stringify({responseStatus:200,responseData:{translatedText:'deslligar'}}));
  };
 });
 await page.locator('#grc-meaning-language').selectOption('ca');await page.locator('#grc-translate-online').click();
 await text('grc-meaning-status','Traducción automática');
 assert.equal(await page.locator('#grc-meaning').inputValue(),'deslligar');
 await page.evaluate(()=>{globalThis.fetch=window.originalFetch;delete window.originalFetch;});
 await page.locator('#grc-entry-article').evaluate(article=>{
  const walker=document.createTreeWalker(article,NodeFilter.SHOW_TEXT);
  for(let node=walker.nextNode();node;node=walker.nextNode()){
   const offset=node.data.indexOf('délier');if(offset<0)continue;
   const range=document.createRange();range.setStart(node,offset);range.setEnd(node,offset+6);
   getSelection().removeAllRanges();getSelection().addRange(range);return;
  }
  throw Error('Manual French source fragment not found');
 });
 await page.locator('#grc-use-selection').evaluate(button=>button.click());
 assert.equal(await page.locator('#grc-meaning').inputValue(),'délier');
 assert.equal(await page.locator('#grc-sense').inputValue(),'selection');
 await page.locator('#grc-favorite').click();
 await page.locator('#grc-paradigm-details').evaluate(element=>element.open=true);
 const luo=page.locator('#grc-entry-paradigms .lex-paradigm').filter({hasText:'ID 59590'}).first();
 await luo.waitFor({state:'visible',timeout:60000});await luo.evaluate(element=>element.open=true);
 await luo.locator('.lex-generated').waitFor({state:'visible',timeout:120000});
 assert.match(await luo.locator('.lex-generated > summary').textContent(),/Morpheus/u);

 // Rejected files preserve the original installation. An earlier Morpheus
 // database has metadata but no revision marker and can still be queried.
 const bad={name:'incorrecto',mimeType:'application/octet-stream',buffer:Buffer.from('bad')};
 await page.locator('#grc-file-morpheus').setInputFiles(bad);await text('grc-status','paquete .lcmorph verificado');
 await page.locator('#grc-file-bailly').setInputFiles(bad);await text('grc-status','bailly.json 4.8 verificado');
 await page.evaluate(async()=>{
  const other=await caches.open('magistergaffiot-shell-smoke-other');
  await other.put(new URL('../otro/index.html',location.href),new Response('other app'));
  const legacy=await caches.open('magistergaffiot-shell-integration-6');
  await legacy.put(new URL('index.html',location.href),new Response('previous version'));
  await new Promise((resolve,reject)=>{
   const request=indexedDB.open('lexicon-morpheus-generated-v1');request.onerror=()=>reject(request.error);
   request.onsuccess=()=>{const db=request.result,tx=db.transaction('data','readwrite');tx.objectStore('data').delete('revision');tx.onerror=()=>reject(tx.error);tx.oncomplete=()=>{db.close();resolve();};};
  });
 });
 stage='update';
 revision=2;await page.evaluate(async()=>{await (await navigator.serviceWorker.ready).update();});
 await page.waitForFunction(async()=>!!(await navigator.serviceWorker.ready).waiting,{}, {timeout:60000});
 await page.locator('#grc-settings').evaluate(element=>element.open=true);
 await page.locator('#grc-update-app').evaluate(button=>button.closest('.settings-group').open=true);
 await text('grc-update-app','Actualizar ahora');
 const rerender=page.waitForEvent('framenavigated',{predicate:frame=>frame===page.mainFrame(),timeout:60000});
 await page.locator('#grc-update-app').click();
 await rerender.catch(async error=>{throw Error('PWA update did not reload. Current status: '+await page.locator('#grc-status').textContent(),{cause:error});});
 await page.waitForLoadState('load');
 await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-lexicon-start'));
 await text('bergamot-status','Disponible sin conexión');
 await page.waitForFunction(async()=>{
  try{const keys=await caches.keys();return keys.some(key=>key.includes('smoke-2'))&&!keys.includes('magistergaffiot-shell-integration-6');}
  catch{ return false; }
 }, {}, {timeout:60000});
 assert(await page.evaluate(async()=> (await caches.keys()).includes('magistergaffiot-shell-smoke-other')));
 stage='offline';
 offline=true;await page.reload();
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 assert.equal(await page.locator('#language-grc').getAttribute('aria-pressed'),'true');
 await page.locator('#grc-query').fill('anthropos');
 const offlineSuggestion=page.locator('#grc-query-suggestions [role=option]').first();
 await offlineSuggestion.waitFor({state:'visible'});
 assert.equal((await offlineSuggestion.locator('strong').textContent()).normalize('NFC'),'ἄνθρωπος');
 await page.locator('#grc-query').press('Escape');
 assert.equal(await page.locator('#grc-query-suggestions').isVisible(),false);
 await page.locator('#grc-library').evaluate(el=>el.open=true);
 assert.match((await page.locator('#grc-library-list').textContent()).normalize('NFC'),/λύω/u);
 await page.locator('#grc-library').evaluate(el=>el.close());
 await search('ἔλυσα',35322);
 assert.match(await page.locator('#grc-analysis').textContent(),/Análisis de Eulexis/u);
 await search('λύω');
 await page.locator('#grc-paradigm-details').evaluate(element=>element.open=true);
 await luo.waitFor({state:'visible',timeout:60000});await luo.evaluate(element=>element.open=true);await luo.locator('.lex-generated').waitFor({state:'visible',timeout:120000});
 await sense.first().click();await page.locator('#grc-meaning-language').selectOption('es');await page.locator('#grc-translate').click();
 await text('grc-meaning-status','Traducción automática');
 await page.setViewportSize({width:390,height:844});
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.deepEqual(denied.filter(path=>path!==prefix+'sw.js'),[]);
 console.log(JSON.stringify({browser:name,real:{gaffiot:72163,bailly:110646,eulexis:98518,morpheus:1615771},translationOffline:true,richClipboard:true,homographs:true,updateAndMigration:true,atomicRollback:true,applicationRequestsOffline:0,externalRequests:0}));
}finally{await browser?.close();await new Promise(r=>server.close(r));}
