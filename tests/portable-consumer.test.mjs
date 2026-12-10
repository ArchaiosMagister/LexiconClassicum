import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createLexiconClassicum} from '../lexicon-classicum.mjs';
import {entryGlosses,translateGlosses,verbGlossCarrier,verbGlossSegments,extractVerbGloss} from '../portable-glosses.mjs';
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

const pairInventory=()=>new Response(JSON.stringify({responseStatus:200,responseData:[{sourceLanguage:'fra',targetLanguage:'spa'},{sourceLanguage:'spa',targetLanguage:'cat_valencia'}]}));
const apyText=text=>new Response(JSON.stringify({responseStatus:200,responseData:{translatedText:text}}));
test('Valencian pivot is explicit, checks exact pairs, preserves intermediate and never silently falls back',async()=>{
 const calls=[];
 const fetcher=async(url,options)=>{
   if(url.endsWith('/listPairs')){calls.push('list');return pairInventory();}
   const pair=options.body.get('langpair'),q=options.body.get('q');calls.push([pair,q]);
   if(pair==='fra|spa')return apyText('salir');
   if(pair==='spa|cat_valencia')return apyText('eixir');
   throw Error('Wrong pair');
 };
 const source=[{language:'la',authority:'Gaffiot 2016',ordinal:2,index:0,source:'sortir'}];
 const opts={targetLanguage:'ca-ES-valencia',mode:'online',valencianPivot:true,fetcher};
 await assert.rejects(translateGlosses(source,opts),/consent/);assert.deepEqual(calls,[]);
 const result=await translateGlosses(source,{...opts,onlineConsent:true});
 assert.deepEqual(calls,['list',['fra|spa','sortir'],['spa|cat_valencia','salir']]);
 assert.equal(result.providerTarget,'cat_valencia');assert.equal(result.localeReviewRequired,true);
 assert.equal(result.items[0].translated,'eixir');assert.equal(result.items[0].verified,false);
 assert.equal(result.items[0].provider,'apertium-valencian-pivot');
 assert.deepEqual(result.items[0].pivot,{pairs:['fra|spa','spa|cat_valencia'],intermediateSpanish:'salir',status:'candidate',endpoint:'https://www.apertium.org/apy/translate',attemptedEndpoints:['https://www.apertium.org/apy/translate']});
});
test('Valencian pivot refuses generic-only inventory and does not send source text',async()=>{
 let posts=0;
 const fetcher=async(url,opts)=>{
  if(opts.method==='POST')posts++;
  return new Response(JSON.stringify({responseStatus:200,responseData:[{sourceLanguage:'fra',targetLanguage:'spa'},{sourceLanguage:'spa',targetLanguage:'cat'}]}));
 };
 const r=await translateGlosses(records.slice(0,1),{targetLanguage:'ca-ES-valencia',mode:'online',onlineConsent:true,valencianPivot:true,fetcher});
 assert.equal(posts,0);assert.equal(r.items[0].translated,null);assert.equal(r.items[0].status,'unavailable');assert(r.errors.length);
});
test('unknown Spanish pivot is not sent onward; failed second leg is not a Valencian translation',async()=>{
 let stage=0;
 const fetcher=async(url,opts)=>{
  if(url.endsWith('/listPairs'))return pairInventory();
  const pair=opts.body.get('langpair');
  if(pair==='fra|spa')return apyText('salir\n\n*inconnu palabra');
  if(pair==='spa|cat_valencia'){stage++;assert.equal(opts.body.get('q'),'salir');return new Response('',{status:503});}
  throw Error('Wrong pair');
 };
 const r=await translateGlosses(records.slice(0,2),{targetLanguage:'ca-ES-valencia',mode:'online',onlineConsent:true,valencianPivot:true,fetcher});
 assert.equal(stage,2);assert(r.items.every(x=>x.translated===null&&x.status==='unavailable'));
 assert.equal(r.items[0].pivot.intermediateSpanish,'salir');assert.equal(r.items[0].pivot.status,'valencian-unavailable');
 assert.equal(r.items[1].pivot.status,'spanish-partial');assert(r.errors.length);
});

test('optional verb carrier does not overwrite the direct proposal or change source identity',async()=>{
 const source=[{...records[0],lexicalClass:'verb'},records[1],{...records[2],lexicalClass:'verb'}];
 const seen=[];
 const api={async create(){return {async translate(text){seen.push(text);
  if(text==='Il faut prendre quelque chose.')return 'Hay que tomar algo.';
  if(text==='Il faut inconnu.')return 'Texto sin construcción reconocible.';
  if(text==='prendre quelque chose')return 'Toma algo';
  return 'animal';
 },destroy(){}}}};
 const r=await translateGlosses(source,{verbContext:true,localApi:api});
 assert.equal(r.items[0].source,records[0].source);assert.equal(r.items[0].translated,'Toma algo');
 assert.equal(r.items[0].contextual.proposal,'tomar algo');assert.equal(r.items[0].contextual.verified,false);
 assert.equal(r.items[1].contextual,null);assert(!seen.includes('Il faut animal.'));
 assert.equal(r.items[2].contextual.status,'unresolved');assert.equal(r.items[2].contextual.proposal,null);
 await assert.rejects(translateGlosses(source,{verbContext:true,mode:'online',onlineConsent:true}),/local Spanish/);
});
test('carrier extraction is conservative and never selects a sentence without a recognized prefix',()=>{
 assert.equal(verbGlossCarrier('prendre qqch.'),'Il faut prendre quelque chose.');
 assert.equal(verbGlossCarrier('aller; venir'),null);
 assert.equal(extractVerbGloss('Es necesario arrepentirse.').value,'arrepentirse');
 assert.equal(extractVerbGloss('Tenemos que ir.' ).value,'ir');
 assert.equal(extractVerbGloss('Hay que salida, deje un lugar.'),null);
 assert.equal(extractVerbGloss('Toma algo'),null);
 assert.equal(extractVerbGloss('Hay que *mener.'),null);
 assert.equal(extractVerbGloss('Hay que enviar. Otra frase.'),null);
});

test('verb context keeps simple alternatives separate, rejects repeated obligation and personal clitics',async()=>{
 assert.deepEqual(verbGlossSegments('conduire, mener').map(s=>s.carrier),['Il faut conduire.','Il faut mener.']);
 assert.deepEqual(verbGlossSegments('aimer (qqn, qqch.)'),[]);
 assert.deepEqual(verbGlossSegments('aller; venir'),[]);
 assert.equal(extractVerbGloss('Tienes que obedecer a alguien.').value,'obedecer a alguien');
 assert.equal(extractVerbGloss('Debemos arrepentirnos.'),null);
 assert.equal(extractVerbGloss('Hay que recibir, debemos recibir.'),null);
 const api={async create(){return {async translate(text){
   if(text==='Il faut conduire.')return 'Hay que conducir.';
   if(text==='Il faut mener.')return 'Tienes que guiar.';
   if(text==='Il faut envoyer.')return 'Hay que enviar.';
   if(text==='Il faut expédier.')return 'Debes enviar.';
   if(text==='Il faut sortir.')return 'Hay que salir.';
   if(text==='Il faut quitter un lieu.')return 'Texto sin construcción.';
   return 'propuesta directa';
 },destroy(){}}}};
 const input=['conduire, mener','envoyer, expédier','sortir, quitter un lieu'].map((source,index)=>({...records[0],source,index,lexicalClass:'verb'}));
 const result=await translateGlosses(input,{verbContext:true,localApi:api});
 assert.equal(result.items[0].contextual.proposal,'conducir, guiar');
 assert.equal(result.items[1].contextual.status,'ambiguous');
 assert.equal(result.items[1].contextual.proposal,null);
 assert.equal(result.items[2].contextual.status,'partial');
 assert.equal(result.items[2].contextual.proposal,null);
 assert.equal(result.items[2].contextual.segments[0].proposal,'salir');
 assert(result.items.every(x=>x.translated==='propuesta directa'&&!x.verified));
});

test('portable online gloses retain partial provider errors and successful neighbors',async()=>{
 const input=Array.from({length:13},(_,i)=>({...records[0],index:i,source:'gloss '+i}));
 const r=await translateGlosses(input,{mode:'online',onlineConsent:true,fetcher:async(url,{body})=>{
   const q=body.get('q');return q==='gloss 12'?new Response('',{status:503}):apyText(q.split('\n\n').map((_,i)=>'glosa '+i).join('\n\n'));
 }});
 assert.equal(r.items[11].translated,'glosa 11');assert.equal(r.items[12].status,'unavailable');
 assert.match(r.errors.join(' '),/HTTP 503/);
});

test('Valencian route retries a full failed batch only at a server advertising both pairs',async()=>{
 const calls=[];
 const fetcher=async(url,opts)=>{
   const host=new URL(url).host;
   if(url.endsWith('/listPairs')){calls.push([host,'list']);return pairInventory();}
   const pair=opts.body.get('langpair');calls.push([host,pair]);
   if(host==='www.apertium.org')return new Response('',{status:500});
   return apyText(pair==='fra|spa'?'salir':'eixir');
 };
 const source=[{...records[0],source:'sortir'}];
 const r=await translateGlosses(source,{targetLanguage:'ca-ES-valencia',mode:'online',onlineConsent:true,valencianPivot:true,fetcher});
 assert.deepEqual(calls,[['www.apertium.org','list'],['www.apertium.org','fra|spa'],['beta.apertium.org','list'],['beta.apertium.org','fra|spa'],['beta.apertium.org','spa|cat_valencia']]);
 assert.equal(r.items[0].translated,'eixir');
 assert.equal(r.items[0].pivot.endpoint,'https://beta.apertium.org/apy/translate');
 assert.equal(r.items[0].pivot.attemptedEndpoints.length,2);
 assert.match(r.errors.join(' '),/HTTP 500/);
});
test('Valencian second-leg outage retries both legs, without reusing Spanish from another server',async()=>{
 const calls=[];
 const fetcher=async(url,opts)=>{
   const host=new URL(url).host;
   if(url.endsWith('/listPairs')){calls.push([host,'list']);return pairInventory();}
   const pair=opts.body.get('langpair'),q=opts.body.get('q');calls.push([host,pair,q]);
   if(pair==='fra|spa')return apyText(host==='www.apertium.org'?'salir':'partir');
   if(host==='www.apertium.org')return new Response('',{status:503});
   assert.equal(q,'partir');return apyText('partir');
 };
 const r=await translateGlosses([{...records[0],source:'sortir'}],{targetLanguage:'ca-ES-valencia',mode:'online',onlineConsent:true,valencianPivot:true,fetcher});
 assert.equal(r.items[0].translated,'partir');assert.equal(r.items[0].pivot.intermediateSpanish,'partir');
 assert.deepEqual(calls.map(x=>x.slice(0,2)),[['www.apertium.org','list'],['www.apertium.org','fra|spa'],['www.apertium.org','spa|cat_valencia'],['beta.apertium.org','list'],['beta.apertium.org','fra|spa'],['beta.apertium.org','spa|cat_valencia']]);
});
test('Valencian partial success is preserved without resending the whole batch',async()=>{
 const calls=[];
 const fetcher=async(url,opts)=>{
   calls.push(url);
   if(url.endsWith('/listPairs'))return pairInventory();
   const pair=opts.body.get('langpair');
   return apyText(pair==='fra|spa'?'salir\n\n*inconnu palabra':'eixir');
 };
 const r=await translateGlosses(records.slice(0,2),{targetLanguage:'ca-ES-valencia',mode:'online',onlineConsent:true,valencianPivot:true,fetcher});
 assert.equal(r.items[0].translated,'eixir');assert.equal(r.items[1].translated,null);
 assert(calls.every(url=>url.includes('www.apertium.org')));
});
