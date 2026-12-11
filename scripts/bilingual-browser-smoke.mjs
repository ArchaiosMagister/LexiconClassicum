// Real app UI, actual pinned Eulexis/Gaffiot; synthetic private Bailly data only.
import assert from 'node:assert/strict';import {createServer} from 'node:http';import {readFile,stat} from 'node:fs/promises';import {resolve,extname,sep} from 'node:path';import {chromium,webkit} from 'playwright';
const name=process.argv[2]??'chromium',type={chromium,webkit}[name];if(!type)throw Error('Unknown browser');
const root=resolve('.'),prefix='/Lexicon/',mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.ttf':'font/ttf','.txt':'text/plain; charset=utf-8'};
let unavailable=false;const denied=[],external=[],errors=[];
const server=createServer(async(req,res)=>{if(unavailable){denied.push(req.url);res.writeHead(503).end();return;}
 try{const u=new URL(req.url,'http://127.0.0.1');if(!u.pathname.startsWith(prefix)){res.writeHead(404).end();return;}
 const file=resolve(root,u.pathname.slice(prefix.length)||'index.html');if(!file.startsWith(root+sep)||!(await stat(file)).isFile()){res.writeHead(404).end();return;}const bytes=await readFile(file);res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream','Cache-Control':'no-store'}).end(bytes);
 }catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,url=origin+prefix;
let browser;
try{
 browser=await type.launch();const ctx=await browser.newContext({viewport:{width:820,height:1180},isMobile:true,hasTouch:true}),page=await ctx.newPage();
 page.on('pageerror',e=>errors.push(String(e)));await ctx.route(u=>/^https?:$/u.test(u.protocol)&&u.origin!==origin,r=>{external.push(r.request().url());return r.abort();});
 await page.goto(url);await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{}, {timeout:60000});
 assert.equal(await page.locator('#language-la').getAttribute('aria-pressed'),'true');
 // Seed a synthetic Bailly edition through the actual store, never via production import pin.
 await page.evaluate(async()=>{
  const {createBaillyStore}=await import('./bailly-store.mjs'),{partitionBailly}=await import('./bailly-install.mjs');
  const book=(name,type,rows)=>({schema:'lexicon-classicum/stardict-1',metadata:{bookname:name,sametypesequence:type,wordcount:String(rows.length),date:'fixture'},audit:{entries:rows.length},synonyms:[],entries:rows.map(([head,text],ordinal)=>({head,ordinal,offset:ordinal,size:1,sha256:'a'.repeat(64),fields:[{type,text}]}))});
  const data={...book('Bailly','h',[
   ['λύω','<font color="darkgreen"><i>f.</i> λύσω</font> <i>fixture λύω</i><img src="https://invalid.example/tracker" onerror="window.__injected=true"><script>window.__injected=true</script><b onclick="window.__injected=true">fixture</b>'],
   ['λόγος','<b style="color:red">ου (ὁ)</b> fixture A'],['λόγος ²','<b>fixture B</b>'],['λαμβάνω','<i>fixture C</i>'],['τριήρης','<b>fixture ship</b>']
  ]),language:'grc',archive_sha256:'fixture',bibliography:book('biblio.2020','x',[['Plat.','fixture']]),license_files:[{text:'fixture'}]};
  await createBaillyStore().replace(partitionBailly(data,{archiveSha256:'fixture',date:'fixture',entries:5,bibliography:1,sha256:'fixture'}));
 });
 await page.locator('#language-grc').click();assert.equal(await page.locator('#search-form').isVisible(),false);assert.equal(await page.locator('#grc-search-form').isVisible(),true);
 await page.locator('#grc-settings').evaluate(n=>n.open=true);
 await page.locator('#grc-file-eulexis').setInputFiles(resolve('.lexicon-local/eulexis-local.json'));
 await page.waitForFunction(()=>document.getElementById('grc-eulexis-status').textContent.includes('98.518'),{},{timeout:180000});
 async function search(q,expected){
  await page.locator('#grc-query').fill(q);await page.locator('#grc-search').click();
  if(expected)await page.waitForFunction(s=>!document.getElementById('grc-entry').hidden&&document.getElementById('grc-entry-head').textContent===s,expected,{timeout:60000});
  else await page.waitForFunction(()=>document.getElementById('grc-status').textContent.startsWith('2 entradas'),{},{timeout:60000});
 }
 await search('λύω','λύω');
 assert.equal(await page.locator('#grc-entry-article img,#grc-entry-article script,#grc-entry-article [onclick]').count(),0);
 assert.equal(await page.evaluate(()=>window.__injected),undefined);
 assert.equal(await page.locator('#grc-entry-article i [lang=grc]').last().evaluate(n=>getComputedStyle(n).fontStyle),'normal');
 await page.locator('#grc-favorite').click();assert.equal(await page.locator('#grc-favorite').getAttribute('aria-pressed'),'true');
 await page.locator('#grc-paradigm-details > summary').click();const luo=page.locator('#grc-entry-paradigms .lex-paradigm').filter({hasText:'ID 59590'}).first();await luo.waitFor({state:'visible',timeout:60000});await luo.locator(':scope > summary').click();
 await luo.locator('.lex-all-forms > summary').waitFor({state:'visible',timeout:60000});assert.match(await luo.locator('.lex-all-forms > summary').textContent(),/573/);
 assert.equal(await luo.locator('tr[data-expanded-only]').first().isVisible(),false);
 await page.locator('#grc-settings').evaluate(n=>n.open=true);await page.locator('#grc-format').selectOption('expanded');
 assert.equal(await luo.locator('tr[data-expanded-only]').first().isVisible(),true);
 await luo.locator('.lex-all-forms > summary').click();assert.equal(await luo.locator('.lex-all-forms tr').count(),80);
 await luo.getByRole('button',{name:'Más formas'}).click();await page.waitForFunction(()=>document.querySelector('#grc-entry-paradigms .lex-all-forms')?.querySelectorAll('tr').length===160);
 await search('λόγος');assert.equal(await page.locator('#grc-results button').count(),2);assert.equal(await page.locator('#grc-entry').isVisible(),false);
 await page.locator('#grc-results button').nth(1).click();await page.waitForFunction(()=>document.getElementById('grc-entry-head').textContent==='λόγος ²');
 await search('ἔλαβον','λαμβάνω');assert.match(await page.locator('#grc-analysis').textContent(),/Análisis de Eulexis/);
 await search('τριήρεις','τριήρης');assert.match(await page.locator('#grc-analysis').textContent(),/acusativo femenino plural.*LC-GRC-0001/);
 const ship=page.locator('#grc-analysis .lex-paradigm').filter({hasText:'ID 91725'}).first();await ship.locator(':scope > summary').click();
 await ship.locator('.lex-all-forms > summary').waitFor({state:'visible',timeout:60000});assert.match(await ship.locator('.lex-all-forms > summary').textContent(),/26 originales/);
 await ship.locator('.lex-all-forms > summary').click();assert.equal(await ship.locator('.lex-all-forms tr').count(),27);assert.match(await ship.locator('.lex-all-forms').textContent(),/LC-GRC-0001/);
 assert.equal(await ship.locator('.lex-all-forms details').filter({hasText:'5130'}).count(),1);
 await page.locator('#grc-library').evaluate(n=>n.open=true);await page.locator('#grc-library-mode').selectOption('recent');assert.match(await page.locator('#grc-library-list').textContent(),/ἔλαβον/);
 await page.locator('#grc-library-mode').selectOption('favorites');assert.match(await page.locator('#grc-library-list').textContent(),/λύω/);
 // Keep the original Latin dictionary and UI functional, using its verified JSON import.
 await page.locator('#language-la').click();assert.equal(await page.locator('#greek-ui').isVisible(),false);assert.equal(await page.locator('#search-form').isVisible(),true);
 await page.locator('#settings-toggle').click();await page.locator('#file').setInputFiles(resolve('.lexicon-local/gaffiot.json'));
 await page.waitForFunction(()=>document.getElementById('dictionary-status').textContent.includes('72.163'),{},{timeout:180000});
 await page.locator('#query').fill('amo');await page.locator('#search-gaffiot').click();
 await page.waitForFunction(()=>!document.getElementById('reading').hidden&&document.getElementById('lemma').textContent.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').includes('amo'),{},{timeout:60000});
 await page.locator('#latin-paradigms > summary').click();const amo=page.locator('#latin-paradigm-list .lex-paradigm').filter({hasText:'ID 1273'}).first();await amo.waitFor({state:'visible',timeout:180000});await amo.locator(':scope > summary').click();
 await amo.locator('.lex-all-forms > summary').waitFor({state:'visible',timeout:60000});assert.match(await amo.locator('.lex-all-forms > summary').textContent(),/264/);
 await page.locator('#query').fill('quandam');await page.locator('#search').click();
 await page.waitForFunction(()=>document.getElementById('collatinus-glosses').textContent.includes('LC-LA-0001'),{},{timeout:60000});
 assert.match(await page.locator('#collatinus-glosses').textContent(),/acusativo femenino singular/);
 await page.locator('#query').fill('quorundam');await page.locator('#search').click();
 await page.waitForFunction(()=>document.getElementById('collatinus-glosses').textContent.includes('LC-LA-0003'),{},{timeout:60000});
 assert.match(await page.locator('#collatinus-glosses').textContent(),/genitivo masculino plural/);assert.match(await page.locator('#collatinus-glosses').textContent(),/genitivo neutro plural/);
 // Exercise the real complete facade and both paths with no simulated engine.
 const principal=await page.evaluate(async()=>{
  const {lexicon}=await import('./app-lexicon.mjs');
  const batch=await lexicon.core.analyzeMany(['subjeci','subjecisti','subjectum','concustoditum','prendi','prensum','prendidi','subjiciavi','ambigavi','sapivi','sapii','sapui','sapiavi','quatiavi','quassum']);
  const ids=['21239','21239','21239','4847','81890','81890','81890','21239','1204','19710','19710','19710','19710','18528','18528'];
  const candidates=['21239','4847','81890','1204','19710','18528'].map(sourceId=>({source:'Collatinus',sourceId}));
  const citations=await lexicon.schoolCitations(candidates);
  return {active:batch.map((a,i)=>a.candidates.some(c=>c.sourceId===ids[i])),entries:citations.map(c=>c.citation?.entry),selected:citations.map(c=>c.selected)};
 });
 assert.deepEqual(principal.active,[true,true,true,true,true,true,true,false,false,true,true,true,false,false,true]);
 assert.deepEqual(principal.entries,['subjicio, subjeci, subjectum (mx.)','concustodio, concustodivi, concustoditum (4ª)','prendo, prendi / prendidi, prensum (3ª)','ambigo (3ª)','sapio, sapii / sapivi / sapui (mx.)','quatio, –, quassum (mx.)']);
 assert.deepEqual(principal.selected,[null,null,null,null,null,null]);
 // Actual restart, not merely a new JS worker; installed source and derived indexes stay local.
 unavailable=true;await page.reload({waitUntil:'load'});await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await page.locator('#language-grc').click();await search('ἔλαβον','λαμβάνω');assert.match(await page.locator('#grc-analysis').textContent(),/Análisis de Eulexis/);
 await page.locator('#grc-library').evaluate(n=>n.open=true);assert.match(await page.locator('#grc-library-list').textContent(),/λύω/);
 await page.setViewportSize({width:390,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'mobile overflow');
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.deepEqual(denied.filter(x=>x!==prefix+'sw.js'),[],JSON.stringify(denied));
 console.log(JSON.stringify({browser:name,realGaffiot:true,realEulexis:true,syntheticBailly:true,safeMarkup:true,homographs:true,greekFallback:true,greekParadigms:true,latinParadigms:true,editorialMorphologySearch:true,editorialParadigmDisplay:true,historyFavorites:true,mobileNoOverflow:true,offlineReload:true,externalRequests:0,applicationRequestsOffline:0,rejectedWorkerMaintenance:denied.length}));
}finally{await browser?.close();await new Promise(r=>server.close(r));}
