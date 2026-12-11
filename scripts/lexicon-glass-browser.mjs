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
 const built=await buildLexiconGlass(work,root);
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
 // Exercise the compiled surface's native pointer integration, including
 // cancellation, without clicking an academic command or moving its host.
 const pullAudit=await page.evaluate(async path=>{
  const {mountGlassSurface}=await import(path),api=await import(path.replace('surface.js','engine.js'));
  const button=document.createElement('button');button.textContent='Óptica';button.type='button';
  Object.assign(button.style,{position:'fixed',left:'60px',top:'60px',width:'44px',height:'44px',zIndex:'9999'});
  document.body.append(button);let view,wakes=0;
  const engine={resolveColor:()=>[245,245,245,1],add:v=>{view=v;},remove(){},wake(){wakes++;},light(){}};
  const painter={drawDom(){},drawAround(){}};
  const session=mountGlassSurface(button,'button',engine,api,painter,{opticalPull:true,captureRoot:button,theme:()=> 'light'});
  if(!session)throw Error('elastic button not mounted');
  const event=(type,id,x,y,buttons,pointerType='mouse')=>new PointerEvent(type,{bubbles:true,pointerType,pointerId:id,isPrimary:true,clientX:x,clientY:y,button:0,buttons});
  const run=()=>{for(let i=0;i<120;i++)view.step(1/60,false);};
  try{
   view.visible=true;
   // Let initial ResizeObserver measure settle before simulating a press.
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   const rect=button.getBoundingClientRect(),initial=view.lens(true);
   const beforeIdle=wakes;
   for(let i=0;i<30;i++)window.dispatchEvent(event('pointermove',1,rect.left+i,rect.top,0));
   window.dispatchEvent(event('pointerup',8,rect.left,rect.top,0));
   const idle=wakes===beforeIdle;
   button.dispatchEvent(event('pointerdown',1,rect.left+22,rect.top+22,1));
   window.dispatchEvent(event('pointermove',1,rect.right+50,rect.top+22,1));run();
   const moved=view.lens(true),after=button.getBoundingClientRect();
   const beforeOther=wakes;
   window.dispatchEvent(event('pointercancel',8,rect.right+50,rect.top+22,0));
   window.dispatchEvent(event('pointermove',1,rect.right+50,rect.top+22,1));
   const otherIdle=wakes===beforeOther;
   const fixed=rect.left===after.left&&rect.top===after.top&&rect.width===after.width&&rect.height===after.height&&!button.style.translate&&!button.style.scale;
   window.dispatchEvent(event('pointercancel',1,rect.right+50,rect.top+22,0));run();
   const rest=view.lens(true);
   button.dispatchEvent(event('pointerdown',2,rect.left+22,rect.top+22,1,'touch'));
   window.dispatchEvent(event('pointermove',2,rect.right+50,rect.top+22,1,'touch'));run();
   const touch=view.lens(true);window.dispatchEvent(event('pointerup',2,rect.right+50,rect.top+22,0,'touch'));run();
   const restTouch=view.lens(true);
   const cx=rect.left+22,cy=rect.top+22;
   let clicks=0;button.addEventListener('click',()=>clicks++);
   const startTouch=id=>button.dispatchEvent(event('pointerdown',id,cx,cy,1,'touch'));
   const endTouch=id=>button.dispatchEvent(event('pointerup',id,cx,cy,0,'touch'));
   const sizeAfter=()=>{for(let i=0;i<5;i++)view.step(1/60,false);return view.lens(true);};
   startTouch(3);endTouch(3);const echoed=sizeAfter();
   const pulse=echoed.hx>restTouch.hx+.1&&Math.abs(echoed.cx-restTouch.cx)<.01;
   run();const echoRest=view.lens(true);
   const pulseSettled=Math.abs(echoRest.hx-restTouch.hx)<.01;
   startTouch(4);window.dispatchEvent(event('pointercancel',4,cx,cy,0,'touch'));
   const cancelled=Math.abs(sizeAfter().hx-restTouch.hx)<.01;run();
   startTouch(5);button.dispatchEvent(event('pointermove',5,cx+15,cy,1,'touch'));endTouch(5);
   const dragged=Math.abs(sizeAfter().hx-restTouch.hx)<.01;run();
   startTouch(6);window.dispatchEvent(new Event('scroll'));endTouch(6);
   const scrolled=Math.abs(sizeAfter().hx-restTouch.hx)<.01;run();
   startTouch(7);endTouch(7);view.step(1/60,true);
   const still=Math.abs(view.lens(true).hx-restTouch.hx)<.01;run();
   startTouch(8);button.disabled=true;endTouch(8);
   const disabled=Math.abs(sizeAfter().hx-restTouch.hx)<.01;button.disabled=false;run();
   const endRect=button.getBoundingClientRect();
   return {idle,otherIdle,pulled:moved.cx>initial.cx+1,fixed,settled:Math.abs(rest.cx-initial.cx)<.01,touchFixed:Math.abs(touch.cx-initial.cx)<.01,pulse,pulseSettled,cancelled,dragged,scrolled,still,disabled,native:button.textContent==='Óptica'&&clicks===0&&endRect.width===rect.width&&endRect.height===rect.height};
  }finally{session.dispose();button.remove();}
 },url+built.dir+'/surface.js');
 assert.deepEqual(pullAudit,{idle:true,otherIdle:true,pulled:true,fixed:true,settled:true,touchFixed:true,pulse:true,pulseSettled:true,cancelled:true,dragged:true,scrolled:true,still:true,disabled:true,native:true});

 if(optical){
  const guard=await page.locator('.lex-language-switch > canvas').evaluate(canvas=>{
   const root=document.documentElement,body=document.body,theme=root.getAttribute('data-theme'),lang=body.getAttribute('data-language');
   try{
    root.dataset.theme=canvas.parentElement.dataset.lexiconOpticalTheme==='dark'?'light':'dark';
    const oldTheme=getComputedStyle(canvas).visibility==='hidden';
    if(theme===null)root.removeAttribute('data-theme');else root.dataset.theme=theme;
    body.dataset.language=canvas.parentElement.dataset.lexiconOpticalLanguage==='grc'?'la':'grc';
    return {oldTheme,oldLanguage:getComputedStyle(canvas).visibility==='hidden'};
   }finally{
    if(theme===null)root.removeAttribute('data-theme');else root.dataset.theme=theme;
    if(lang===null)body.removeAttribute('data-language');else body.dataset.language=lang;
   }
  });assert.deepEqual(guard,{oldTheme:true,oldLanguage:true});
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
 await page.waitForFunction(()=>document.body.dataset.language==='grc'&&[...document.querySelectorAll('[data-lexicon-optical-language]')].every(n=>n.dataset.lexiconOpticalLanguage==='grc'));
 await page.screenshot({path:'lexicon-glass-screenshots/'+engine+'-griego-ipad.png',animations:'disabled'});
 await page.locator('#language-la').tap();
 await page.setViewportSize({width:320,height:760});
 await page.locator('#theme').tap();assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
 await page.waitForFunction(()=>[...document.querySelectorAll('[data-lexicon-optical-theme]')].every(n=>n.dataset.lexiconOpticalTheme==='dark'));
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
