import test from 'node:test';
import assert from 'node:assert/strict';
import {parseMorphology,normalizeWord,normalizeEngineCandidates,makeAnalysis} from '../lexicon-contract.mjs';
import {compoundProposals} from '../lexicon-compounds.mjs';
import {storageName} from '../lexicon-storage.mjs';
import {createLexiconCore} from '../lexicon-core.mjs';
test('typed morphology retains all readings, excludes overlapping labels, keeps raw',()=>{
 const raw='3ª pers. plural pluscuamperfecto de indicativo medio-pasivo';
 const p=parseMorphology(raw,'jónico, poético');
 assert.deepEqual(p.tenses,['pluperfect']);assert.deepEqual(p.voices,['medio-passive']);assert.deepEqual(p.persons,[3]);
 assert.deepEqual(p.numbers,['plural']);assert.deepEqual(p.moods,['indicative']);assert.equal(p.raw,raw);
 assert.deepEqual(parseMorphology('futuro perfecto de indicativo activo').tenses,['future-perfect']);
 assert.deepEqual(parseMorphology('nominativo o acusativo neutro plural').grammaticalCases,['nominative','accusative']);
 assert.deepEqual(parseMorphology('participio de aoristo pasivo: genitivo masculino singular').moods,['participle']);
});
test('input rejects other languages, prose and implicit transliteration',()=>{
 assert.equal(normalizeWord('  λόγος ','grc'),'λόγος');
 assert.equal(normalizeWord('fu/sis','grc','beta-code'),'fu/sis');
 assert.throws(()=>normalizeWord('λόγος','la'));assert.throws(()=>normalizeWord('phusis','grc'));
 assert.throws(()=>normalizeWord('amo te','la'));assert.throws(()=>normalizeWord('amo','lat'));
});
test('source IDs, homographs and distinct readings survive with no automatic selection',()=>{
 const c=normalizeEngineCandidates('grc',[{lemma:'ἐπιβάλλω',base:'ἐπιβάλλω',sourceId:'39285',homograph:'2',prefixes:[],readings:[{forme:'ἐπέβαλον',morpho:'aoristo de indicativo activo, 1ª pers. singular',exact:true},{forme:'ἐπέβαλον',morpho:'aoristo de indicativo activo, 3ª pers. plural',exact:true}]}]);
 assert.equal(c[0].sourceId,'39285');assert.equal(c[0].homograph,'2');assert.equal(c[0].readings.length,2);
 const r=makeAnalysis({language:'grc',word:'ἐπέβαλον',candidates:c});
 assert.equal(r.ambiguous,true);assert.equal(r.selected,null);assert.equal(r.readingCount,2);
 const l=normalizeEngineCandidates('la',[{lemma:'sum#1',sourceId:'42',morphos:['3ª plural presente de indicativo activo']}]);
 assert.equal(l[0].homograph,'1');assert.equal(l[0].lemma,'sum');assert.equal(l[0].rawLemma,'sum#1');
});
test('compound proposals never become a chosen lemma; unknown preverbs rejected',()=>{
 assert.ok(compoundProposals('βάλλω',['σύν']).includes('συμβάλλω'));
 assert.ok(compoundProposals('ἔρχομαι',['ἐκ']).includes('ἐξέρχομαι'));
 assert.ok(compoundProposals('λαμβάνω',['ἀπό']).includes('ἀπολαμβάνω'));
 assert.ok(compoundProposals('ἵστημι',['κατά']).includes('καθίστημι'));
 assert.deepEqual(compoundProposals('λύω',['ξξ']),[]);
 const c=normalizeEngineCandidates('grc',[{lemma:'ἐπί + βάλλω',base:'βάλλω',prefixes:['ἐπί'],readings:[]}])[0];
 assert.equal(c.lemma,null);assert.equal(c.lemmaStatus,'decomposed');
});
test('same-origin copies get independent storage names',()=>{
 assert.equal(storageName('db','https://example.test/MagisterGaffiot/bailly-worker.mjs'),'db');
 assert.notEqual(storageName('db','https://example.test/Gen/lexicon-core/bailly-worker.mjs'),storageName('db','https://example.test/Scrinium/lexicon-core/bailly-worker.mjs'));
});
function mockFactory(handler,created){
 return (url)=>{
  const listeners=new Map(),file=url.pathname.split('/').at(-1);created.push(file);
  return {addEventListener(k,f){listeners.set(k,f);},terminate(){},postMessage({id,method,args}){
    queueMicrotask(()=>{try{listeners.get('message')({data:{id,result:handler(file,method,args)}});}catch(e){listeners.get('message')({data:{id,error:e.message}});}});
  }};
 };
}
test('core is lazy, does not require either dictionary, batches and preserves order',async()=>{
 const created=[],seen=[];
 const engine=q=>q==='???'?[]:[{lemma:'amo',sourceId:3,morphos:['1ª singular presente de indicativo activo']}];
 const core=createLexiconCore({workerFactory:mockFactory((file,method,args)=>{
  seen.push([file,method,args]);
  if(method==='analyze')return engine(args.query);
  if(method==='analyzeMany')return args.queries.map(q=>({result:engine(q)}));
  if(method==='status')return {installed:false};
  throw Error('Unexpected');
 },created)});
 assert.deepEqual(created,[]);
 const r=await core.analyze('amo');assert.equal(r.candidates[0].lemma,'amo');assert.deepEqual(created,['morph-worker.js']);
 const batch=await core.analyzeMany(['amem','amo','amem']);assert.deepEqual(batch.map(r=>r.input),['amem','amo','amem']);
 assert.deepEqual(seen.find(x=>x[1]==='analyzeMany')[2].queries,['amem','amo']);
 const e=await core.analyze('amo',{resolveDictionary:true});assert.equal(e.candidates[0].dictionaryStatus,'not-installed');
 assert.deepEqual(created,['morph-worker.js','dictionary-worker.mjs']);
 core.close();await assert.rejects(core.analyze('amo'),/closed/);
});
test('compound matches preserve dictionary ordinal and do not claim cross-source homograph identity',async()=>{
 const core=createLexiconCore({workerFactory:mockFactory((file,method,args)=>{
  if(method==='analyze')return [{lemma:'σύν + βάλλω',base:'βάλλω',prefixes:['σύν'],sourceId:'4',readings:[]}];
  if(method==='status')return {installed:true};
  if(method==='searchMany')return args.queries.map(query=>({hits:query==='συμβάλλω'?[{ordinal:4,head:'συμϐάλλω',kind:'typographic'},{ordinal:5,head:'συμϐάλλω ²',kind:'typographic'}]:[] }));
 },[])});
 const r=await core.analyze('συνέβαλον',{language:'grc',resolveDictionary:true});
 const c=r.candidates[0];assert.equal(c.lemma,null);assert.equal(c.dictionaryStatus,'compound-candidates');assert.deepEqual(c.dictionaryMatches.map(x=>x.ordinal),[4,5]);assert.equal(r.selected,null);core.close();
});
test('engine failure differs from no analysis',async()=>{
 const a=createLexiconCore({workerFactory:mockFactory(()=>{throw Error('missing data');},[])});
 assert.equal((await a.analyze('amo')).status,'unavailable');a.close();
 const b=createLexiconCore({workerFactory:mockFactory(()=>[],[])});
 assert.equal((await b.analyze('amo')).status,'not-found');b.close();
});

test('Greek raw tag preserves morphology hidden by translated rendering',()=>{
 const rows=[{lemma:'ἐγώ',base:'ἐγώ',sourceId:'1',readings:[{forme:'ἐμοῦ',morpho:'genitivo singular',dial:'',tagId:4,tag:'masc/fem gen 1st sg'}]}];
 const r=normalizeEngineCandidates('grc',rows)[0].readings[0];
 assert.deepEqual(r.genders,['masculine','feminine']);assert.deepEqual(r.persons,[1]);assert.deepEqual(r.grammaticalCases,['genitive']);
 assert.equal(r.sourceTagId,4);assert.equal(r.sourceTag,rows[0].readings[0].tag);
 const raw=normalizeEngineCandidates('grc',[{lemma:'λύω',readings:[{morpho:'futuro perfecto de indicativo activo, singular',tag:'futperf ind act masc voc sg (doric aeolic)',tagId:10}]}])[0].readings[0];
 assert.deepEqual(raw.genders,['masculine']);assert.deepEqual(raw.grammaticalCases,['vocative']);assert.deepEqual(raw.dialects,['doric','aeolic']);
 assert.deepEqual(raw.tenses,['future-perfect']);assert.deepEqual(raw.moods,['indicative']);
 assert.equal(normalizeEngineCandidates('la',[{lemma:'ādfĭcĭo',sourceId:'x',morphos:[]}])[0].lemma,'adficio');
});

test('Latin engine source form, enclitic and numeric morphology ID remain available',()=>{
 const r=normalizeEngineCandidates('la',[{lemma:'ādfĭcĭo',sourceId:'7',readings:[{morpho:'imperfecto de subjuntivo pasivo, 3ª pers. plural',forme:'affĭcerentur',enclitic:'',tag:'imperfect subjunctive passive 3 plural',tagId:276}]}])[0].readings[0];
 assert.equal(r.surface,'affĭcerentur');assert.equal(r.sourceTagId,276);
 assert.equal(r.sourceTag,'imperfect subjunctive passive 3 plural');
 assert.deepEqual(r.tenses,['imperfect']);assert.deepEqual(r.moods,['subjunctive']);assert.deepEqual(r.voices,['passive']);assert.deepEqual(r.persons,[3]);
});

test('core single and batch missing Latin forms query exact native variants and preserve failed queries',async()=>{
 const seen=[],source=(forme,morpho,tag,tagId)=>({lemma:'quidam',sourceId:'18556',pos:'p',readings:[{forme,morpho,tag,tagId,enclitic:''}]});
 const native=q=>q==='quemdam'?[source('quēmdăm','acusativo masculino singular','masculine accusative singular',15)]:q==='quorumdam'?[{...source('quōrūmdăm','genitivo masculino plural','masculine genitive plural',22),readings:[...source('quōrūmdăm','genitivo masculino plural','masculine genitive plural',22).readings,...source('quōrūmdăm','genitivo neutro plural','neuter genitive plural',46).readings]}]:[];
 const core=createLexiconCore({workerFactory:mockFactory((file,method,args)=>{
  seen.push([method,args]);
  if(method==='analyze')return native(args.query);
  if(method==='analyzeMany')return args.queries.map(q=>q==='quarundam'?{error:'source unavailable'}:{result:native(q)});
  throw Error('Unexpected');
 },[])});
 const single=await core.analyze('quendam');assert.equal(single.status,'ok');assert.equal(single.selected,null);assert.equal(single.candidates[0].readings[0].editorialCorrection.id,'LC-LA-0002');assert.equal(single.candidates[0].readings[0].sourceTagId,15);
 const batch=await core.analyzeMany(['quorundam','quorumdam','quarundam','quorundam']);assert.deepEqual(batch.map(a=>a.status),['ok','ok','unavailable','ok']);assert.equal(batch[0].readingCount,2);assert.equal(batch[1].candidates[0].readings[0].editorialCorrection,undefined);
 assert.equal(seen.filter(x=>x[0]==='analyze'&&x[1].query==='quemdam').length,1);assert.equal(seen.filter(x=>x[0]==='analyze'&&x[1].query==='quorumdam').length,0);assert.deepEqual(await core.analyzeRaw('quendam'),[]);
 core.close();
});


test('principal-part supplementation in batch verifies once per identity, preserves raw results and does not erase unrelated readings',async()=>{
 const sourceId='21239',rawLemma='sūbjĭcĭo',sourceKey='subiicio',model='capio',rawGrammar='is, ere, ieci, iectum';
 const native=(surface,sourceTagId,sourceTag,raw)=>({surface,sourceTagId,sourceTag,raw,certified:false});
 const present=native(rawLemma,121,'present indicative active 1st singular','presente de indicativo activo, 1ª pers. singular'),perfect=native('sūbjĭcĭāvī',139,'perfect indicative active 1st singular','perfecto de indicativo activo, 1ª pers. singular'),second=native('sūbjĭcĭāvīstī',140,'perfect indicative active 2nd singular','perfecto de indicativo activo, 2ª pers. singular');
 const original={source:'Collatinus',sourceId,rawLemma,sourceKey,model,rawGrammar,partOfSpeech:'v',selected:null,certified:false,status:'ok',total:3,readings:[present,perfect,second]};
 const candidate=r=>({sourceId,lemma:rawLemma,pos:'v',gloss:{sourceId,head:rawLemma,sourceKey,model},readings:[{forme:r.surface,tagId:r.sourceTagId,tag:r.sourceTag,morpho:r.raw,enclitic:''}]});
 const other={sourceId:'999',lemma:'testo',pos:'v',readings:[{forme:'subjiciavi',tagId:139,tag:perfect.sourceTag,morpho:perfect.raw}]};
 const rows=q=>q==='subjicio'?[candidate(present)]:q==='subjiciavi'?[candidate(perfect),other]:[];
 const seen=[],core=createLexiconCore({latinGeneration:true,workerFactory:mockFactory((file,method,args)=>{
  seen.push([method,args]);
  if(method==='analyze')return rows(args.query);
  if(method==='analyzeMany')return args.queries.map(q=>({result:rows(q)}));
  if(method==='latinParadigm')return original;
  throw Error('Unexpected');
 },[])});
 try{
  const a=await core.analyzeMany(['subjeci','subjecisti','subjectum','subjiciavi','subjeci']);
  assert.deepEqual(a.map(x=>x.status),['ok','ok','ok','ok','ok']);assert.equal(a[0].candidates[0].sourceId,sourceId);assert.equal(a[1].candidates[0].readings[0].surface,'subjecisti');
  assert.equal(a[2].candidates[0].readings[0].sourceTagId,null);assert.equal(a[3].candidates[0].sourceId,'999');assert.equal(a[3].excludedCandidates[0].sourceId,sourceId);
  assert.equal(seen.filter(x=>x[0]==='latinParadigm').length,1);assert.equal(seen.filter(x=>x[0]==='analyze'&&x[1].query==='subjicio').length,1);
  assert.equal((await core.analyzeRaw('subjiciavi')).length,2);
 }finally{core.close();}
});
