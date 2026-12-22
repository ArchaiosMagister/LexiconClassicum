import test from 'node:test';
import assert from 'node:assert/strict';
import {complete,buildVocabulary} from './school-engine.mjs';

test('preserva expresiones docentes y añade las demás una sola vez',async()=>{
  const text='tribunus plebis et magister equitum';
  const saved={start:0,end:15,manual:true,meaning:'revisado'};
  const doc={tokens:[],expressions:[saved]};
  const result=await complete(doc,text);
  assert.equal(result.expressions.length,2);
  assert.equal(result.expressions[0],saved);
  assert.deepEqual(await complete(result,text),result);
  assert.equal(doc.expressions.length,1);
});

test('agrupa por identidad sin resolver ni borrar variantes',()=>{
  const row=(lid,trad)=>({sel:{lid},cands:[{language:'la',lemma:'liber',key:String(lid),lid,trad}]});
  const result=buildVocabulary({tokens:[row(1,'libro'),row(2,'libre'),row(1,'obra'),{cands:[]}]});
  assert.equal(result.entries.length,2);
  assert.deepEqual(result.entries[0].occurrences.map(o=>o.choice.trad),['libro','obra']);
  assert.equal(result.unresolved.length,1);
});
