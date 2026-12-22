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
