import assert from 'node:assert/strict';import {createServer} from 'node:http';import {readFile} from 'node:fs/promises';import {resolve,extname,sep} from 'node:path';import {chromium,webkit} from 'playwright';import {fixture} from '../tests/morpheus-fixture.mjs';
const root=resolve('.'),name=process.argv[2]??'chromium',type={chromium,webkit}[name],{bytes,pin}=fixture();
let denied=false;const requests=[],outside=[],errors=[];
const server=createServer(async(req,res)=>{if(denied){requests.push(req.url);res.writeHead(503).end();return;}
 const u=new URL(req.url,'http://localhost');if(u.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html><meta charset="utf-8"><script type="module">import {createMorpheusStore} from "/morpheus-store.mjs";window.make=opts=>createMorpheusStore(opts);window.ready=true;</script>');return;}
 const path=resolve(root,'.'+u.pathname);if(!path.startsWith(root+sep)||!['.mjs','.js'].includes(extname(path))){res.writeHead(404).end();return;}
 try{res.writeHead(200,{'Content-Type':'text/javascript'}).end(await readFile(path));}catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/';let browser;
try{
 browser=await type.launch();const ctx=await browser.newContext(),page=await ctx.newPage();page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>console.log('browser:',m.text()));ctx.on('request',r=>{if(!r.url().startsWith(url)&&!r.url().startsWith('blob:'))outside.push(r.url())});
 await page.goto(url);await page.waitForFunction(()=>window.ready);
 const result=await page.evaluate(async({data,pin})=>{
  const options={name:'fixture-morpheus',pin},store=make(options),file=new Blob([Uint8Array.from(data)]),progress=[];
  const initial=await store.status();console.log('status');const installed=await store.install(file,p=>progress.push(p));console.log('installed');const value=await store.query('59591',{limit:1});console.log('queried');const compound=await store.query('59590|dia/');
  const corrupt=Uint8Array.from(data);corrupt[corrupt.length-10]^=1;let rejected=false;try{await store.install(new Blob([corrupt]));}catch{rejected=true;}
  console.log('corrupt rejected');const restored=await make(options).query('59591',{limit:1}),other=await make({...options,name:'other-fixture'}).status();console.log('restored');window.options=options;
  return {initial,installed,progress,value,compound,rejected,restored,other};
 },{data:[...bytes],pin});
 assert.equal(result.initial.installed,false);assert.equal(result.installed.readings,2);assert.equal(result.progress.length,1);assert.equal(result.value.groups[0].principalParts.future[0].surface,'λύσω');assert.equal(result.value.requestedIdentity.rawLemma,'lu/w2');assert.equal(result.value.selected,null);assert.equal(result.compound.status,'not-found');assert(result.rejected);assert.deepEqual(result.value,result.restored);assert.equal(result.other.installed,false);
 denied=true;const offline=await page.evaluate(()=>Promise.race([make(options).query('59591',{limit:1}),new Promise((_,reject)=>setTimeout(()=>reject(Error('offline lookup timeout')),30000))]));assert.deepEqual(offline,result.value);assert.deepEqual(requests,[]);assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({browser:name,synthetic:true,atomicRollback:true,isolatedStores:true,offlineLookup:true,externalRequests:0,originRequests:0}));
}finally{await browser?.close();await new Promise(r=>server.close(r));}
