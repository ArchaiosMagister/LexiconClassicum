// Real browser qualification for local legacy migration; synthetic data only.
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
  res.writeHead(200,{'Content-Type':extname(file)==='.html'?'text/html':extname(file)==='.css'?'text/css':'text/javascript','Cache-Control':'no-store'});res.end(bytes);
 }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port+'/tests/browser/migration-review.html';
let browser;
try{
 browser=await type.launch({headless:true});
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 await page.goto(url);await page.waitForFunction(()=>!!window.fixture);await page.evaluate(()=>fixture.seed());
 const d=page.locator('.lc-migration'),act=name=>d.locator('[data-action="'+name+'"]');
 const state=()=>page.evaluate(()=>fixture.state());
 const waitStage=stage=>page.waitForFunction(async stage=>(await fixture.state()).review.stage===stage&&document.querySelector('.lc-migration').getAttribute('aria-busy')==='false',stage);
 await page.locator('#open').click();assert.equal((await state()).reads,0);assert.equal(await act('capture').isDisabled(),true);
 await d.locator('[data-app=lexicon]').check();await d.locator('[data-app=notebook]').check();await act('capture').click();await waitStage('mapping');
 assert.equal((await state()).reads,1);assert.equal((await state()).corrections.length,0);
 const map=d.locator('.lc-review-row').filter({has:page.locator('[data-action=map]')});
 const select=map.locator('select');assert.equal(await select.inputValue(),'');assert.equal(await select.locator('option').count(),3);
 // Homograph selection is explicit; automatic head cannot be promoted.
 await select.selectOption('1');await map.getByLabel('Significado',{exact:true}).check();await map.locator('[data-action=map]').click();
 await page.waitForFunction(()=>document.querySelector('.lc-migration [role=status]').textContent==='Correspondencia revisada.');
 assert.equal((await state()).review.mappings.length,1);assert.deepEqual((await state()).review.mappings[0].fields,['translation']);
 await act('export').click();await page.waitForFunction(async()=>!!(await fixture.state()).exports.length);
 const exported=JSON.parse((await state()).exports[0]);assert.equal(exported.lexicon.length,1);assert.ok(exported.notebook.includes('nota privada'));
 await act('prepare').click();await waitStage('selection');assert.equal((await state()).review.preview.summary.proposed,2);assert.equal(await act('simulate').isDisabled(),true);
 await act('select-page').click();await page.waitForFunction(async()=>(await fixture.state()).review.selected.length===2&&!document.querySelector('[data-action=simulate]').disabled);
 await act('simulate').click();await waitStage('simulation');assert.equal((await state()).review.simulation.selectedFields,2);assert.equal(await act('apply').isDisabled(),true);
 assert.equal((await state()).corrections.length,0);
 // A separate real IndexedDB connection invalidates the plan.
 const other=await context.newPage();other.on('pageerror',e=>errors.push(String(e)));await other.goto(url);await other.waitForFunction(()=>!!window.fixture);await other.evaluate(()=>fixture.edit());
 await d.getByLabel('Aplicar estos campos al léxico común').check();await act('apply').click();await waitStage('stale');
 assert.equal((await state()).corrections.length,1);assert.equal((await state()).corrections[0].value,'coger');assert.equal((await state()).changes,0);
 await act('refresh-plan').click();await waitStage('selection');assert.equal((await state()).reads,1);
 await act('select-page').click();await page.waitForFunction(async()=>(await fixture.state()).review.selected.length===2&&!document.querySelector('[data-action=simulate]').disabled);
 await act('simulate').click();await waitStage('simulation');assert.equal((await state()).review.simulation.affectedConflicts,1);
 assert.equal(await act('apply').isDisabled(),true);
 await context.setOffline(true);
 await d.getByLabel('Aplicar estos campos al léxico común').check();await act('apply').click();await waitStage('complete');
 await page.waitForFunction(()=>document.querySelector('.lc-migration [role=status]').textContent.startsWith('Importación guardada.'));
 assert.equal(await d.locator('[role=status]').textContent(),'Importación guardada. Se conserva el historial.');
 await page.waitForFunction(()=>fixture.notifications()===1);
 const final=await state();assert.equal(final.review.result.imported,2);assert.equal(final.changes,1);assert.equal(final.corrections.length,2);
 assert.equal(final.corrections.filter(x=>x.state==='conflict').length,1);assert.ok(final.corrections.some(x=>x.value==='asir'));
 assert.equal(final.old,'tomar');assert.ok(final.notebook.includes('nota privada'));
 const width=await d.evaluate(el=>({width:el.getBoundingClientRect().width,viewport:innerWidth,scroll:el.scrollWidth,client:el.clientWidth}));
 assert.ok(width.width<=width.viewport&&width.scroll<=width.client+2,JSON.stringify(width));
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({browser:process.argv[2],explicitSources:true,explicitHomograph:true,originalExport:true,noAutoSelection:true,simulation:true,staleTabRejected:true,conflictPreserved:true,offlineCommit:true,oldKeysPreserved:true,smallViewport:true}));
}finally{await browser?.close();await new Promise(r=>server.close(r));}
