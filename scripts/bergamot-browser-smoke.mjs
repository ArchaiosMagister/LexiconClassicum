// Test the real translation UI, installation, copy dialog and offline reuse.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {chromium,webkit} from 'playwright';
const browserName=process.argv[2]??'chromium';
const browserType={chromium,webkit}[browserName];
if(!browserType)throw Error('Unknown browser: '+browserName);
const root=resolve('.');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.wasm':'application/wasm','.svg':'image/svg+xml','.ttf':'font/ttf','.txt':'text/plain; charset=utf-8'};
let originUnavailable=false,blockedRequests=0,denyManifestOnce=true,downloads=0;
const server=createServer(async(req,res)=>{
  if(originUnavailable){blockedRequests++;res.writeHead(503,{'Cache-Control':'no-store'});res.end('Origin unavailable');return;}
  try{
    const requestUrl=new URL(req.url,'http://127.0.0.1');
    const pathname=decodeURIComponent(requestUrl.pathname);
    if(pathname.endsWith('/build/bergamot/assets.json')&&requestUrl.searchParams.has('install')){
      downloads++;if(denyManifestOnce){denyManifestOnce=false;res.writeHead(503,{'Cache-Control':'no-store'});res.end('Temporary test failure');return;}
    }
    if(!pathname.startsWith('/MagisterGaffiot/')){res.writeHead(404);res.end();return;}
    const relative=pathname.slice('/MagisterGaffiot/'.length)||'index.html';
    const file=resolve(root,relative);
    if(!file.startsWith(root+sep)||!(await stat(file)).isFile()){res.writeHead(404);res.end();return;}
    res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream','Cache-Control':'no-store'});
    res.end(await readFile(file));
  }catch{res.writeHead(404);res.end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url='http://127.0.0.1:'+server.address().port+'/MagisterGaffiot/';
let browser;
try{
  browser=await browserType.launch({headless:true});
  const context=await browser.newContext({viewport:{width:820,height:1180}});
  await context.addInitScript(()=>{Object.defineProperty(globalThis,'Translator',{value:undefined,configurable:true});});
  const page=await context.newPage();
  const errors=[];
  page.on('pageerror',error=>errors.push(String(error)));
  await page.goto(url);
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{},{timeout:60000});
  await page.locator('#download').click();
  await page.waitForFunction(()=>document.querySelector('#dictionary-status').textContent.includes('72.163'),{}, {timeout:240000});
  const search=async()=>{
    await page.locator('#query').fill('proelium');await page.locator('#search').click();
    await page.locator('#lemma').waitFor({state:'visible',timeout:120000});
    await page.waitForFunction(()=>document.querySelector('#article .fr-fragment')?.textContent.includes('combat'),{}, {timeout:60000});
  };
  await search();
  const live=await page.evaluate(async()=>{
    const {translateOnline}=await import('./online-translation.mjs');
    try{return await translateOnline(['La ville est grande.','Le livre est sur la table.'],{timeout:12000});}
    catch(error){return {error:String(error.message??error)};}
  });
  if(live.error)console.warn(browserName+': Apertium live probe unavailable: '+live.error);
  else{assert.match(live.output[0]??'',/ciudad/i);assert.match(live.output[1]??'',/libro/i);console.log(browserName+': Apertium live CORS and direct fr-es translation passed.');}
  // Regression: a native engine returning empty text for one fragment must
  // not stop other fragments or mislabel the French original as Spanish.
  await page.evaluate(()=>{
    Object.defineProperty(globalThis,'Translator',{configurable:true,value:{async create(){return {async translate(s){return /lacune/i.test(s)?'':'es:'+s;}};}}});
    window.__originalCaches=globalThis.caches;Object.defineProperty(globalThis,'caches',{configurable:true,value:undefined});
    const article=document.querySelector('#article');
    for(const text of ['lacune','venir ensuite']){
      const span=document.createElement('span');span.className='fr-fragment';span.lang='fr';span.textContent=text;article.append(span);
    }
  });
  await page.locator('#translate-open').click();
  await page.locator('#translate-run').click();
  // Native-only response is injected and must not silently download a model.
  await page.waitForFunction(()=>document.querySelector('#translation-status').textContent.includes('sin traducir'),{}, {timeout:60000});
  assert.ok((await page.locator('#article .machine-gloss').allTextContents()).some(t=>t.includes('venir ensuite')));
  assert.ok(!(await page.locator('#article .machine-gloss').allTextContents()).some(t=>t.includes('lacune')));
  assert.ok((await page.locator('#article').textContent()).includes('lacune'));
  assert.ok(await page.locator('#translate-web').isVisible());
  assert.equal(new URL(await page.locator('#translate-web').getAttribute('href')).searchParams.get('text'),'lacune');
  await page.locator('#translate-close').click();
  await page.evaluate(()=>{Object.defineProperty(globalThis,'Translator',{value:undefined,configurable:true});Object.defineProperty(globalThis,'caches',{value:window.__originalCaches,configurable:true});delete window.__originalCaches;});
  await search();
  assert.equal(await page.locator('#settings').isVisible(),false);
  assert.equal(await page.locator('#results-panel').isVisible(),false);
  assert.equal(await page.locator('.lemma-card').count(),0);
  await page.locator('#translate-open').click();
  assert.equal(await page.locator('#translate-run').isEnabled(),true,'First-use translation must not be disabled');
  assert.match(await page.locator('#translate-run').textContent(),/Descargar motor local/);
  await page.locator('#translate-run').click();
  await page.waitForFunction(()=>document.querySelector('#translation-status').textContent.includes('No se pudo traducir'),{}, {timeout:60000});
  assert.equal(await page.locator('#translate-run').isEnabled(),true,'Retry must stay enabled after failed download');
  await page.locator('#translate-run').click();
  await page.waitForFunction(()=>document.querySelector('#article .machine-gloss')?.textContent.trim(),{}, {timeout:180000});
  const translated=await page.locator('#article .machine-gloss').first().textContent();
  assert.match(translated,/combate|batalla|lucha/i,translated);
  await page.waitForFunction(()=>document.querySelector('#translation-status').textContent.includes('Traducción automática'),{}, {timeout:240000});
  assert.equal(downloads,2,'Only the failed and successful explicit requests download the manifest');
  assert.equal(await page.evaluate(async()=>{const api=await import('./bergamot.mjs');return api.bergamotInstalled();}),true);
  assert.ok((await page.locator('#article').textContent()).includes('combat, bataille'),'French original must remain');
  await page.locator('#translate-close').click();
  await page.locator('#copy-with-meaning').click();
  await page.locator('#copy-language').selectOption('es');
  assert.equal(await page.locator('#copy-translate').isEnabled(),true);
  await page.locator('#copy-translate').click();
  await page.waitForFunction(()=>document.querySelector('#copy-meaning').value.trim(),{}, {timeout:180000});
  assert.match(await page.locator('#copy-meaning').inputValue(),/combate|batalla|lucha/i);
  await page.locator('#copy-close').click();
  console.log(browserName+': first-use translation, failed download retry, inline meaning and copy dialog passed.');
  // Regression reported on iPad: translate the actual SUMO article from the
  // pinned Gaffiot, through the visible UI, not a synthetic gloss.
  await page.setViewportSize({width:390,height:844});
  await page.locator('#query').fill('sumo');await page.locator('#search').click();
  await page.waitForFunction(()=>document.querySelector('#lemma').textContent.normalize('NFD').replace(/\p{M}/gu,'').trim().startsWith('sumo'),{}, {timeout:60000});
  const sumoBefore=await page.locator('#article').evaluate(article=>({
    count:article.querySelectorAll('.fr-fragment,.citation-gloss').length,
    first:!![...article.querySelectorAll('.fr-fragment')].find(n=>n.textContent.includes('prendre à soi'))
  }));
  assert.ok(sumoBefore.count>12&&sumoBefore.first,JSON.stringify(sumoBefore));
  const liveSumo=await page.evaluate(async()=>{
    const {translateOnline}=await import('./online-translation.mjs');
    const target=[...document.querySelectorAll('#article .fr-fragment')].find(n=>n.textContent.includes('prendre à soi'));
    try{return await translateOnline([target.textContent.trim()],{timeout:10000});}catch(error){return {error:String(error.message??error)};}
  });
  if(liveSumo.error)console.warn(browserName+': live SUMO gloss unavailable: '+liveSumo.error);
  else{assert.ok(liveSumo.output[0]&&/tomar|coger|apoder|agarr|asum|prender/i.test(liveSumo.output[0]),'Unexpected live SUMO translation: '+liveSumo.output[0]);console.log(browserName+': live SUMO first gloss translated by Apertium.');}
  // A stale selection must not silently reduce the request to one fragment.
  await page.evaluate(()=>{
    const target=[...document.querySelectorAll('#article .fr-fragment')].find(n=>n.textContent.includes('prendre à soi'));
    const range=document.createRange();range.selectNodeContents(target);
    const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
  });
  await page.locator('#translate-open').click();
  await page.locator('#translate-run').click();
  await page.waitForFunction(()=>document.querySelector('#article .machine-gloss')?.textContent.trim(),{}, {timeout:180000});
  await page.waitForFunction(()=>document.querySelector('#translation-status').textContent.includes('Traducción automática')&&document.querySelector('#translate-run').disabled===false,{}, {timeout:360000});
  const sumo=await page.locator('#article').evaluate(article=>{
    const translationFor=n=>n?.parentElement?.classList.contains('translation-pair')?n.parentElement.querySelector(':scope > .machine-gloss')?.textContent.trim()??'':'';
    const targets=[...article.querySelectorAll('.fr-fragment,.citation-gloss')];
    const main=targets.filter(n=>/prendre à soi|rendre pour soi|choisir pour une argumentation|s'arroger, s'attribuer|poser en principe/.test(n.textContent));
    return {
      total:targets.length,translated:article.querySelectorAll('.machine-gloss').length,
      first:translationFor(targets.find(n=>n.textContent.includes('prendre à soi'))),
      main:main.length,mainTranslated:main.filter(n=>translationFor(n)).length,
      sections:[...article.querySelectorAll(':scope > .entry-intro > details.sense')].map(n=>n.querySelectorAll('.machine-gloss').length),
      last:targets.slice(-8).some(n=>translationFor(n))
    };
  });
  assert.ok(sumo.translated>12,'SUMO still stops after first block: '+JSON.stringify(sumo));
  // The pivot sometimes renders a dictionary infinitive as an imperative.
  // Verify genuine Spanish output here, not a human-certified lexicographic translation.
  assert.match(sumo.first.normalize('NFD').replace(/\p{M}/gu,''),/tom[ae]|cog|apoder|agarr|asum/i,sumo.first);
  assert.ok(sumo.main>=4&&sumo.mainTranslated===sumo.main&&sumo.last,JSON.stringify(sumo));
  assert.equal(sumo.sections.length,5,JSON.stringify(sumo));assert.ok(sumo.sections.every(n=>n>0),JSON.stringify(sumo));
  console.log(browserName+': actual SUMO article: '+sumo.translated+'/'+sumo.total+' displayed translations; '+sumo.mainTranslated+'/'+sumo.main+' main meanings; five sections '+sumo.sections.join('/')+'; late example rendered.');
  await page.locator('#translate-close').click();
  await page.locator('#copy-with-meaning').click();
  await page.locator('#copy-language').selectOption('es');
  await page.locator('#copy-translate').click();
  await page.waitForFunction(()=>document.querySelector('#copy-meaning').value.trim(),{}, {timeout:180000});
  assert.match((await page.locator('#copy-meaning').inputValue()).normalize('NFD').replace(/\p{M}/gu,''),/tom[ae]|cog|apoder|agarr|asum/i);
  await page.locator('#copy-close').click();
  // WebKit's SW interception bypasses Playwright's cross-origin route in
  // some versions. Inject a deterministic fetch transport for contract
  // checks separately from the real CORS probe above. Disable both local
  // engines, so success cannot depend on the machine that runs the test.
  await page.evaluate(()=>{
    window.__fetchOriginal=globalThis.fetch;
    window.__onlineRequests=0;window.__onlineFragments=0;
    window.__cachesOriginal=globalThis.caches;
    Object.defineProperty(globalThis,'caches',{configurable:true,value:undefined});
    globalThis.fetch=async (url,options)=>{
      if(!['https://www.apertium.org/apy/translate','https://beta.apertium.org/apy/translate'].includes(String(url)))return window.__fetchOriginal(url,options);
      if(options.method!=='POST'||options.body.get('langpair')!=='fra|spa')throw Error('Incorrect online request');
      const parts=options.body.get('q').split('\n\n');
      window.__onlineRequests++;window.__onlineFragments+=parts.length;
      return new Response(JSON.stringify({responseStatus:200,responseData:{translatedText:parts.map((_,i)=>'traducción '+i).join('\n\n')}}));
    };
  });
  await page.locator('#translate-open').click();
  assert.equal(await page.evaluate(()=>window.__onlineRequests),0,'Opening the article must not send text');
  await page.locator('#translate-online').click();
  await page.waitForFunction(()=>document.querySelector('#translation-status').textContent.includes('Traducción automática · Apertium')&&document.querySelector('#translate-online').disabled===false,{}, {timeout:60000});
  assert.equal(await page.locator('#article .machine-gloss').count(),53);
  assert.equal(await page.evaluate(()=>window.__onlineFragments),53);
  assert.ok(await page.evaluate(()=>window.__onlineRequests)<=6);
  await page.locator('#translate-close').click();
  await page.locator('#copy-with-meaning').click();
  await page.locator('#copy-language').selectOption('es');
  const beforeCopy=await page.evaluate(()=>window.__onlineRequests);
  await page.locator('#copy-online').click();
  await page.waitForFunction(()=>document.querySelector('#copy-meaning').value.includes('traducción'),{}, {timeout:60000});
  assert.equal(await page.evaluate(()=>window.__onlineRequests),beforeCopy+1);
  await page.locator('#copy-close').click();
  await page.evaluate(()=>{
    globalThis.fetch=window.__fetchOriginal;
    Object.defineProperty(globalThis,'caches',{configurable:true,value:window.__cachesOriginal});
    delete window.__fetchOriginal;delete window.__cachesOriginal;
  });
  console.log(browserName+': Apertium UI contract, all 53 SUMO fragments, no local engine, explicit consent and copy passed.');
  // No origin response can supply an application asset from this point.
  // WebKit's emulated offline reload has an internal error in Playwright 1.51.
  // A fresh navigation with the entire origin unavailable tests the SW cache
  // without conflating that browser-driver problem with an app failure.
  originUnavailable=true;
  if(browserName==='chromium')await context.setOffline(true);
  await page.goto(url+'?offline-check=1',{waitUntil:'domcontentloaded'});
  assert.equal(await page.title(),'MagisterGaffiot');
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{},{timeout:60000});
  await page.waitForFunction(()=>document.querySelector('#bergamot-status').textContent==='Disponible sin conexión',{}, {timeout:60000});
  await page.waitForFunction(()=>document.querySelector('#dictionary-status').textContent.includes('72.163'),{}, {timeout:60000});
  await search();
  await page.locator('#translate-open').click();
  await page.locator('#translate-run').click();
  await page.waitForFunction(()=>document.querySelector('#article .machine-gloss')?.textContent.trim(),{}, {timeout:180000});
  assert.match(await page.locator('#article .machine-gloss').first().textContent(),/combate|batalla|lucha/i);
  await page.locator('#translate-close').click();
  assert.equal(downloads,2,'Offline reopen must not redownload model manifest');
  await page.locator('#query').fill('sumo');await page.locator('#search').click();
  await page.waitForFunction(()=>document.querySelector('#lemma').textContent.normalize('NFD').replace(/\p{M}/gu,'').trim().startsWith('sumo'),{}, {timeout:60000});
  await page.locator('#translate-open').click();
  await page.locator('#translate-run').click();
  await page.waitForFunction(()=>document.querySelector('#translation-status').textContent.includes('Traducción automática')&&document.querySelector('#translate-run').disabled===false,{}, {timeout:360000});
  assert.ok(await page.locator('#article .machine-gloss').count()>12,'SUMO must also translate offline');
  assert.equal(downloads,2);
  await page.locator('#translate-close').click();
  // Real engine: dictionary-like fragments and short words, not only a
  // grammatical sentence. Verify result alignment and report only counts.
  const short=await page.evaluate(async()=>{
    const {createBergamotApi}=await import('./bergamot.mjs');
    const {translateWithFallback}=await import('./translation.mjs');
    const terms=['aimer','combat, bataille','force','aller','venir','auprès de','dès lors','; aimer :','traverser','être','avoir','grand','petit','à','oui','non'];
    const result=await translateWithFallback(terms,{localApi:createBergamotApi()});
    return {total:result.output.length,translated:result.output.filter(x=>x!==null).length,first:result.output[0]};
  });
  assert.equal(short.total,16);
  assert.ok(short.translated>=12,'Real lexical gloss coverage: '+short.translated);
  assert.ok(short.first&&/am[ao]|quer/i.test(short.first),'French infinitive must translate');
  console.log(browserName+': short lexical fragments: '+short.translated+'/'+short.total);
  const output=await page.evaluate(async()=>{
    const api=await import('./bergamot.mjs');
    const {translateLocal}=await import('./translation.mjs');
    if(!await api.bergamotInstalled())throw Error('Offline installation not found');
    return translateLocal(api.createBergamotApi(),['La ville est grande.','La ville est grande.']);
  });
  assert.equal(output.length,2);
  assert.equal(output[0],output[1]);
  assert.match(output[0],/ciudad/i);
  assert.match(output[0],/grand/i);
  console.log(browserName+': local offline translation: '+output[0]+'; origin unavailable; rejected origin requests: '+blockedRequests);
  assert.deepEqual(errors,[]);
  await context.close();
}finally{
  await browser?.close();
  await new Promise(resolve=>server.close(resolve));
}
