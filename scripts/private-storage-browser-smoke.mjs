// Actual Eulexis package + synthetic Bailly fixture. No private Bailly file in CI.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium,webkit} from 'playwright';
const name=process.argv[2]??'chromium',type={chromium,webkit}[name];
if(!type)throw Error('Unknown browser');
const root=resolve('.'),shell=(await readFile('sw.js','utf8')).match(/const SHELL=(\[[^\]]+\])/)[1];
const allowed=new Set([...shell.matchAll(/'\.\/([^']+)'/g)].map(m=>m[1]).concat(['sw.js']));
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.ttf':'font/ttf','.txt':'text/plain; charset=utf-8','.md':'text/plain; charset=utf-8'};
const harness='<!doctype html><meta charset="utf-8"><input type="file" id="file"><script type="module">window.ready=true;</script>';
let unavailable=false;
const server=createServer(async(req,res)=>{
  if(unavailable){res.writeHead(503);res.end();return;}
  const path=new URL(req.url,'http://localhost').pathname.slice(1);
  try{
    if(path==='harness.html'){res.writeHead(200,{'Content-Type':mime['.html']});res.end(harness);return;}
    if(path!==''&&!allowed.has(path)){res.writeHead(404);res.end();return;}
    const file=path||'index.html';
    res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream','Cache-Control':'no-store'});
    res.end(await readFile(resolve(root,file)));
  }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port+'/';
let browser;
try{
  browser=await type.launch({headless:true});
  const context=await browser.newContext(),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(url+'harness.html');
  await page.evaluate(async()=>{
    await navigator.serviceWorker.register('./sw.js');await navigator.serviceWorker.ready;
    if(!navigator.serviceWorker.controller)await new Promise(r=>navigator.serviceWorker.addEventListener('controllerchange',r,{once:true}));
    window.newEngine=()=>{
      window.ew?.terminate();
      const worker=new Worker('./eulexis-worker.mjs',{type:'module'});
      let id=0;const pending=new Map();
      worker.onmessage=({data})=>{const p=pending.get(data.id);if(!p)return;pending.delete(data.id);clearTimeout(p.timer);data.error?p.reject(Error(data.error)):p.resolve(data.result);};
      window.ew=worker;window.call=(method,args={})=>new Promise((resolve,reject)=>{
        const n=++id,timer=setTimeout(()=>{pending.delete(n);reject(Error('worker timeout'));},60000);pending.set(n,{resolve,reject,timer});worker.postMessage({id:n,method,args});
      });
    };
    window.newEngine();
  });
  assert.deepEqual(await page.evaluate(()=>call('status')),{installed:false});
  await page.locator('#file').setInputFiles(resolve('.lexicon-local/eulexis-local.json'));
  const imported=await page.evaluate(()=>call('import',{file:document.querySelector('#file').files[0]}));
  assert.equal(imported.lemmas,98518);
  for(const [query,expected] of [['ἔλυσαν','λύω'],['λόγου','λόγος'],['λέγοι','λέγω'],['ἔλαβον','λαμβάνω'],['ἦν','εἰμί']]){
    const results=await page.evaluate(q=>call('analyze',{query:q}),query);
    assert.ok(results.some(r=>r.base.normalize('NFC')===expected.normalize('NFC')),query);
    assert.ok(results.every(r=>!('trad' in r)&&!('regime' in r)));
  }
  await assert.rejects(page.evaluate(()=>call('import',{file:new Blob(['invalid'])})),/paquete privado/);
  assert.equal((await page.evaluate(()=>call('status'))).lemmas,98518);
  const local=await page.evaluate(async()=>{
    const {createBaillyStore}=await import('./bailly-store.mjs');
    const {partitionBailly}=await import('./bailly-install.mjs');
    const book=(name,type,heads)=>({schema:'lexicon-classicum/stardict-1',metadata:{bookname:name,sametypesequence:type,wordcount:String(heads.length),date:'fixture'},audit:{entries:heads.length},synonyms:[],entries:heads.map((head,ordinal)=>({head,ordinal,offset:ordinal,size:1,sha256:'a'.repeat(64),fields:[{type,text:'<b>fixture</b>'}]}))});
    const data={...book('Bailly','h',['λόγος','λόγος ²','ἐπιϐάλλω']),language:'grc',archive_sha256:'fixture',bibliography:book('biblio.2020','x',['Plat.']),license_files:[{text:'fixture'}]};
    const pin={archiveSha256:'fixture',date:'fixture',entries:3,bibliography:1,sha256:'fixture'};
    const prepared=partitionBailly(data,pin),store=createBaillyStore({name:'lexicon-test-bailly'});
    await store.replace(prepared);
    // Force a real transaction abort after clear() and initial writes; the prior data must survive.
    try{await store.replace({...prepared,blocks:[...prepared.blocks,['bad',()=>{}]]});throw Error('Expected rollback');}catch(error){if(error.message==='Expected rollback')throw error;}
    const recreated=createBaillyStore({name:'lexicon-test-bailly'});
    const h=await recreated.search('λόγος'),b=await recreated.entry(0,true);
    window.testBailly=recreated;
    return {hits:h.hits.length,numbered:(await recreated.search('λόγος 2')).hits[0].ordinal,typography:(await recreated.search('ἐπιβάλλω')).hits[0].ordinal,bibliography:b.fields[0].type,count:(await recreated.status()).count};
  });
  assert.deepEqual(local,{hits:2,numbered:1,typography:2,bibliography:'x',count:3});
  unavailable=true;
  if(name==='chromium')await context.setOffline(true);
  await page.evaluate(()=>newEngine());
  assert.equal((await page.evaluate(()=>call('status'))).lemmas,98518);
  assert.ok((await page.evaluate(()=>call('analyze',{query:'ἔλυσαν'}))).some(r=>r.base.normalize('NFC')==='λύω'));
  assert.equal((await page.evaluate(()=>testBailly.entry(2))).head,'ἐπιϐάλλω');
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({browser:name,eulexisLemmas:98518,realQueries:5,invalidImportRejected:true,offlineWorkerRestart:true,baillySynthetic:local,atomicRollback:true}));
  await context.close();
}finally{await browser?.close();await new Promise(r=>server.close(r));}
