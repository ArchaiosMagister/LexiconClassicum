import test from 'node:test';
import assert from 'node:assert/strict';
import {validateBergamotManifest,createWorkerRpc,bergamotLocations} from '../bergamot.mjs';
const paths=['translator.js','worker/translator-worker.js','worker/bergamot-translator-worker.js','worker/bergamot-translator-worker.wasm','registry.json',...['fren','enes'].flatMap(p=>['models/model.'+p+'.intgemm.alphas.bin','models/lex.50.50.'+p+'.s2t.bin','models/vocab.'+p+'.spm'])];
const manifest={version:'0.4.9',pivot:'en',modelCommit:'e7957fc407441a5e3e35bbcbf9d60d9b35764618',entries:paths.map(path=>({path,bytes:100,sha256:'a'.repeat(64)}))};
test('asset manifest accepts only the pinned version and exact allowlist',()=>{
  assert.equal(validateBergamotManifest(manifest),manifest);
  assert.throws(()=>validateBergamotManifest({...manifest,pivot:'de'}));
  assert.throws(()=>validateBergamotManifest({...manifest,entries:manifest.entries.slice(1)}));
  for(const invalid of [{path:'../app.mjs'},{path:'https://example.com/worker.js'},{path:paths[1]},{bytes:0},{sha256:'a'}]){
    assert.throws(()=>validateBergamotManifest({...manifest,entries:[{...manifest.entries[0],...invalid},...manifest.entries.slice(1)]}));
  }
});
class WorkerMock extends EventTarget{
  messages=[];terminated=false;
  postMessage(data,transfer){this.messages.push({data,transfer});}
  terminate(){this.terminated=true;}
  reply(data){this.dispatchEvent(new MessageEvent('message',{data}));}
}
test('worker RPC supports transferable buffers and rejects stale/failed responses',async()=>{
  const worker=new WorkerMock(),rpc=createWorkerRpc(worker);
  const buffer=new ArrayBuffer(8);
  const p=rpc.call('loadTranslationModel',[{from:'fr',to:'en'},{model:buffer}],[buffer]);
  assert.equal(worker.messages[0].data.name,'loadTranslationModel');
  assert.equal(worker.messages[0].transfer[0],buffer);
  worker.reply({id:900,result:'unrelated'});
  worker.reply({id:1,result:'ok'});
  assert.equal(await p,'ok');
  const err=rpc.call('translate');worker.reply({id:2,error:{message:'failure'}});
  await assert.rejects(err,/failure/);rpc.close();assert.ok(worker.terminated);
});
test('worker RPC abort terminates worker and rejects all pending operations',async()=>{
  const worker=new WorkerMock(),controller=new AbortController(),rpc=createWorkerRpc(worker,controller.signal);
  const p=rpc.call('initialize');controller.abort();
  await assert.rejects(p,{name:'AbortError'});assert.ok(worker.terminated);
  await assert.rejects(rpc.call('translate'),{name:'AbortError'});
});
test('worker RPC timeout is bounded',async()=>{
  const worker=new WorkerMock(),rpc=createWorkerRpc(worker,undefined,5);
  await assert.rejects(rpc.call('initialize'),/no responde/);assert.ok(worker.terminated);
});

test('portable translation assets and caches are isolated from host updates and other apps',()=>{
 const root=bergamotLocations('https://example.test/MagisterGaffiot/bergamot.mjs');
 assert.equal(root.cache,'magistergaffiot-bergamot-0.4.9-e7957fc4');
 assert.equal(root.base,'https://example.test/MagisterGaffiot/build/bergamot/');
 const a=bergamotLocations('https://example.test/Gen/vendor/lexicon-core/bergamot.mjs');
 const b=bergamotLocations('https://example.test/Scrinium/lexicon-core/bergamot.mjs');
 assert.notEqual(a.cache,b.cache);assert.notEqual(a.cache,root.cache);
 assert.equal(a.base,'https://example.test/Gen/vendor/lexicon-translation/bergamot/');
 assert.equal(a.marker,a.base+'assets.json');
 assert(a.workerUrls.every(url=>url.startsWith(a.base+'worker/')));
 assert(a.workerUrls.every(url=>!url.includes('/lexicon-core/')));
});
