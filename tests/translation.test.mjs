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
