// Real PDF and dictionary end-to-end validation. Only aggregate metadata is logged.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,stat,mkdtemp,writeFile,rm} from 'node:fs/promises';
import {resolve,extname,sep,join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {chromium,webkit} from 'playwright';
import {VERIFIED_PDF} from '../page-index.mjs';
import {key} from '../core.mjs';
const name=process.argv[2]??'chromium',type={chromium,webkit}[name];
if(!type)throw Error('Unknown browser: '+name);
const root=resolve(process.argv[3]??'.'),prefix='/MagisterGaffiot/';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.wasm':'application/wasm','.svg':'image/svg+xml','.ttf':'font/ttf','.txt':'text/plain; charset=utf-8'};
const temp=await mkdtemp(join(tmpdir(),'gaffiot-real-pdf-'));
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
let browser;
try{
  const response=await fetch(VERIFIED_PDF.url,{signal:AbortSignal.timeout(120000)});
  assert.equal(response.ok,true,'PDF source HTTP '+response.status);
  const bytes=Buffer.from(await response.arrayBuffer());
  assert.equal(bytes.length,VERIFIED_PDF.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),VERIFIED_PDF.sha256);
  const pdfPath=join(temp,'gaffiot.pdf');await writeFile(pdfPath,bytes);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+server.address().port+prefix;
  browser=await type.launch({headless:true});
  const context=await browser.newContext({viewport:{width:820,height:1180}});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(String(error)));
  await page.goto(url);
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{}, {timeout:60000});
  if(process.env.LEXICON_GAFFIOT_LOCAL)await page.locator('#file').setInputFiles(resolve(process.env.LEXICON_GAFFIOT_LOCAL));
  else {
    if(!await page.locator('#settings').isVisible())await page.locator('#settings-toggle').click();
    await page.locator('#download').click();
  }
  await page.waitForFunction(()=>document.querySelector('#dictionary-status').textContent.includes('72.163'),{}, {timeout:240000});
  await page.locator('#import-pages').waitFor({state:'visible'});
  await page.locator('#page-files').setInputFiles(pdfPath);
  await page.waitForFunction(()=>!document.querySelector('#import-pages').disabled,{}, {timeout:480000});
  const status=await page.locator('#status').textContent();
  assert.match(status,/PDF e índice locales instalados/,status);
  const coverage=await page.evaluate(async()=>{
    const api=await import('./page-index.mjs'),bundle=await api.readPageBundle();
    if(!bundle)throw Error('No local bundle');
    let previous=0;
    for(const n of bundle.index.pages){if(n===null)continue;if(n<previous)throw Error('Page order inversion');previous=n;}
    return api.detailedCoverage(bundle.index);
  });
  assert.equal(coverage.total,72163);
  assert.ok(coverage.direct+coverage.corroborated>=30000,'Insufficient textual coverage '+JSON.stringify(coverage));
  assert.ok(coverage.direct+coverage.corroborated+coverage.estimated>=60000,'Insufficient total coverage '+JSON.stringify(coverage));
  console.log(name+' PDF.js coverage: '+JSON.stringify(coverage));
  // Try known lemmas only; no dictionary content is printed.
  let found=null;
  for(const term of ['ab','amo','mitto','lex','proelium','audio']){
    await page.locator('#query').fill(term);await page.locator('#search-gaffiot').click();
    await page.waitForFunction(()=>document.querySelector('#status').textContent!=='Buscando…',{}, {timeout:60000});
    const heads=await page.locator('#results .result-lemma').allTextContents();
    const i=heads.findIndex(h=>key(h)===term);
    if(i<0)continue;
    if(await page.locator('#results button').nth(i).isVisible())await page.locator('#results button').nth(i).click();
    await page.waitForFunction(()=>!document.querySelector('#reading').hidden&&document.querySelector('#lemma').textContent.trim(),{}, {timeout:60000});
    if(await page.locator('#local-page').isVisible()){found=term;break;}
  }
  assert.ok(found,'No tested lemma has a page link');
  const expected=Number(await page.locator('#local-page').getAttribute('data-page'));
  assert.ok(expected>1&&expected<VERIFIED_PDF.pageCount);
  await page.locator('#local-page').click();
  await page.waitForFunction(n=>document.querySelector('#pdf-view-status').textContent.startsWith('Página PDF '+n+' /'),expected,{timeout:120000});
  assert.equal(Number(await page.locator('#pdf-number').inputValue()),expected);
  // Check that the actual page was rendered, not merely a blank canvas.
  const ink=await page.locator('#pdf-canvas').evaluate(canvas=>{
    const ctx=canvas.getContext('2d');const w=canvas.width,h=canvas.height;
    const pixels=ctx.getImageData(0,0,w,h).data;let dark=0;
    for(let i=0;i<pixels.length;i+=40)if(pixels[i]<180&&pixels[i+1]<180&&pixels[i+2]<180)dark++;
    return {w,h,dark};
  });
  assert.ok(ink.w>300&&ink.h>300&&ink.dark>100,JSON.stringify(ink));
  await page.locator('#pdf-next').click();
  await page.waitForFunction(n=>document.querySelector('#pdf-view-status').textContent.startsWith('Página PDF '+n+' /'),expected+1,{timeout:120000});
  await page.locator('#pdf-close').click();
  unavailable=true;
  if(name==='chromium')await context.setOffline(true);
  await page.goto(url+'?offline-pdf=1',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#dictionary-status').textContent.includes('72.163'),{}, {timeout:60000});
  await page.locator('#query').fill(found);await page.locator('#search-gaffiot').click();
  await page.waitForFunction(()=>document.querySelector('#status').textContent!=='Buscando…',{}, {timeout:60000});
  const heads=await page.locator('#results .result-lemma').allTextContents(),i=heads.findIndex(h=>key(h)===found);
  assert.ok(i>=0);if(await page.locator('#results button').nth(i).isVisible())await page.locator('#results button').nth(i).click();
  await page.locator('#local-page').waitFor({state:'visible'});
  assert.equal(Number(await page.locator('#local-page').getAttribute('data-page')),expected);
  await page.locator('#local-page').click();
  await page.waitForFunction(n=>document.querySelector('#pdf-view-status').textContent.startsWith('Página PDF '+n+' /'),expected,{timeout:120000});
  assert.deepEqual(errors,[]);
  console.log(name+': real single-PDF import, index, nonblank page rendering, adjacent page, offline reload and viewer passed.');
  await context.close();
}finally{
  await browser?.close();
  if(server.listening)await new Promise(resolve=>server.close(resolve));
  await rm(temp,{recursive:true,force:true});
}
