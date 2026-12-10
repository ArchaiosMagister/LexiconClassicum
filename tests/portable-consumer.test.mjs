import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createLexiconClassicum} from '../lexicon-classicum.mjs';
import {entryGlosses,translateGlosses} from '../portable-glosses.mjs';
import {analyzeWords} from '../portable-analysis.mjs';

const records=entryGlosses({language:'la',authority:'Gaffiot 2016',ordinal:7,meanings:[
 {text:'prendre qqch.',kind:'definition',label:'I'},
 {text:'exemple',kind:'gloss',label:'I'},
 {text:'animal',kind:'definition',label:'II'},
 {text:'inconnu',kind:'definition',label:'III'},
 {text:'partir',kind:'definition',label:'IV'}
]});
test('source identity and sense boundaries; examples excluded by default',()=>{
 assert.deepEqual(records.map(x=>x.index),[0,2,3,4]);assert(records.every(x=>x.ordinal===7));
 const gr=entryGlosses({language:'grc',authority:'Bailly 2020 4.8',ordinal:8,meanings:[{id:'8:42',text:'délier',path:['A','I'],span:[42,50],qualifier:'fig.'}]});
 assert.deepEqual(gr[0].path,['A','I']);assert.equal(gr[0].senseId,'8:42');assert.equal(gr[0].qualifier,'fig.');
});
test('local translation retains partial, unchanged and unavailable results; never sends text online',async()=>{
 const api={async create({targetLanguage}){assert.equal(targetLanguage,'es');return {async translate(value){
  if(value==='prendre quelque chose')return 'tomar algo';
  if(value==='animal')return 'animal';
  if(value.startsWith('inconnu'))return '*inconnu palabra';
  return '';
 },destroy(){}}}};
 const result=await translateGlosses(records,{localApi:api,fetcher(){throw Error('Unexpected online call')}});
 assert.deepEqual(result.items.map(x=>x.status),['candidate','unchanged','partial','unavailable']);
 assert.equal(result.items[0].provider,'bergamot');assert.equal(result.items[3].translated,null);
 assert(result.items.every(x=>!x.verified));
});
test('online access is explicit and Valencian locale cannot be claimed from generic Catalan',async()=>{
 let calls=0;
 const fetcher=async(url,{body})=>{calls++;assert.equal(body.get('langpair'),'fra|cat');assert.equal(body.get('q'),'prendre quelque chose');
 return new Response(JSON.stringify({responseStatus:200,responseData:{translatedText:'prendre alguna cosa'}}));};
 await assert.rejects(translateGlosses(records.slice(0,1),{targetLanguage:'ca-ES-valencia',mode:'online',fetcher}),/consent/);
 assert.equal(calls,0);
 const result=await translateGlosses(records.slice(0,1),{targetLanguage:'ca-ES-valencia',mode:'online',onlineConsent:true,fetcher});
 assert.equal(calls,1);assert.equal(result.providerTarget,'ca');assert.equal(result.localeReviewRequired,true);
 assert.equal(result.items[0].status,'candidate');assert.equal(result.items[0].provider,'apertium');
});
test('no local provider is not a French translation; cancellation propagates',async()=>{
 const r=await translateGlosses(records);assert(r.items.every(x=>x.status==='unavailable'&&x.translated===null));
 assert(r.errors.length);
 const ac=new AbortController();ac.abort();
 await assert.rejects(translateGlosses(records,{signal:ac.signal}),{name:'AbortError'});
});
test('tolerant batch preserves valid neighbors and strict options',async()=>{
 const input=['amem','!','amem','λόγος','tulerunt'];
 const core={async analyzeMany(words,options){assert.deepEqual(words,['amem','amem','tulerunt']);assert.equal(options.language,'la');return words.map(input=>({input,status:'ok'}));}};
 const result=await analyzeWords(core,input);
 assert.deepEqual(result.map(x=>x.input),input);
 assert.deepEqual(result.map(x=>x.status),['ok','invalid-input','ok','invalid-input','ok']);
 await assert.rejects(analyzeWords(core,['amo'],{language:'bad'}),/language/);
});
function mockFactory(handler){
 return url=>{
  const handlers=new Map();
  return {addEventListener(key,fn){handlers.set(key,fn)},terminate(){},postMessage({id,method,args}){
   queueMicrotask(()=>{try{handlers.get('message')({data:{id,result:handler(url.pathname.split('/').at(-1),method,args)}})}
   catch(error){handlers.get('message')({data:{id,error:error.message}})}});
  }};
 };
}
test('dictionary read failure cannot suppress morphological analysis',async()=>{
 const lexicon=createLexiconClassicum({workerFactory:mockFactory((file,method,args)=>{
  if(file==='dictionary-worker.mjs'&&method==='status')return {installed:true};
  if(file==='dictionary-worker.mjs'&&method==='search')throw Error('Corrupt dictionary index');
  if(file==='latin-paradigms-worker.js'&&method==='analyze')return [{lemma:'amo',sourceId:3,morphos:['1ª singular presente de subjuntivo activo']}];
  throw Error('Unexpected '+file+' '+method);
 })});
 try{
  const result=await lexicon.search('amem');
  assert.match(result.dictionary.error,/Corrupt/);assert.equal(result.dictionary.available,false);
  assert.equal(result.analysis.candidates[0].lemma,'amo');assert.equal(result.analysis.status,'ok');
  await assert.rejects(lexicon.search(''),/Invalid/);
 }finally{lexicon.close();}
});

test('root webapp precaches every new imported portable module',async()=>{
 const shell=await readFile(new URL('../sw.js',import.meta.url),'utf8');
 for(const name of ['portable-analysis.mjs','portable-glosses.mjs','online-translation.mjs'])assert(shell.includes("'./"+name+"'"),name);
});

test('lexical fallback compares only non-candidate results and preserves attempts',async()=>{
 const localCalls=[],nativeCalls=[];
 const api=(calls,outputs)=>({async create(){return {async translate(text){calls.push(text);return outputs[text]??null;},destroy(){}}}});
 const r=await translateGlosses(records,{localApi:api(localCalls,{'prendre quelque chose':'tomar algo','animal':'animal','inconnu':'*inconnu palabra','partir':'partir'}),nativeApi:api(nativeCalls,{'animal':'animal','inconnu':'desconocido','partir':'partir'})});
 assert(!nativeCalls.includes('prendre quelque chose'));assert.equal(r.items[0].translated,'tomar algo');
 assert.equal(r.items[1].status,'unchanged');assert.equal(r.items[2].translated,'desconocido');
 assert.equal(r.items[2].provider,'native');assert.deepEqual(r.items[2].attempts.map(x=>x.status),['partial','candidate']);
 assert.equal(r.items[3].status,'unchanged');assert(r.items.every(x=>x.verified===false));
});
