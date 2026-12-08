import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const spec=JSON.parse(readFileSync(new URL('../experimental/bergamot-models.json',import.meta.url),'utf8'));
test('experimental package and model inputs are pinned and limited to the required language pairs',()=>{
  assert.equal(spec.packageName,'@browsermt/bergamot-translator');
  assert.equal(spec.packageVersion,'0.4.9');
  assert.match(spec.modelCommit,/^[a-f0-9]{40}$/);
  assert.equal(spec.models.length,6);
  assert.equal(new Set(spec.models.map(x=>x.name)).size,6);
  for(const pair of ['fren','enes']){
    assert.deepEqual(spec.models.filter(x=>x.pair===pair).map(x=>x.part).sort(),['lex','model','vocab']);
  }
  for(const model of spec.models){
    assert.match(model.sha256,/^[a-f0-9]{64}$/);
    assert.match(model.rawSha256,/^[a-f0-9]{64}$/);
    assert.ok(model.rawBytes>model.bytes);
    assert.match(model.legacyName,/^[a-z0-9.]+$/);
    assert.ok(Number.isInteger(model.bytes)&&model.bytes>0);
    assert.match(model.name,/^[a-z0-9.]+\.gz$/);
  }
  assert.equal(spec.models.reduce((n,x)=>n+x.bytes,0),32561245);
});

import {translatePivot} from '../bergamot.mjs';
test('empty pivot output retries the same models as two explicit legs',async()=>{
  const calls=[];
  const call=async(name,[request])=>{
    assert.equal(name,'translate');calls.push([request.models.map(x=>x.from+x.to),request.texts[0].text]);
    return [{target:{text:request.models.length===2?'':request.models[0].from==='fr'?'love':'amar'}}];
  };
  assert.equal(await translatePivot(call,'aimer'),'amar');
  assert.deepEqual(calls,[[['fren','enes'],'aimer'],[['fren'],'aimer'],[['enes'],'love']]);
  assert.equal(await translatePivot(async()=>[{target:{text:' '}}],'aimer'),null);
});
