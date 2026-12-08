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
  const page=await context.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(String(error)));
  await page.goto(url);
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{}, {timeout:60000});
  await page.locator('#download').click();
  await page.waitForFunction(()=>document.querySelector('#dictionary-status').textContent.includes('72.163'),{}, {timeout:240000});
  const query=async term=>{
    await page.locator('#query').fill(term);
    await page.locator('#search').click();
    await page.waitForFunction(()=>document.querySelector('#status').textContent!=='Buscando…',{}, {timeout:120000});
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
  await page.waitForFunction(()=>document.querySelector('#lemma').textContent.trim()==='ab,',{}, {timeout:60000});
  if(!await page.locator('#settings').isVisible())await page.locator('#settings-toggle').click();
  await page.locator('#reading-font').selectOption('gentium');
  await page.locator('#morph-install').click();
  await page.waitForFunction(()=>document.querySelector('#morph-status').textContent.includes('Disponible offline'),{}, {timeout:240000});
  const inflected=await query('amaverat');
  assert.ok(inflected.some(h=>key(h)==='amo'),'Collatinus did not resolve amaverat');
  unavailable=true;
  if(name==='chromium')await context.setOffline(true);
  await page.goto(url+'?offline-dictionary=1',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#dictionary-status').textContent.includes('72.163'),{}, {timeout:60000});
  await page.waitForFunction(()=>document.querySelector('#morph-status').textContent.includes('Disponible offline'),{}, {timeout:60000});
  assert.equal(await page.locator('html').getAttribute('data-font'),'gentium');
  const offline=await query('amaverat');
  assert.ok(offline.some(h=>key(h)==='amo'),'Offline morphology unavailable');
  assert.deepEqual(errors,[]);
  console.log(name+': verified dictionary, homographs, ligatures, exact cross-reference, history, Gentium preference and offline Collatinus.');
  await context.close();
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
