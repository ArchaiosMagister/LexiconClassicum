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

import {retryForms,usableTranslation} from '../translation.mjs';
test('empty gloss retry is formatting-only and does not invent context',async()=>{
  assert.deepEqual(retryForms(' ; aimer : '),[{text:'aimer',addedPeriod:false},{text:'aimer.',addedPeriod:true}]);
  assert.deepEqual(retryForms('a\u200bimer'),[{text:'aimer',addedPeriod:false},{text:'aimer.',addedPeriod:true}]);
  assert.equal(usableTranslation('...'),false);
  assert.equal(usableTranslation('sí'),true);
  const seen=[];
  const api={async create(){return {async translate(text){seen.push(text);return text==='aimer.'?'amar.':' ';}};}};
  assert.deepEqual(await translateLocal(api,['aimer']),['amar']);
  assert.deepEqual(seen,['aimer','aimer.']);
});
test('a permanently empty fragment does not interrupt later glosses and remains explicitly null',async()=>{
  const seen=[],progress=[];
  const api={async create(){return {async translate(text){return text.startsWith('lacune')?'':text==='aimer'?'amar':'venir';}};}};
  const out=await translateLocal(api,['aimer','lacune','venir','lacune'],{allowPartial:true,onResult:(s,i)=>seen.push([s,i]),onProgress:(n,total)=>progress.push([n,total])});
  assert.deepEqual(out,['amar',null,'venir',null]);
  assert.deepEqual(seen,[['amar',0],['venir',2]]);
  assert.deepEqual(progress,[[1,4],[2,4],[3,4],[4,4]]);
});
test('fallback only processes missing indices, preserving earlier successes and order',async()=>{
  const calls=[],seen=[];
  const localApi={async create(){return {async translate(s){return s.startsWith('lacune')?'':'es:'+s;}};}};
  const nativeApi={async create(){return {async translate(s){calls.push(s);return 'recuperado';}};}};
  const result=await translateWithFallback(['aimer','lacune','venir'],{localApi,nativeApi,onResult:(s,i)=>seen.push([s,i])});
  assert.deepEqual(result,{engine:'mixed',output:['es:aimer','recuperado','es:venir']});
  assert.deepEqual(calls,['lacune']);
  assert.deepEqual(seen,[['es:aimer',0],['es:venir',2],['recuperado',1]]);
});
test('native empty fragments can use the downloadable engine without replacing completed results',async()=>{
  const nativeApi={async create(){return {async translate(s){return s.startsWith('lacune')?'':'es:'+s;}};}};
  let calls=0;
  const result=await translateWithFallback(['aimer','lacune'],{nativeApi,prepareLocal:async()=>({async create(){return {async translate(s){calls++;assert.equal(s,'lacune');return 'recuperado';}};}})});
  assert.deepEqual(result,{engine:'mixed',output:['es:aimer','recuperado']});
  assert.equal(calls,1);
});
test('all missing results are honest, and a late failure preserves successful fragments',async()=>{
  const empty={async create(){return {async translate(){return '';}};}};
  assert.deepEqual(await translateWithFallback(['lacune','autre'],{localApi:empty}),{engine:'bergamot',output:[null,null]});
  const broken={async create(){return {async translate(s){if(s==='aimer')return 'amar';throw Error('engine stopped');}};}};
  assert.deepEqual(await translateWithFallback(['aimer','venir'],{localApi:broken}),{engine:'bergamot',output:['amar',null]});
  const cancelled=new AbortController();
  const aborting={async create(){return {async translate(){cancelled.abort();return '';}};}};
  let fallback=false;
  await assert.rejects(translateWithFallback(['aimer'],{localApi:aborting,nativeApi:{async create(){fallback=true;}},signal:cancelled.signal}),{name:'AbortError'});
  assert.equal(fallback,false);
});

import {partitionArticle,frenchTranslationInput,MAX_ARTICLE_GLOSSES} from '../translation.mjs';
test('article translation uses one engine and never stops at twelve fragments',async()=>{
  const texts=Array.from({length:75},(_,i)=>'sens '+i);
  assert.throws(()=>translationBatch(texts));
  assert.deepEqual(partitionArticle(texts),[texts.map((_,i)=>i)]);
  let creations=0,destructions=0;
  const api={async create(){creations++;return {async translate(s){return 'es:'+s;},destroy(){destructions++;}};}};
  const result=await translateWithFallback(texts,{article:true,localApi:api});
  assert.equal(result.output.length,75);
  assert.equal(result.output.at(-1),'es:sens 74');
  assert.equal(creations,1);assert.equal(destructions,1);
  assert.deepEqual(partitionArticle(Array(MAX_ARTICLE_GLOSSES+1).fill('sens')).map(g=>g.length),[MAX_ARTICLE_GLOSSES,1]);
});
test('dictionary abbreviations are expanded only in translator input',async()=>{
  assert.equal(frenchTranslationInput("prendre qqch. des mains de qqn ;"),"prendre quelque chose des mains de quelqu’un ;");
  assert.equal(frenchTranslationInput("prendre, cf."),"prendre");
  assert.equal(frenchTranslationInput("Cicéron, quelque chose"),"Cicéron, quelque chose");
  const source='prendre qqch.';
  let input;
  const result=await translateLocal({async create(){return {async translate(s){input=s;return 'tomar algo';}};}},[source]);
  assert.equal(input,'prendre quelque chose');
  assert.deepEqual(result,['tomar algo']);assert.equal(source,'prendre qqch.');
});

import {externalTranslationUrl} from '../translation.mjs';
test('external translation fallback is a bounded explicit link to the unresolved French text',()=>{
  assert.equal(externalTranslationUrl([]),null);
  const url=new URL(externalTranslationUrl(['prendre à soi, prendre','autre']));
  assert.equal(url.origin,'https://translate.google.com');
  assert.equal(url.searchParams.get('sl'),'fr');assert.equal(url.searchParams.get('tl'),'es');
  assert.equal(url.searchParams.get('text'),'prendre à soi, prendre');
  assert.ok(new URL(externalTranslationUrl(['a'.repeat(4000)])).searchParams.get('text').length<=1800);
});
