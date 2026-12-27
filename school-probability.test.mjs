import test from 'node:test';
import assert from 'node:assert/strict';
import {contextRules as rules} from './school-engine.mjs';
function sample(prep,word,lemma,morphos){
 const text=prep+' '+word;
 return {text,tokens:[{s:0,e:prep.length,w:prep,sent:0},{s:prep.length+1,e:text.length,w:word,sent:0,cands:[{lemma,morphos,lid:7}]}]};
}
test('la propuesta de caso conserva la selección, las notas y el original',()=>{
 const {tokens,text}=sample('sine','cura','cura',['nominativo singular','ablativo singular']);
 const before=structuredClone(tokens);
 const [hit]=rules.probabilisticReadings(tokens,text);
 assert.equal(hit.morpho,'ablativo singular');
 assert.equal(hit.certified,false);
 assert.ok(hit.evidence.case.probability>=.94);
 assert.deepEqual(tokens,before);
 for(const patch of [{manual:true},{teacherEdited:true},{lexLocked:true},{locked:true},{atlManualReading:true},{sel:{lid:7,morpho:'nominativo singular'}},{note:'lectura'}]){
  assert.deepEqual(rules.probabilisticReadings([tokens[0],{...tokens[1],...patch}],text),[]);
 }
 assert.deepEqual(rules.probabilisticReadings(tokens,'sine,cura'),[]);
 assert.deepEqual(rules.probabilisticReadings(tokens,text,[{start:5}]),[]);
});
test('el caso griego no inventa género ni número y no cruza frases',()=>{
 const {tokens,text}=sample('πρό','τῶν','ὁ',['genitivo plural femenino','genitivo plural masculino','acusativo singular']);
 const [hit]=rules.probabilisticReadings(tokens,text);
 assert.equal(hit.evidence.case.label,'Gen');
 assert.equal(hit.morpho,'');
 tokens[1].sent=1;
 assert.deepEqual(rules.probabilisticReadings(tokens,text),[]);
});
test('el lema debe constar entre los candidatos y tener identidad única',()=>{
 const {tokens,text}=sample('ad','eum','eo',['acusativo singular']);
 const other={lemma:'is',lid:8,morphos:['acusativo singular']};
 tokens[1].cands.push(other);
 assert.equal(rules.probabilisticReadings(tokens,text)[0].lemma,'is');
 tokens[1].cands.push({...other,lid:9});
 assert.deepEqual(rules.probabilisticReadings(tokens,text),[]);
});

test('una decisión guardada prevalece sobre la propuesta de lema',()=>{
 const {tokens,text}=sample('ad','eum','eo',['acusativo singular']);
 tokens[1].cands.push({lemma:'is',lid:8,morphos:['acusativo singular']});
 tokens[1].sel={lid:7,morpho:''};
 assert.deepEqual(rules.probabilisticReadings(tokens,text),[]);
 delete tokens[1].sel;
 tokens[1].cands[1].teacherEdited=true;
 assert.deepEqual(rules.probabilisticReadings(tokens,text),[]);
});

test('un artículo puede preceder a otro grupo y se respeta la acentuación de τις',()=>{
 const nested=sample('τοῖς','τῆς','ὁ',['genitivo singular femenino','dativo plural masculino']);
 assert.deepEqual(rules.probabilisticReadings(nested.tokens,nested.text),[]);
 const accent=sample('δέ','τις','τις',['nominativo singular']);
 accent.tokens[1].cands.push({lemma:'τίς',lid:8,morphos:['nominativo singular']});
 assert.deepEqual(rules.probabilisticReadings(accent.tokens,accent.text),[]);
});
test('régimen con grafías de imprenta y genitivos griegos',()=>{
 for(const [prep,w,l,cas] of [
  ['præter','omnia','omnis','acusativo'],['ſine','cura','cura','ablativo'],
  ...['μέχρι','ἄχρι','ἐνώπιον','ἐϰ','εἰϲ'].map(p=>[p,p==='εἰϲ'?'τά':'τῆς','ὁ',p==='εἰϲ'?'acusativo':'genitivo'])
 ]){
  const {tokens,text}=sample(prep,w,l,[cas+' singular','dativo plural']);
  const [hit]=rules.probabilisticReadings(tokens,text,[]);
  assert.equal(hit?.morpho,cas+' singular',prep);
  assert.equal(hit.evidence.previous,prep);
  assert.equal(text.slice(hit.start,hit.end),w);
  assert.equal(hit.certified,false);
  tokens[1].locked=true;
  assert.deepEqual(rules.probabilisticReadings(tokens,text,[]),[]);
 }
});
test('secundum necesita una lectura preposicional inequívoca',()=>{
 const {tokens,text}=sample('secundum','animal','animal',['nominativo singular','acusativo singular']);
 const run=()=>rules.probabilisticReadings(tokens,text,[]);
 assert.deepEqual(run(),[]);
 tokens[0].cands=[{lid:1,pos:'r',lemma:'secundum'},{lid:2,pos:'a',lemma:'secundus'}];
 assert.deepEqual(run(),[]);
 tokens[0].sel={lid:2};
 assert.deepEqual(run(),[]);
 tokens[0].sel={lid:1};
 assert.equal(run()[0]?.morpho,'acusativo singular');
});
test('el régimen solo separa lemas nominales con un candidato compatible',()=>{
 for(const [prep,w,l,alt] of [['ad','mare','mare','mas'],['εἰς','πόλεμον','πόλεμος','πολεμέω']]){
  const {tokens,text}=sample(prep,w,l,['nominativo singular','acusativo singular']);
  const other={lemma:alt,lid:8,morphos:['dativo singular']};
  tokens[1].cands.unshift(other);
  const run=()=>rules.probabilisticReadings(tokens,text,[]);
  const [hit]=run();
  assert.equal(hit?.lid,7);
  assert.equal(hit.evidence.lemma,null);
  assert.equal(hit.evidence.case.label,'Acc');
  for(const readings of [[],['acusativo singular'],['verbo'],['dativo singular','infinitivo']]){
   other.morphos=readings;
   assert.deepEqual(run(),[]);
  }
 }
});
