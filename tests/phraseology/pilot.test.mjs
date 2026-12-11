import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createLatinPhraseology} from '../../experimental/phraseology/lexicon-phraseology.mjs';
const json=name=>JSON.parse(readFileSync(new URL('../../experimental/phraseology/'+name,import.meta.url),'utf8'));
const phrases=json('phrases.json'),names=json('names.json');
const pilot=createLatinPhraseology({phraseData:phrases,nameData:names});
const hit=(result,id)=>result.suggestions.find(h=>h.id===id);
const open=(text,opts={})=>pilot.openDocument({documentId:'fixture',revision:'r1',text,...opts});
const candidate=(lemma,sourceId='1')=>({source:'Collatinus',sourceId,lemmaStatus:'engine-attested',lemma,readings:[{raw:'test'}]});
const response=(word,candidates)=>({input:word,language:'la',status:candidates.length?'ok':'not-found',candidates,selected:null});
const engine=(fn)=>({async analyzeMany(words,opts){assert.equal(opts.language,'la');assert.equal(opts.resolveDictionary,false);return words.map(w=>response(w,fn(w)));}});

test('all 356 entries retain identifiers and provenance; missing attestation is explicit',()=>{
  assert.equal(pilot.stats.phrases,214);assert.equal(pilot.stats.names,142);
  const records=[...phrases.entries,...names.entries].map(e=>pilot.entry(e.id));
  assert.equal(new Set(records.map(e=>e.identity)).size,356);
  assert.equal(records.filter(e=>e.provenance.sourceAttestationMissing).length,127);
  assert.ok(records.every(e=>e.requiresConfirmation&&e.language==='la'));
  const e=pilot.entry('phrase:prima-luce');e.meaning='changed';assert.notEqual(pilot.entry(e.id).meaning,'changed');
});
test('direct lemma and full inflected form lookup without network, no substring false positive',()=>{
  const r=pilot.lookup('prima luce');assert.deepEqual(r.matches.map(x=>x.entry.id),['phrase:prima-luce']);
  assert.ok(r.matches[0].via.includes('lemma'));
  assert.ok(pilot.lookup('Lucio Cæsari').matches.some(x=>x.entry.id==='name:lucius-caesar'));
  assert.equal(pilot.lookup('prima luce venit').matches.length,0);
  assert.equal(pilot.lookup('prima luceque').matches.length,0);
});
test('known normalized alias collision remains ambiguous',()=>{
  const r=pilot.lookup('non modo');
  assert.equal(r.ambiguous,true);
  assert.deepEqual(r.matches.map(x=>x.entry.id).sort(),['phrase:non-modo','phrase:non-solum']);
});
test('no automatic grouping even if caller requests experimental mode',()=>{
  const r=pilot.detect('Prima luce L. Caesar venit',{automaticPolicy:'experimental'});
  assert.equal(r.automatic.length,0);
  assert.ok(hit(r,'phrase:prima-luce'));assert.ok(hit(r,'name:lucius-caesar'));
});
test('the common morphology API connects to the inherited inflected verbal rules',async()=>{
  const d=await open('bellum geremus',{core:engine(w=>w==='geremus'?[candidate('gero')]:[])});
  assert.equal(d.detect().automatic.length,0);
  assert.ok(hit(d.detect(),'phrase:bellum-gerere'));
  assert.equal(d.evidence()[1].analysis.candidates[0].sourceId,'1');
  d.evidence()[1].analysis.candidates[0].lemma='fake';
  assert.equal(d.evidence()[1].analysis.candidates[0].lemma,'gero');
});
test('homographs with identical lemma spelling do not become an unambiguous reading',async()=>{
  const d=await open('bellum geremus',{core:engine(w=>w==='geremus'?[candidate('gero','1'),candidate('gero','2')]:[])});
  assert.equal(hit(d.detect(),'phrase:bellum-gerere'),undefined);
  assert.equal(d.evidence()[1].analysis.candidates.length,2);
});
test('decomposed or unidentified candidate cannot create a verbal suggestion',async()=>{
  for(const c of [{...candidate('gero'),lemmaStatus:'decomposed'},{...candidate('gero'),sourceId:null}]){
    const d=await open('bellum geremus',{core:engine(w=>w==='geremus'?[c]:[])});
    assert.equal(hit(d.detect(),'phrase:bellum-gerere'),undefined);
  }
});
test('misaligned result and unavailable worker never synthesize morphology',async()=>{
  const d=await open('bellum geremus',{core:{async analyzeMany(ws){return ws.map(()=>response('different',[candidate('gero')]));}}});
  assert.equal(d.evidence()[1].status,'invalid-response');assert.equal(hit(d.detect(),'phrase:bellum-gerere'),undefined);
  const e=await open('prima luce bellum geremus',{core:{async analyzeMany(){throw Error('offline');}}});
  assert.ok(hit(e.detect(),'phrase:prima-luce'));assert.equal(hit(e.detect(),'phrase:bellum-gerere'),undefined);
  assert.ok(e.evidence().every(x=>x.status==='unavailable'));
});
test('abbreviations and protected tokens are not sent to morphology',async()=>{
  let sent=[];
  const d=await open('L. Caesar prima luce',{protectedRanges:[{start:3,end:9}],core:{async analyzeMany(ws){sent.push(...ws);return ws.map(w=>response(w,[]));}}});
  assert.deepEqual(sent,['prima','luce']);
  assert.deepEqual(d.evidence().map(x=>x.status),['unsupported','protected','not-found','not-found']);
  assert.equal(hit(d.detect(),'name:lucius-caesar'),undefined);
});
test('batch limit, deduplication and exact offsets',async()=>{
  const words=Array.from({length:501},(_,i)=>'forma'+String.fromCharCode(97+Math.floor(i/26))+String.fromCharCode(97+i%26));
  const text='🙂 '+words.join(' ')+' '+words[0],sizes=[];
  const d=await open(text,{core:{async analyzeMany(ws){sizes.push(ws.length);return ws.map(w=>response(w,[]));}}});
  assert.deepEqual(sizes,[500,1]);assert.equal(d.evidence().length,502);
  assert.ok(d.evidence().every(e=>text.slice(e.start,e.end)===e.exact));
  assert.equal(d.evidence()[0].start,3);
});
test('accept, edit, separate and restore only the intended occurrence',async()=>{
  const text='prima luce venit; prima luce discessit';
  const d=await open(text),[a,b]=d.detect().suggestions.filter(h=>h.id==='phrase:prima-luce');
  assert.equal(d.plan({mode:'all'}).groups.length,0);
  d.accept(a.occurrenceId);d.edit(a.occurrenceId,{meaning:'al alba'});d.accept(b.occurrenceId);
  assert.equal(d.vocabularyPlan({mode:'all'}).groups.length,2);
  assert.equal(pilot.entry(a.id).meaning,'al amanecer');
  const saved=d.snapshot();
  const next=await open(text);next.restore(saved);
  next.separate(a.occurrenceId);
  assert.deepEqual(next.plan({mode:'all'}).groups.map(h=>h.occurrenceId),[b.occurrenceId]);
  const wrong=await open(text,{revision:'r2'});
  assert.throws(()=>wrong.restore(saved));assert.equal(wrong.plan({mode:'all'}).groups.length,0);
  d.close();assert.throws(()=>d.detect());
});
test('discontinuous members keep intervening word; enclitic remains independent',async()=>{
  const d=await open('Consilium statim cepit; prima luceque venit');
  const a=hit(d.detect(),'phrase:consilium-capere'),b=hit(d.detect(),'phrase:prima-luce');
  assert.ok(a&&b);d.accept(a.occurrenceId);d.accept(b.occurrenceId);
  const plan=d.plan({mode:'all'});assert.ok(plan.individuals.some(t=>t.word==='statim'));
  assert.ok(plan.enclitics.some(t=>t.lemma==='-que'));
});
