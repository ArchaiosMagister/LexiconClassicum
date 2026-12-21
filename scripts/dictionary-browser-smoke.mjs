// Real corpus and Collatinus smoke test through the application UI.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {chromium,webkit} from 'playwright';
import {key} from '../core.mjs';
const name=process.argv[2]??'chromium',type={chromium,webkit}[name];
if(!type)throw Error('Unknown browser: '+name);
const root=resolve('.'),prefix='/MagisterGaffiot/';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.wasm':'application/wasm','.svg':'image/svg+xml','.ttf':'font/ttf','.txt':'text/plain; charset=utf-8'};
let unavailable=false;
const server=createServer(async(req,res)=>{
  if(unavailable){res.writeHead(503,{'Cache-Control':'no-store'});res.end('Origin unavailable');return;}
  try{
    const pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
    if(!pathname.startsWith(prefix)){res.writeHead(404);res.end();return;}
    const file=resolve(root,pathname.slice(prefix.length)||'index.html');
    if(!file.startsWith(root+sep)||!(await stat(file)).isFile()){res.writeHead(404);res.end();return;}
    res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream','Cache-Control':'no-store'});
    res.end(await readFile(file));
  }catch{res.writeHead(404);res.end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url='http://127.0.0.1:'+server.address().port+prefix;
let browser;
try{
  browser=await type.launch({headless:true});
  const context=await browser.newContext({viewport:{width:820,height:1180}});
  // The old application repository must not be needed even for the first analysis.
  await context.route('https://raw.githubusercontent.com/ArchaiosMagister/ThesaurusScriptorumLatinorum/**',route=>route.abort());
  const page=await context.newPage(),errors=[],morphWorkers=[];
  page.on('worker',worker=>{if(/\/(?:morph-worker|latin-paradigms-worker)\.js$/u.test(worker.url()))morphWorkers.push(worker.url());});
  page.on('pageerror',error=>errors.push(String(error)));
  await page.goto(url);
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{}, {timeout:60000});
  if(process.env.LEXICON_GAFFIOT_LOCAL)await page.locator('#file').setInputFiles(resolve(process.env.LEXICON_GAFFIOT_LOCAL));
  else {
    if(!await page.locator('#settings').isVisible())await page.locator('#settings-toggle').click();
    await page.locator('#download').click();
  }
  await page.waitForFunction(()=>document.querySelector('#dictionary-status').textContent.includes('72.163'),{}, {timeout:240000});
  const query=async term=>{
    await page.locator('#query').fill(term);
    await page.locator('#search-gaffiot').click();
    await page.waitForFunction(()=>!['Buscando…','Consultando Collatinus…'].includes(document.querySelector('#status').textContent),{}, {timeout:180000});
    const heads=await page.locator('#results .result-lemma').allTextContents();
    assert.ok(heads.length, 'No results for '+term);
    return heads;
  };
  const heads=await query('a');
  assert.deepEqual(heads.filter(h=>key(h)==='a').map(h=>h.trim().match(/^\d+/)?.[0]),['1','2','3']);
  const plain=await query('proelium'),ligature=await query('prœlium');
  assert.deepEqual(ligature,plain);
  await query('ab');
  await page.locator('#lemma').waitFor({state:'visible'});
  assert.equal(key(await page.locator('#lemma').innerText()),'ab');
  await page.locator('#article .cross-reference').filter({hasText:/^a 3$/}).first().click();
  await page.waitForFunction(()=>document.querySelector('#lemma').textContent.trim().startsWith('3 '),{}, {timeout:60000});
  await page.locator('#search-back').click();
  await page.waitForFunction(()=>document.querySelector('#lemma').textContent.trim()==='ab',{}, {timeout:60000});
  if(!await page.locator('#settings').isVisible())await page.locator('#settings-toggle').click();
  await page.locator('#reading-font').evaluate(select=>select.closest('details').open=true);
  await page.locator('#reading-font').selectOption('gentium');
  assert.ok(morphWorkers.length<=1,'The study and dictionary views share a single worker');
  await page.locator('#query').fill('amaverat');
  await page.locator('#search').click();
  const native=page.locator('#collatinus-glosses .collatinus-record').filter({hasText:'amar'}).first();
  await native.waitFor({timeout:180000});
  await page.locator('#reading').waitFor({state:'visible'});
  assert.doesNotMatch(await page.locator('#lemma').textContent(),/,\s*$/u);
  assert.equal(morphWorkers.length,1,'Collatinus must start only once');
  await native.locator('summary').click();
  await native.locator('input').fill('querer con afecto');
  await native.getByRole('button',{name:'Guardar',exact:true}).click();
  await page.locator('#collatinus-glosses summary').filter({hasText:'querer con afecto'}).waitFor();
  const corrected=page.locator('#collatinus-glosses .collatinus-record').filter({hasText:'querer con afecto'}).first();
  await corrected.locator('summary').click();
  await corrected.getByRole('button',{name:'Restablecer'}).click();
  await native.waitFor();
  await page.locator('#search-gaffiot').click();
  await page.waitForFunction(()=>[...document.querySelectorAll('#results .result-lemma')].some(n=>n.textContent.toLowerCase().includes('amo')),{}, {timeout:180000});
  assert.equal(morphWorkers.length,1,'The alternative reuses the analyzed candidates');
  const normal=await query('proelium');
  assert.ok(normal.some(h=>key(h)==='proelium'));
  await page.locator('#search-back').click();
  await page.waitForFunction(()=>document.querySelector('#query').value==='amaverat'&&[...document.querySelectorAll('#results .result-lemma')].some(n=>n.textContent.toLowerCase().includes('amo')),{}, {timeout:60000});
  assert.equal(morphWorkers.length,1,'History should reuse stored candidates, not start another worker');
  // Real dictionary UI, with a deterministic clipboard adapter to check
  // both MIME types independently of the CI runner's OS clipboard.
  await page.evaluate(()=>{
    window.__copied=null;
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
      async write(items){
        const item=items[0];
        window.__copied={text:await (await item.getType('text/plain')).text(),html:await (await item.getType('text/html')).text()};
      },
      async writeText(text){window.__copied={text,html:null};}
    }});
  });
  const chooseTerm=async term=>{
    await query(term);
    const buttons=page.locator('#results button');
    const exact=await buttons.evaluateAll(nodes=>nodes.map(n=>({head:n.querySelector('.result-lemma').textContent,ordinal:n.dataset.ordinal})));
    const chosen=exact.findIndex(x=>key(x.head)===key(term));
    assert.ok(chosen>=0,'No exact result for '+term);
    if(await buttons.nth(chosen).isVisible())await buttons.nth(chosen).click();
    await page.waitForFunction(t=>{const el=document.querySelector('#lemma');return !document.querySelector('#reading').hidden&&el.textContent.replace(/[\u0304\u0306]/g,'').trim()&&document.querySelector('#results button[aria-current="true"]')?.dataset.ordinal===t;},exact[chosen].ordinal,{timeout:60000});
    return Number(exact[chosen].ordinal);
  };
  const proeliumOrdinal=await chooseTerm('proelium');
  assert.equal(await page.locator('#results-panel').isVisible(),false,'A unique match must not duplicate the article');
  assert.equal(await page.locator('.lemma-card').count(),0,'No decorative lemma card');
  if(!await page.locator('#settings').isVisible())await page.locator('#settings-toggle').click();
  await page.locator('#quantity-toggle').uncheck();
  await page.locator('#settings-toggle').click();
  await page.locator('#reading .entry-more summary').click();
  await page.locator('#copy-format').selectOption('teacher');
  assert.equal(await page.locator('#entry-enunciation').textContent(),'prœlium, –ii (n.)');
  assert.equal(await page.locator('#entry-enunciation i').textContent(),'prœlium, –ii');
  assert.equal(await page.locator('#entry-enunciation .grammar-meta').textContent(),'(n.)');
  await page.locator('#copy-head').click();
  await page.waitForFunction(()=>window.__copied!==null,{},{timeout:20000});
  let copied=await page.evaluate(()=>window.__copied);
  assert.equal(copied.text,'prœlium, –ii (n.)');
  assert.match(copied.html,/<i>prœlium, –ii<\/i>/);
  assert.match(copied.html,/font-style:normal">\(n\.\)/);
  await page.locator('#copy-with-meaning').click();
  assert.equal(await page.locator('#copy-language').inputValue(),'fr');
  assert.equal(await page.locator('#copy-meaning').inputValue(),'combat, bataille');
  assert.equal(await page.locator('#copy-preview').inputValue(),"prœlium, –ii (n.): 'combat, bataille'");
  await page.locator('#copy-confirm').click();
  await page.waitForFunction(()=>window.__copied?.text.includes("'combat, bataille'"),{},{timeout:20000});
  await page.locator('#copy-language').selectOption('es');
  assert.equal(await page.locator('#copy-meaning').inputValue(),'');
  await page.locator('#copy-meaning').fill('combate, batalla');
  await page.locator('#copy-confirm').click();
  await page.waitForFunction(()=>window.__copied?.text.includes("'combate, batalla'"),{},{timeout:20000});
  await page.locator('#copy-language').selectOption('fr');
  await page.locator('#copy-close').click();
  await page.locator('#copy-reference').click();
  await page.waitForFunction(()=>window.__copied?.text.includes('s. v. prœlium'),{},{timeout:20000});
  await page.locator('#favorite').click();
  assert.equal(await page.locator('#favorite').getAttribute('aria-pressed'),'true');
  await page.locator('#library-open').click();
  assert.ok((await page.locator('#library-list .library-entry').allTextContents()).some(t=>key(t)==='proelium'));
  await page.locator('#library-close').click();
  await page.locator('#entry-next').click();
  await page.waitForFunction(n=>Number(document.querySelector('#results button[aria-current="true"]')?.dataset.ordinal)===n,proeliumOrdinal+1,{timeout:60000});
  await page.locator('#search-back').click();
  await page.waitForFunction(n=>Number(document.querySelector('#results button[aria-current="true"]')?.dataset.ordinal)===n,proeliumOrdinal,{timeout:60000});
  await chooseTerm('capio');
  assert.match(await page.locator('#entry-enunciation').textContent(),/capio, cepi, captum \(mx\.\)/);
  assert.ok(await page.locator('#sense-jump').isVisible());
  assert.ok(await page.locator('#sense-jump option').count()>1);
  await page.locator('#find-toggle').click();
  await page.locator('#article-find').fill('prendre');
  assert.ok(await page.locator('mark.article-hit').count()>0);
  await page.locator('#find-next').click();
  await page.locator('#find-toggle').click();
  assert.equal(await page.locator('mark.article-hit').count(),0);
  assert.ok(await page.locator('.citation-copy').count()>0);
  await page.locator('.citation-copy').first().click();
  assert.ok((await page.locator('#copy-preview').inputValue()).length>0);
  await page.locator('#copy-close').click();
  await page.setViewportSize({width:390,height:844});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2),'Mobile horizontal overflow');
  unavailable=true;
  if(name==='chromium')await context.setOffline(true);
  await page.goto(url+'?offline-dictionary=1',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#dictionary-status').textContent.includes('72.163'),{}, {timeout:60000});
  assert.equal(await page.locator('html').getAttribute('data-font'),'gentium');
  const offline=await query('proelium');
  assert.ok(offline.some(h=>key(h)==='proelium'),'Offline dictionary unavailable');
  await page.locator('#lemma').waitFor({state:'visible'});
  assert.equal(await page.locator('#entry-enunciation').textContent(),'prœlium, –ii (n.)');
  assert.equal(await page.locator('#favorite').getAttribute('aria-pressed'),'true');
  await page.locator('#library-open').click();
  await page.locator('#library-mode').selectOption('recent');
  assert.ok((await page.locator('#library-list .library-entry').allTextContents()).some(t=>key(t)==='capio'));
  await page.locator('#library-close').click();
  assert.equal(morphWorkers.length,1,'Offline exact dictionary lookup should not create a Collatinus worker');
  const offlineMorph=await query('amaverunt');
  assert.ok(offlineMorph.some(h=>key(h)==='amo'),'Cached Collatinus unavailable after offline reload');
  assert.equal(morphWorkers.length,2,'A fresh offline worker must load the verified local cache');
  assert.deepEqual(errors,[]);
  console.log(name+': verified dictionary, homographs, ligatures, exact cross-reference, history, Gentium preference, automatic/manual offline Collatinus, rich clipboard contract, meaning selection, favorites, article find, navigation, mobile width and offline dictionary.');
  await context.close();
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
