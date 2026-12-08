import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {verifiedModelBytes,downloadModel} from '../scripts/model-download.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
const raw=Buffer.from('synthetic model fixture only'),gz=gzipSync(raw);
const model={name:'model.fren.intgemm.alphas.bin.gz',legacyName:'model.fren.intgemm.alphas.bin',pair:'fren',bytes:gz.length,sha256:hash(gz),rawBytes:raw.length,rawSha256:hash(raw)};
const spec={modelCommit:'a'.repeat(40),legacyRegistryVersion:'0.3.4'};
test('both compressed and raw representations are independently verified',()=>{
  assert.deepEqual(verifiedModelBytes(gz,model),raw);
  assert.deepEqual(verifiedModelBytes(raw,model),raw);
  assert.throws(()=>verifiedModelBytes(Buffer.from('invalid'),model),/Huella incorrecta/);
  assert.throws(()=>verifiedModelBytes(gz,{...model,rawSha256:'0'.repeat(64)}),/Huella incorrecta/);
});
test('alternate download is allowed only if its digest matches',async()=>{
  const urls=[];
  const result=await downloadModel(model,spec,{fetcher:async url=>{
    urls.push(url);return urls.length===1?new Response('',{status:404}):urls.length===2?new Response('wrong'):new Response(raw);
  }});
  assert.deepEqual(result,raw);
  assert.equal(urls.length,3);
  assert.equal(urls[0],'https://storage.googleapis.com/bergamot-models-sandbox/0.3.4/fren/model.fren.intgemm.alphas.bin');
  assert.ok(urls.every(u=>u.startsWith('https://storage.googleapis.com/')));
});
test('all missing or corrupt sources fail explicitly',async()=>{
  await assert.rejects(downloadModel(model,spec,{fetcher:async()=>new Response('wrong')}),/No se pudo obtener/);
});

test('verified model cache avoids repeat downloads and repairs corrupt entries',async()=>{
  const cacheDirectory=await mkdtemp(join(tmpdir(),'gaffiot-model-cache-'));
  try{
    let requests=0;
    const fetcher=async()=>{requests++;return new Response(gz);};
    assert.deepEqual(await downloadModel(model,spec,{fetcher,cacheDirectory}),raw);
    assert.equal(requests,1);
    const path=join(cacheDirectory,model.rawSha256);
    assert.deepEqual(await readFile(path),raw);
    assert.deepEqual(await downloadModel(model,spec,{fetcher,cacheDirectory}),raw);
    assert.equal(requests,1);
    await writeFile(path,'invalid');
    assert.deepEqual(await downloadModel(model,spec,{fetcher,cacheDirectory}),raw);
    assert.equal(requests,2);
    assert.deepEqual(await readFile(path),raw);
    await assert.rejects(downloadModel(model,spec,{fetcher,cacheDirectory,localDirectory:join(cacheDirectory,'missing')}),/copia local válida/);
    assert.equal(requests,2);
  }finally{await rm(cacheDirectory,{recursive:true,force:true});}
});
