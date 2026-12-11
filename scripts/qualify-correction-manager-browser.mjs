// Real browser qualification: DOM, IDB, two tabs, offline open-page persistence.
// No production site, real user records or Dropbox connection.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
import {chromium,webkit} from 'playwright';
const type={chromium,webkit}[process.argv[2]??'chromium'];if(!type)throw Error('Unknown browser');
const root=resolve('.'),server=createServer(async(req,res)=>{
 try{
  const path=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
  if(path.includes('..')||!/^\/[a-zA-Z0-9._/-]+$/u.test(path))throw Error('Path');
  const file=resolve(root,'.'+path);if(!file.startsWith(root+sep)||!['.mjs','.js','.css','.html'].includes(extname(file)))throw Error('Path');
  const bytes=await readFile(file);
  res.writeHead(200,{'Content-Type':extname(file)==='.html'?'text/html':extname(file)==='.css'?'text/css':'text/javascript','Cache-Control':'no-store'});
  res.end(bytes);
 }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port+'/tests/browser/correction-manager.html';
let browser;
try{
 browser=await type.launch({headless:true});
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const errors=[],page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));
 await page.goto(url);await page.waitForFunction(()=>!!window.fixture);
 await page.evaluate(()=>fixture.seed());
 const a=page.locator('.lc-corrections');
 const act=name=>a.locator('[data-action="'+name+'"]');
 const scope=()=>a.locator('.lc-scope input');
 const status=()=>a.locator('[role=status]');
 const open=async()=>{await page.locator('#open').click();await a.locator('.lc-record').first().waitFor();};
 const first=async()=>{await act('record').first().click();await a.getByText('Historial',{exact:true}).waitFor();};
 const waitSaved=()=>page.waitForFunction(()=>document.querySelector('.lc-corrections [role=status]').textContent.startsWith('Guardado.'));
 await open();assert.match(await a.locator('.lc-count').textContent(),/1 conflictos/);
 await first();assert.equal(await act('choose-alternative').count(),2);assert.equal(await act('choose-alternative').first().isDisabled(),true);
 await scope().check();await a.locator('.lc-alternative').filter({hasText:'asir'}).locator('button').click();await waitSaved();
 assert.equal((await page.evaluate(()=>fixture.projection())).value,'asir');
 await first();await a.locator('[data-event-id="00000000-0000-4000-8000-000000000001"]').waitFor();await scope().check();
 await a.locator('[data-event-id="00000000-0000-4000-8000-000000000001"]').click();await waitSaved();
 assert.equal((await page.evaluate(()=>fixture.projection())).value,'tomar');
 // Real independent connection in another tab; stale heads cannot overwrite.
 await first();const other=await context.newPage();other.on('pageerror',e=>errors.push(String(e)));await other.goto(url);await other.waitForFunction(()=>!!window.fixture);
 await other.evaluate(()=>fixture.edit('coger'));
 await a.getByLabel('Nuevo valor').fill('NO SOBRESCRIBIR');await scope().check();await act('save-value').click();
 await page.waitForFunction(()=>document.querySelector('.lc-corrections [role=status]').textContent.startsWith('No se ha guardado.'));
 assert.equal((await page.evaluate(()=>fixture.projection())).value,'coger');
 await act('back').click();await act('record').first().waitFor();
 // New teacher entry and sense share the same persistent journal.
 await act('new-entry').click();await a.getByLabel('Lema',{exact:true}).fill('lumen');await a.getByLabel('Castellano',{exact:true}).fill('luz propia');await a.getByLabel('Valenciano',{exact:true}).fill('llum pròpia');
 await scope().check();await act('create-entry').click();await waitSaved();
 const view=await page.evaluate(()=>fixture.state());assert.equal(view.entries.length,1);assert.equal(view.entries[0].definition.value.lemma,'lumen');
 await act('close').click();await page.evaluate(()=>fixture.showTarget());await act('new-sense').waitFor();
 await act('new-sense').click();await a.getByLabel('Rótulo (opcional)').fill('Acepción propia');await a.getByLabel('Castellano',{exact:true}).fill('adoptar');
 await scope().check();await act('create-sense').click();await waitSaved();assert.equal((await page.evaluate(()=>fixture.state())).senses.length,1);
 // Structured paradigm editing, original engine evidence remains read-only.
 await act('close').click();await page.evaluate(()=>fixture.showParadigm());
 await a.getByText('Comparar con el motor original',{exact:true}).click();
 await a.getByText('Perfecto del motor',{exact:true}).waitFor();
 assert.equal((await page.evaluate(()=>fixture.state())).paradigms.length,0);
 await a.getByLabel('Forma 1',{exact:true}).fill('sumpsi');
 await a.getByLabel('Rasgos predefinidos 1',{exact:true}).selectOption({label:'Perfecto activo'});
 await act('add-paradigm-form').click();await a.getByLabel('Forma 2',{exact:true}).fill('sumptum');
 await a.getByLabel('Rasgos predefinidos 2',{exact:true}).selectOption({label:'Supino'});
 assert.equal(await act('save-paradigm').isDisabled(),true);
 await scope().check();await act('save-paradigm').click();await waitSaved();
 let savedParadigm=(await page.evaluate(()=>fixture.state())).paradigms[0].projection.value.forms;
 assert.equal(savedParadigm.length,2);assert.ok(savedParadigm.some(f=>f.surface==='sumpsi'&&f.features.tense==='perfect'));
 assert.ok(savedParadigm.some(f=>f.surface==='sumptum'&&f.features.mood==='supine'));
 // Old scalar journal strings must remain text, never DOM markup.
 await other.evaluate(()=>fixture.legacyEdit('<img src=x onerror=alert(1)>'));
 assert.equal((await page.evaluate(()=>fixture.projection())).value,'<img src=x onerror=alert(1)>');
 await act('refresh').click();
 await page.waitForFunction(()=>document.querySelector('.lc-corrections .lc-records')?.textContent.includes('<img src=x')&&document.querySelector('.lc-corrections').getAttribute('aria-busy')==='false');
 assert.equal(await a.locator('img').count(),0);
 assert.ok((await a.locator('.lc-records').textContent()).includes('<img src=x'));
 const width=await a.evaluate(el=>({width:el.getBoundingClientRect().width,viewport:innerWidth,scroll:el.scrollWidth,client:el.clientWidth}));
 assert.ok(width.width<=width.viewport&&width.scroll<=width.client+2,JSON.stringify(width));
 // All modules already loaded; block network while closing and reopening IDB.
 await act('close').click();await context.setOffline(true);
 const persisted=await page.evaluate(()=>fixture.reopen());assert.equal(persisted.entries.length,1);assert.equal(persisted.senses.length,1);assert.equal(persisted.paradigms[0].projection.value.forms.length,2);
 await page.evaluate(()=>fixture.edit('tomar offline'));
 assert.equal((await page.evaluate(()=>fixture.projection())).value,'tomar offline');
 await page.evaluate(()=>fixture.reopen());assert.equal((await page.evaluate(()=>fixture.projection())).value,'tomar offline');
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({browser:process.argv[2],conflictResolution:true,historyRestore:true,staleTabRejected:true,typedEntryAndSense:true,typedParadigm:true,originalParadigmReadOnly:true,legacyMarkupLiteral:true,smallViewport:true,indexedDbOfflineReopen:true,network:'offline for final operations'}));
}finally{await browser?.close();await new Promise(r=>server.close(r));}
