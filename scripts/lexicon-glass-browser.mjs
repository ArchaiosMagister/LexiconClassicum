// Test the real bilingual shell without downloading any copyrighted dictionaries.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdtemp,readFile,writeFile,rm,mkdir,copyFile,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,dirname,extname,sep} from 'node:path';
import {chromium,webkit} from 'playwright';
import {buildLexiconGlass} from './build-lexicon-glass.mjs';
const engine=process.argv[2]||'chromium',type={chromium,webkit}[engine];
assert.ok(type);
const root=resolve('.'),work=await mkdtemp(join(tmpdir(),'lexicon-glass-browser-'));
const prefix='/LexiconClassicum/';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.ttf':'font/ttf','.txt':'text/plain; charset=utf-8','.png':'image/png'};
let server,browser,context;
try{
 const original=await readFile(join(root,'sw.js'),'utf8'),list=original.match(/const SHELL=(\[[^\]]+\])/)[1];
 const paths=[...list.matchAll(/'\.\/([^']+)'/g)].map(m=>m[1]).filter(Boolean);
 for(const file of [...new Set([...paths,'sw.js'])]){
  await mkdir(dirname(join(work,file)),{recursive:true});await copyFile(join(root,file),join(work,file));
 }
 await buildLexiconGlass(work,root);
 let offline=false,served=0;const offlineAttempts=[];
 server=createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,'http://127.0.0.1'),pathname=decodeURIComponent(url.pathname);
   if(offline){offlineAttempts.push(pathname);res.destroy();return;}
   if(!pathname.startsWith(prefix)){res.writeHead(404);res.end();return;}
   const file=resolve(work,pathname.slice(prefix.length)||'index.html');
   if(!file.startsWith(work+sep)||!(await stat(file)).isFile()){res.writeHead(404);res.end();return;}
   served++;res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(await readFile(file));
  }catch{res.writeHead(404);res.end();}
 });
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 const url='http://127.0.0.1:'+server.address().port+prefix;
 browser=await type.launch({headless:true,...(engine==='chromium'?{args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}: {})});
 context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,colorScheme:'light'});
 const page=await context.newPage(),errors=[];page.on('pageerror',err=>errors.push(err.message));
 await mkdir('lexicon-glass-screenshots',{recursive:true});
 await page.goto(url);await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-lexicon-start')&&document.documentElement.dataset.lexiconStyle==='classic');
 assert.equal(await page.locator('[data-schola-optics-canvas]').count(),0);
 assert.equal(await page.evaluate(()=>performance.getEntriesByType('resource').some(e=>e.name.endsWith('/engine.js'))),false);
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{},{timeout:120000});
 if(!await page.locator('#settings').isVisible())await page.locator('#settings-toggle').tap();
 await page.locator('#lexicon-glass-style').evaluate(el=>el.closest('details').open=true);
 const latin=page.locator('#lexicon-glass-style'),greek=page.locator('#grc-glass-style');
 assert.equal(await latin.inputValue(),'classic');
 if(engine==='chromium'){offline=true;await context.setOffline(true);}
 await latin.selectOption('glass');
 await page.waitForFunction(()=>['webgl','fallback'].includes(document.documentElement.dataset.lexiconOptics),{},{timeout:30000});
 const optical=await page.locator('html').getAttribute('data-lexicon-optics')==='webgl';
 if(engine==='chromium')assert.equal(optical,true);
 await page.locator('.lex-language-switch').scrollIntoViewIfNeeded();
 if(optical){
  await page.waitForFunction(()=>document.querySelector('.lex-language-switch').dataset.scholaOpticsReady==='tabs');
  assert.ok(await page.locator('.lex-language-switch > canvas').evaluate(canvas=>canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data.some((v,i)=>i%4===3&&v>12)));
 }
 // Preserve each native query, not a reconstruction of its text.
 await page.locator('#query').fill('prœlium');
 await page.locator('#language-grc').tap();
 assert.equal(await page.locator('body').getAttribute('data-language'),'grc');
 await page.locator('#grc-query').fill('λόγος');
 assert.equal(await greek.inputValue(),'glass');
 await page.locator('#language-la').tap();
 assert.equal(await page.locator('#query').inputValue(),'prœlium');
 await page.locator('#language-grc').tap();
 assert.equal(await page.locator('#grc-query').inputValue(),'λόγος');
 await page.locator('#language-la').tap();
 await page.waitForFunction(()=>document.querySelector('.lex-language-switch > [data-lexicon-rim-clip]'));
 // Rebuild only the native language buttons, retaining their event listeners.
 await page.locator('.lex-language-switch').evaluate(node=>node.replaceChildren(...node.querySelectorAll('button')));
 await page.waitForFunction(()=>document.querySelectorAll('.lex-language-switch > [data-lexicon-rim-clip]').length===1);
 if(optical)await page.waitForFunction(()=>document.querySelector('.lex-language-switch')?.dataset.scholaOpticsReady==='tabs'&&document.querySelectorAll('.lex-language-switch > canvas').length===1);
 assert.equal(await page.locator('#language-la').getAttribute('aria-pressed'),'true');
 const safety=await page.evaluate(()=>{
  const hosts=[...document.querySelectorAll('[data-schola-optics-host]')],clips=[...document.querySelectorAll('[data-lexicon-rim-clip]')];
  return {count:hosts.length,safe:hosts.every(n=>n.matches('.lex-language-switch,#library-open,#theme,#settings-toggle,#search,#search-gaffiot,#search-back,#grc-search,#grc-analyze,#setup')),clipped:clips.every(n=>n.inert&&n.getAttribute('aria-hidden')==='true'&&getComputedStyle(n).pointerEvents==='none'&&getComputedStyle(n).contain.includes('paint'))};
 });
 assert.ok(safety.count<=6&&safety.safe&&safety.clipped,JSON.stringify(safety));
 assert.equal(await page.locator('#reading [data-schola-optics-canvas],#grc-entry [data-schola-optics-canvas],.lex-query [data-schola-optics-canvas],#pdf-viewer [data-schola-optics-canvas]').count(),0);
 await page.setViewportSize({width:834,height:1194});
 if(!await page.locator('#settings').isVisible())await page.locator('#settings-toggle').tap();
 await latin.evaluate(el=>el.closest('details').open=true);
 const quantity=page.locator('#quantity-toggle'),checked=await quantity.isChecked();
 await quantity.tap();assert.equal(await quantity.isChecked(),!checked);
 assert.equal(await quantity.getAttribute('role'),'switch');
 await quantity.tap();assert.equal(await quantity.isChecked(),checked);
 await page.locator('#query').focus();
 assert.equal(await page.locator('#query').evaluate(n=>document.activeElement===n),true);
 assert.match(await page.locator('#reading-font').evaluate(n=>getComputedStyle(n).boxShadow),/inset/);
 await page.screenshot({path:'lexicon-glass-screenshots/'+engine+'-latin-ipad.png',animations:'disabled'});
 await page.locator('#library-open').tap();
 await page.waitForFunction(()=>document.querySelector('#library-dialog').open&&document.documentElement.dataset.lexiconOptics==='suspended'&&!document.querySelector('[data-schola-optics-canvas]'));
 assert.equal(await page.locator('#library-dialog').evaluate(n=>n.contains(document.activeElement)),true);
 assert.match(await page.locator('#library-dialog').evaluate(n=>getComputedStyle(n).boxShadow),/inset/);
 await page.screenshot({path:'lexicon-glass-screenshots/'+engine+'-consultas.png',animations:'disabled'});
 await page.locator('#library-close').tap();
 await page.waitForFunction(()=>!document.querySelector('#library-dialog').open&&['webgl','fallback'].includes(document.documentElement.dataset.lexiconOptics));
 await page.locator('#language-grc').tap();
 await page.waitForFunction(()=>document.body.dataset.language==='grc');
 await page.screenshot({path:'lexicon-glass-screenshots/'+engine+'-griego-ipad.png',animations:'disabled'});
 await page.locator('#language-la').tap();
 await page.setViewportSize({width:320,height:760});
 await page.locator('#theme').tap();assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
 await page.screenshot({path:'lexicon-glass-screenshots/'+engine+'-oscuro-movil.png',animations:'disabled'});
 const count=served;
 await page.reload();await page.waitForFunction(()=>document.documentElement.dataset.lexiconStyleChoice==='glass'&&!document.documentElement.hasAttribute('data-lexicon-start'));
 assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
 assert.equal(await greek.inputValue(),'glass');
 assert.equal(await latin.inputValue(),'glass');
 if(engine==='chromium'){assert.equal(served,count);assert.equal(await page.evaluate(()=>navigator.onLine),false);}
 if(!await page.locator('#settings').isVisible())await page.locator('#settings-toggle').tap();
 await latin.evaluate(el=>el.closest('details').open=true);
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.waitForFunction(()=>matchMedia('(prefers-reduced-motion: reduce)').matches&&document.querySelectorAll('[data-schola-optics-canvas]').length===0);
 await latin.selectOption('auto');
 await page.waitForFunction(()=>document.documentElement.dataset.lexiconStyleChoice==='auto'&&document.documentElement.dataset.lexiconStyle==='classic');
 assert.equal(await greek.inputValue(),'auto');
 await latin.selectOption('classic');
 await page.waitForFunction(()=>!document.querySelector('[data-schola-glass-active],[data-lexicon-rim-clip],[data-lexicon-motion],[data-lexicon-gleam]'));
 assert.deepEqual(errors,[]);
 console.log(engine+': release shell, native bilingual inputs, optical pixels/fallback, theme, preferences and offline lazy import checked.');
}finally{
 await context?.close();await browser?.close();
 if(server){server.closeAllConnections();await new Promise(ok=>server.close(ok));}
 await rm(work,{recursive:true,force:true});
}
