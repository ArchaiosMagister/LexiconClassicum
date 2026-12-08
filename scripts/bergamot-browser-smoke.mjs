// Real browser test of the optional engine, not a mock. No Gaffiot data required.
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
let originUnavailable=false,blockedRequests=0;
const server=createServer(async(req,res)=>{
  if(originUnavailable){blockedRequests++;res.writeHead(503,{'Cache-Control':'no-store'});res.end('Origin unavailable');return;}
  try{
    const pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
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
  const context=await browser.newContext();
  const page=await context.newPage();
  const errors=[];
  page.on('pageerror',error=>errors.push(String(error)));
  await page.goto(url);
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{},{timeout:60000});
  const installed=await page.evaluate(async()=>{
    const api=await import('./bergamot.mjs');
    await api.installBergamot();
    return api.bergamotInstalled();
  });
  assert.equal(installed,true);
  // No origin response can supply an application asset from this point.
  // WebKit's emulated offline reload has an internal error in Playwright 1.51.
  // A fresh navigation with the entire origin unavailable tests the SW cache
  // without conflating that browser-driver problem with an app failure.
  originUnavailable=true;
  if(browserName==='chromium')await context.setOffline(true);
  await page.goto(url+'?offline-check=1',{waitUntil:'domcontentloaded'});
  assert.equal(await page.title(),'MagisterGaffiot');
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{},{timeout:60000});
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
