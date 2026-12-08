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
