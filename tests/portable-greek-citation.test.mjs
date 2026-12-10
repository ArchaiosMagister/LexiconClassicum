import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createLexiconClassicum} from '../lexicon-classicum.mjs';
import {candidateKey,dictionaryKey,glossKey} from '../portable-identity.mjs';
import {greekCitationEvidence,CITATION_SLOTS} from '../portable-greek-citation.mjs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const candidate={source:'Eulexis',sourceId:'59590',lemma:'λύω',baseLemma:'λύω',lemmaStatus:'engine-attested',prefixes:[],dictionaryMatches:[{source:'Bailly 2020 4.8',ordinal:8}]};
const original={sourceId:'59590',status:'ok',principalParts:{present:[{surface:'λύω',sourceTag:'pres act ind 1st sg',sourceLocation:{shard:1,line:3}},{surface:'λύω',sourceTag:'pres act ind 1st sg attic',sourceLocation:{shard:2,line:9}}],aorist:[{surface:'ἔλυσα',sourceTag:'aor act ind 1st sg'}]},genitives:[]};
const generated={sourceId:'59590',status:'ok',groups:[{rawLemma:'lu/w',lemma:'λύω',principalParts:{future:[{surface:'λύσω',evidence:'engine-generated'}]}}]};
test('persistent identity distinguishes source revisions, homographs, decompositions and entries',()=>{
 assert.equal(candidateKey(candidate),candidateKey({...candidate,id:'different-transient-index',rawLemma:'other display'}));
 assert.notEqual(candidateKey(candidate),candidateKey({...candidate,sourceId:'59591'}));
 assert.notEqual(candidateKey(candidate),candidateKey({...candidate,sourceId:'59590|a)po/',lemmaStatus:'decomposed'}));
 assert.notEqual(candidateKey(candidate),candidateKey({source:'Collatinus',sourceId:'59590'}));
 assert.throws(()=>candidateKey({...candidate,lemmaStatus:'decomposed'}),/identity/);
 assert.notEqual(dictionaryKey({authority:'Bailly 2020 4.8',ordinal:8}),dictionaryKey({authority:'Gaffiot 2016',ordinal:8}));
 const record={authority:'Gaffiot 2016',language:'la',ordinal:8,index:2,source:'aimer',kind:'definition'};
 assert.notEqual(glossKey(record),glossKey({...record,index:3}));
 assert.notEqual(glossKey(record),glossKey({...record,source:'adorer'}));
 assert.equal(glossKey(record),glossKey({...record,translated:'amar'}));
 assert.throws(()=>dictionaryKey({authority:'Bailly 2020 4.8',ordinal:8,language:'la'}),/identity/);
});
test('Greek evidence preserves original slot alternatives and does not fill them from Morpheus',()=>{
 const dictionary={authority:'Bailly 2020 4.8',ordinal:8,sourceHead:'λύω',forms:[{value:'λύσω',tense:'future'}]};
 const r=greekCitationEvidence(candidate,{original,generated,dictionary});
 assert.equal(r.native.principalParts.present.length,1);
 assert.equal(r.native.principalParts.present[0].evidence.length,2);
 assert.deepEqual(r.native.principalParts.future,[]);
 assert.equal(r.native.allSixPresent,false);
 assert.equal(r.morpheus.groups[0].principalParts.future[0].surface,'λύσω');
 assert.equal(r.bailly.forms[0].value,'λύσω');assert.equal(r.bailly.identityRelation,'explicit-dictionary-lookup-candidate');
 assert.equal(r.selected,null);assert.equal(r.certified,false);
 assert.throws(()=>greekCitationEvidence(candidate,{original:{...original,sourceId:'59591'}}),/Mismatched/);
 assert.throws(()=>greekCitationEvidence(candidate,{original,dictionary:{...dictionary,ordinal:9}}),/matching/);
});
test('decomposed Greek identities never promote the base or generated groups',()=>{
 const c={...candidate,sourceId:'59590|a)po/',lemma:null,lemmaStatus:'decomposed',prefixes:['ἀπό']};
 const r=greekCitationEvidence(c,{original:{...original,sourceId:c.sourceId},generated:{...generated,sourceId:c.sourceId}});
 assert.equal(r.lemma,null);assert.equal(r.status,'decomposed');assert.equal(r.morpheus,null);
});
test('facade defaults to native Greek evidence only; dictionary failure is isolated',async()=>{
 const requests=[];
 const lexicon=createLexiconClassicum({workerFactory:url=>{
  const listeners=new Map();
  return {addEventListener(key,fn){listeners.set(key,fn)},terminate(){},postMessage({id,method,args}){
   const file=url.pathname.split('/').at(-1);requests.push({file,method,args});
   queueMicrotask(()=>listeners.get('message')({data:file==='greek-paradigms-worker.mjs'?{id,result:original}:{id,error:'Dictionary unavailable'}}));
  }};
 }});
 try{
  const a=await lexicon.greekCitation(candidate);
  assert.equal(a.native.status,'ok');assert.equal(requests.length,1);
  assert.equal(a.identity,lexicon.identity.candidateKey(candidate));
  const b=await lexicon.greekCitation(candidate,{dictionaryOrdinal:8});
  assert.equal(b.native.status,'ok');assert.match(b.dictionaryError,/Dictionary unavailable/);
  await assert.rejects(lexicon.greekCitation(candidate,{dictionaryOrdinal:9}),/matching/);
 }finally{lexicon.close();}
});
test('identity pins match the real native worker assets and new modules are precached',async()=>{
 const worker=await readFile(new URL('../morph-worker.js',import.meta.url),'utf8');
 const key=candidateKey({source:'Collatinus',sourceId:'1'});
 for(const match of worker.matchAll(/\['(?:datos|incluidos|motor)\.js',\d+,'([a-f0-9]{40})'\]/gu))assert(key.includes(match[1]));
 const shell=await readFile(new URL('../sw.js',import.meta.url),'utf8');
 for(const name of ['portable-identity.mjs','portable-greek-citation.mjs'])assert(shell.includes("'./"+name+"'"));
});

test('portable facade is isolated from host global Greek readers',()=>{
 const url=new URL('../lexicon-classicum.mjs',import.meta.url).href;
 const code="globalThis.GreekCore=function HostGreekCore(){};globalThis.GreekUtil={host:true};const a=GreekCore,b=GreekUtil;await import("+JSON.stringify(url)+");if(GreekCore!==a||GreekUtil!==b)throw Error('Host Greek reader overwritten');";
 execFileSync(process.execPath,['--input-type=module','-e',code],{cwd:fileURLToPath(new URL('../',import.meta.url))});
});
test('citation slot names stay compatible with original paradigm schema',async()=>{
 const {PRINCIPAL_SLOTS}=await import('../greek-paradigms.mjs');
 assert.deepEqual(CITATION_SLOTS,PRINCIPAL_SLOTS);
});
test('direct, flexed, and suggested dictionary hits have the same persistent identity',async()=>{
 const requests=[];
 const lexicon=createLexiconClassicum({workerFactory:url=>{
  const listeners=new Map();
  return {addEventListener(key,fn){listeners.set(key,fn)},terminate(){},postMessage({id,method,args}){
   const file=url.pathname.split('/').at(-1);requests.push({file,method,args});
   const hit={ordinal:8,head:'amo'};
   let result;
   if(method==='status')result={installed:true};
   if(method==='suggest')result=[hit];
   if(method==='search')result={hits:args.query==='amo'?[hit]:[],exactCount:args.query==='amo'?1:0,truncated:false};
   if(method==='searchMany')result=args.queries.map(()=>({hits:[hit]}));
   if(method==='analyze')result=[{lemma:'amo',sourceId:'1273',morphos:['1ª singular presente de subjuntivo activo']}];
   queueMicrotask(()=>listeners.get('message')({data:result===undefined?{id,error:'Unexpected'}:{id,result}}));
  }};
 }});
 try{
  const a=await lexicon.suggest(['am']);assert.equal(a.status,'ok');
  assert(requests.every(x=>x.file==='dictionary-worker.mjs'));
  const d=await lexicon.search('amo'),f=await lexicon.search('amem');
  assert.equal(d.hits[0].identity,a.hits[0].identity);assert.equal(f.hits[0].identity,a.hits[0].identity);
  assert.equal(a.hits[0].identity,lexicon.identity.dictionaryKey(a.hits[0]));
  assert.equal(a.hits[0].source,'Gaffiot 2016');assert.equal(f.hits[0].language,'la');
 }finally{lexicon.close();}
});
test('suggestion availability and validation do not initialize morphology or fetch assets',async()=>{
 let installed=false,fail=false,created=[];
 const lexicon=createLexiconClassicum({workerFactory:url=>{
  created.push(url.pathname.split('/').at(-1));const listeners=new Map();
  return {addEventListener(key,fn){listeners.set(key,fn)},terminate(){},postMessage({id,method}){
   queueMicrotask(()=>listeners.get('message')({data:fail?{id,error:'Unavailable'}:{id,result:method==='status'?{installed}:[]}}));
  }};
 }});
 try{
  assert.equal((await lexicon.suggest([])).status,'empty');assert.deepEqual(created,[]);
  await assert.rejects(lexicon.suggest(['am'],{limit:21}),/Invalid/);assert.deepEqual(created,[]);
  assert.equal((await lexicon.suggest(['am'])).status,'not-installed');
  installed=true;assert.equal((await lexicon.suggest(['am'])).status,'not-found');
  fail=true;const x=await lexicon.suggest(['am']);assert.equal(x.status,'unavailable');
  assert.match(x.dictionary.error,/Unavailable/);
  assert.deepEqual(created,['dictionary-worker.mjs']);
 }finally{lexicon.close();}
});
