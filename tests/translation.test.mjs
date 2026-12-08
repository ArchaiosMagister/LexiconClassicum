import test from 'node:test';
import assert from 'node:assert/strict';
import {translateLocal,translationBatch,MAX_TRANSLATION_CHARS,LANGUAGES} from '../translation.mjs';
test('translation respects input bounds and language pair',()=>{
  assert.deepEqual(translationBatch([' aller ','venir']),['aller','venir']);
  for(const texts of [[],[' '],['a'.repeat(MAX_TRANSLATION_CHARS+1)],Array(61).fill('a'),Array(5).fill('a'.repeat(4000))]){
    assert.throws(()=>translationBatch(texts));
  }
  assert.deepEqual(LANGUAGES,{sourceLanguage:'fr',targetLanguage:'es'});
});
test('local translation deduplicates identical glosses, retains order and destroys engine',async()=>{
  const called=[],progress=[];let destroyed=false;
  const api={async create(opts){assert.equal(opts.sourceLanguage,'fr');assert.equal(opts.targetLanguage,'es');
    return {async translate(s){called.push(s);return 'es:'+s;},destroy(){destroyed=true;}};
  }};
  const results=await translateLocal(api,['aller','venir','aller'],{onProgress:(a,b)=>progress.push([a,b])});
  assert.deepEqual(results,['es:aller','es:venir','es:aller']);
  assert.deepEqual(called,['aller','venir']);assert.deepEqual(progress,[[1,3],[2,3],[3,3]]);assert.ok(destroyed);
});
test('unavailable API, failed response and cancellation are explicit',async()=>{
  await assert.rejects(translateLocal(null,['aller']),/no dispone/);
  let destroyed=false;
  await assert.rejects(translateLocal({async create(){return {async translate(){return ' ';},destroy(){destroyed=true;}};}},['aller']),/vacía/);
  assert.ok(destroyed);
  const controller=new AbortController();controller.abort();
  let called=false;
  await assert.rejects(translateLocal({async create(){called=true;}},['aller'],{signal:controller.signal}),{name:'AbortError'});
  assert.equal(called,false);
});

import {candidateFrenchText,partitionTranslation} from '../translation.mjs';
test('plain French candidates omit grammar-only text and cross-reference instructions',()=>{
  assert.equal(candidateFrenchText(' la nuit ; '),'la nuit ;');
  assert.equal(candidateFrenchText('aimer'),'aimer');
  for(const s of ['m.','adj.','cf. amo','de la','12, 3','\\future{aimer}','ἀγάπη'])assert.equal(candidateFrenchText(s),null,s);
});
test('partitioning preserves order and respects per-request translation limits',()=>{
  const texts=Array.from({length:155},(_,i)=>'sens français '+i);
  const groups=partitionTranslation(texts);
  assert.deepEqual(groups.map(g=>g.length),[60,60,35]);
  assert.deepEqual(groups.flat(),texts.map((_,i)=>i));
  for(const g of groups)assert.equal(translationBatch(g.map(i=>texts[i])).length,g.length);
  assert.deepEqual(partitionTranslation(['a'.repeat(4000),'b'.repeat(4000),'c'.repeat(4000),'d'.repeat(4000),'e'.repeat(4000)]),[[0,1,2,3],[4]]);
});

import {translateWithFallback} from '../translation.mjs';
test('unavailable native API falls back to the installed or explicitly downloadable local engine',async()=>{
  const api={async create(){return {async translate(text){return 'es:'+text;}};}};
  let nativeCalls=0,downloads=0;
  const nativeApi={async create(){nativeCalls++;throw Error('Unsupported language pair');}};
  const installed=await translateWithFallback(['combat'],{nativeApi,localApi:api});
  assert.deepEqual(installed,{engine:'bergamot',output:['es:combat']});assert.equal(nativeCalls,0);
  const out=await translateWithFallback(['combat'],{nativeApi,prepareLocal:async()=>{downloads++;return api;}});
  assert.deepEqual(out,installed);assert.equal(nativeCalls,1);assert.equal(downloads,1);
  await assert.rejects(translateWithFallback(['combat'],{nativeApi,targetLanguage:'ca',prepareLocal:async()=>{downloads++;return api;}}),/Unsupported/);
  assert.equal(downloads,1);
});
test('short translation groups preserve every fragment and render incrementally',async()=>{
  assert.deepEqual(partitionTranslation(Array(25).fill('combat'),{maxItems:12,maxChars:4000}).map(x=>x.length),[12,12,1]);
  const seen=[];
  await translateLocal({async create(){return {async translate(s){return s+'!';}};}},['a','b','a'],{onResult:(s,i)=>seen.push([s,i])});
  assert.deepEqual(seen,[['a!',0],['b!',1],['a!',2]]);
});
