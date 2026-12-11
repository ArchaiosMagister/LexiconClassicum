import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
import {chromium,webkit} from 'playwright';
const type={chromium,webkit}[process.argv[2]??'chromium'];if(!type)throw Error('Unknown browser');
const root=resolve('.'),mime={'.html':'text/html','.css':'text/css','.json':'application/json','.js':'text/javascript','.mjs':'text/javascript'};
const server=createServer(async(req,res)=>{try{
 const path=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
 if(path.includes('..')||!/^\/[a-zA-Z0-9._/-]+$/u.test(path))throw Error('Invalid path');
 const file=resolve(root,'.'+path),kind=mime[extname(file)];if(!file.startsWith(root+sep)||!kind)throw Error('Invalid file');
 res.writeHead(200,{'Content-Type':kind+'; charset=utf-8','Cache-Control':'no-store'});res.end(await readFile(file));
 }catch{res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/tests/browser/context-review.html';
let browser;
try{
 browser=await type.launch({headless:true});const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(String(e)));await page.goto(url);await page.waitForFunction(()=>!!window.fixture);
 const p=page.locator('.lc-context-review'),act=n=>p.locator('[data-action="'+n+'"]');
 const assertWidth=async(label)=>{const metrics=await page.evaluate(()=>({viewport:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,overflow:[...document.querySelectorAll('.lc-context-review *')].filter(e=>e.getBoundingClientRect().right>document.documentElement.clientWidth+1||e.scrollWidth>e.clientWidth+1).slice(0,6).map(e=>[e.tagName,e.className,e.getBoundingClientRect().right,e.clientWidth,e.scrollWidth])}));assert.ok(metrics.scroll<=metrics.viewport+1,label+' mobile panel overflows: '+JSON.stringify(metrics));};
 await assertWidth('Latin context');
 assert.equal(await act('confirm-context').isDisabled(),true);
 assert.equal((await page.evaluate(()=>fixture.choices())).length,0);
 await p.locator('select').selectOption('0');await act('confirm-context').click();
 assert.equal((await page.evaluate(()=>fixture.choices())).length,1);
 assert.equal((await page.evaluate(()=>fixture.proposals())).length,2);
 assert.ok((await page.evaluate(()=>fixture.evidence())).every(e=>e.analysis.selected===null));
 await p.locator('select').selectOption('1');assert.equal(await act('confirm-context').textContent(),'Sustituir confirmación');await act('confirm-context').click();
 assert.equal((await page.evaluate(()=>fixture.choices()))[0].traits.case,'ablative');
 await act('tab-review').click();await assertWidth('Latin review');await act('revoke-context').click();assert.equal((await page.evaluate(()=>fixture.choices())).length,0);
 await act('tab-lemmas').click();await assertWidth('Latin lemmas');assert.ok(await p.locator('details').count());
 await act('tab-phrases').click();await assertWidth('Latin phrases');assert.ok(await act('confirm-phrase').count());await act('confirm-phrase').first().click();assert.equal((await page.evaluate(()=>fixture.groups())).length,1);
 await page.evaluate(()=>fixture.open('grc','τῷ μέσῳ'));assert.equal(await act('confirm-context').isDisabled(),true);
 assert.equal((await page.evaluate(()=>fixture.proposals())).length,2);
 await p.locator('select').selectOption('1');assert.match(await p.locator('[data-context-reading]').textContent(),/65371:257/);await act('confirm-context').click();assert.equal((await page.evaluate(()=>fixture.choices()))[0].traits.gender,'neuter');
 await assertWidth('Greek context');await page.setViewportSize({width:320,height:780});await assertWidth('Greek narrow context');await act('tab-review').click();await assertWidth('Greek narrow review');assert.deepEqual(errors,[]);
 console.log('Context review '+(process.argv[2]??'chromium')+': explicit confirm, replace, revoke, phrase grouping, Greek alternatives, mobile width, no errors');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
