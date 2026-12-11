import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeEngineCandidates,makeAnalysis} from '../../lexicon-contract.mjs';
import {reviewGrammaticalContext} from '../../experimental/lexicon/contextual-evidence.mjs';
import {createExperimentalDocumentReview} from '../../experimental/lexicon/document-review.mjs';
// Constructed engine-shaped fixtures. IDs and tags below are not attestations.
const row=(lemma,id,pos,readings)=>({lemma,base:lemma,sourceId:String(id),pos,readings});
const la=(forme,morpho,tagId)=>({forme,morpho,tag:'synthetic latin '+tagId,tagId,enclitic:''});
const gr=(forme,tag,tagId)=>({forme,tag,tagId,morpho:'',exact:true});
function input(language,text,words){
 const evidence=words.map(([word,rows],i)=>{
  const start=i?text.lastIndexOf(word):text.indexOf(word);
  return {start,end:start+word.length,exact:word,status:'ok',
   analysis:makeAnalysis({language,word:word.normalize('NFC'),candidates:normalizeEngineCandidates(language,rows)})};
 });
 return {language,text,evidence,extended:true};
}
const prep=row('in',1,'r',[la('in','invariable',1)]);
const city=row('urbs',2,'n',[la('urbe','ablativo femenino singular',2)]);
const article=row('ὁ',3,'',[gr('τῆς','fem gen sg',3)]);
const polis=row('πόλις',4,'',[gr('πόλεως','fem gen sg',4),gr('πόλεως','masc nom sg',5)]);
const ppp=row('proficiscor',5,'v',[la('profectus','participio de perfecto pasivo: nominativo masculino singular',6)]);
const aux=row('sum',6,'v',[la('est','presente de indicativo activo, 3ª pers. singular',7)]);
const x=(l,t,w)=>input(l,t,w);
test('multiple regimes remain alternatives and old pilot defaults to fixed cases',()=>{
 const i=x('la','in urbe',[['in',[prep]],['urbe',[city]]]);
 assert.equal(reviewGrammaticalContext({...i,extended:false}).hints.length,0);
 const h=reviewGrammaticalContext(i).hints[0];
 assert.equal(h.expectedCase,'ablative');assert.deepEqual(h.allowedCases,['accusative','ablative']);assert.equal(h.selected,null);
});
test('multiple readings yield separate hints rather than a chosen sense',()=>{
 const a=row('castra',8,'n',[la('castra','acusativo neutro plural',8),la('castra','ablativo femenino singular',9)]);
 const i=x('la','in castra',[['in',[prep]],['castra',[a]]]),before=structuredClone(i);
 const h=reviewGrammaticalContext(i).hints;
 assert.deepEqual(h.map(v=>v.expectedCase),['accusative','ablative']);assert.deepEqual(i,before);
});
test('Greek article compatibility retains exact paired source reading references',()=>{
 const i=x('grc','τῆς πόλεως',[['τῆς',[article]],['πόλεως',[polis]]]);
 const h=reviewGrammaticalContext(i).hints[0];
 assert.equal(h.rule,'adjacent-greek-article-agreement');
 assert.deepEqual(h.pairs.map(p=>[p.left.sourceId,p.right.sourceId,p.right.readingIndex]),[['3','4',0]]);
 assert.deepEqual(h.pairs[0].traits,{gender:'feminine',number:'singular',cases:['genitive']});
 assert.equal(h.requiresConfirmation,true);
});
test('Greek breathings, nonarticle homographs and relaxed matches cannot support article relation',()=>{
 for(const change of [
  i=>i.evidence[0].analysis.candidates[0].lemma='ὅς',
  i=>i.evidence[0].analysis.candidates[0].readings[0].exact=false,
  i=>i.evidence[1].analysis.candidates[0].readings[0].genders=['neuter'],
  i=>i.evidence[0].analysis.candidates[0].lemmaStatus='decomposed'
 ]){
  const i=x('grc','τῆς πόλεως',[['τῆς',[article]],['πόλεως',[polis]]]);change(i);
  assert.equal(reviewGrammaticalContext(i).hints.length,0);
 }
});
test('Latin adjective/noun and participle/noun agree in both orders',()=>{
 const n=row('lux',9,'n',[la('luce','ablativo femenino singular',10)]);
 const a=row('primus',10,'a',[la('prima','ablativo femenino singular',11),la('prima','nominativo femenino singular',12)]);
 for(const [t,w] of [['prima luce',[['prima',[a]],['luce',[n]]]],['luce prima',[['luce',[n]],['prima',[a]]]]]){
  const h=reviewGrammaticalContext(x('la',t,w)).hints[0];assert.equal(h.rule,'adjacent-latin-nominal-agreement');
  assert.equal(h.pairs.length,1);assert.deepEqual(h.pairs[0].traits.cases,['ablative']);
 }
 const n2=row('miles',11,'n',[la('miles','nominativo masculino singular',13)]);
 assert.equal(reviewGrammaticalContext(x('la','miles profectus',[['miles',[n2]],['profectus',[ppp]]])).hints[0].pairs[0].traits.rightRole,'participle');
});
test('perfect construction in both orders retains original auxiliary and does not infer semantic voice',()=>{
 for(const [t,w,order] of [['profectus est',[['profectus',[ppp]],['est',[aux]]],'participle-auxiliary'],
 ['est profectus',[['est',[aux]],['profectus',[ppp]]],'auxiliary-participle']]){
  const h=reviewGrammaticalContext(x('la',t,w)).hints[0];
  assert.equal(h.rule,'adjacent-latin-perfect-construction');assert.equal(h.pairs[0].traits.possibleTense,'perfect');
  assert.equal(h.pairs[0].traits.order,order);assert.equal(h.selected,null);
  assert.equal(Object.hasOwn(h.pairs[0].traits,'semanticVoice'),false);
 }
});
test('perfect pair rejects wrong number, tense, nonfinite auxiliary and non-nominative participle',()=>{
 for(const change of [
  i=>i.evidence[1].analysis.candidates[0].readings[0].numbers=['plural'],
  i=>i.evidence[0].analysis.candidates[0].readings[0].tenses=['present'],
  i=>i.evidence[1].analysis.candidates[0].readings[0].moods=['infinitive'],
  i=>i.evidence[0].analysis.candidates[0].readings[0].grammaticalCases=['accusative']
 ]){
  const i=x('la','profectus est',[['profectus',[ppp]],['est',[aux]]]);change(i);
  assert.equal(reviewGrammaticalContext(i).hints.length,0);
 }
});
test('all extended relations obey existing protected, alignment and punctuation gates',()=>{
 for(const t of ['τῆς, πόλεως','τῆς\n\nπόλεως']){
  assert.equal(reviewGrammaticalContext(x('grc',t,[['τῆς',[article]],['πόλεως',[polis]]])).hints.length,0);
 }
 const i=x('grc','τῆς πόλεως',[['τῆς',[article]],['πόλεως',[polis]]]);
 assert.equal(reviewGrammaticalContext({...i,protectedRanges:[{start:3,end:4}]}).hints.length,0);
 i.evidence.push(i.evidence[0]);assert.equal(reviewGrammaticalContext(i).hints.length,0);
});
test('common facade uses existing document evidence and leaves snapshots/decisions alone',async()=>{
 const i=x('grc','τῆς πόλεως',[['τῆς',[article]],['πόλεως',[polis]]]);
 let closed=false,opens=0;
 const base={language:'grc',documentId:'D',revision:'1',evidence(){if(closed)throw Error('Closed');return structuredClone(i.evidence);},
  contextAt:offset=>({offset}),snapshot:()=>({existing:true}),close(){closed=true;}};
 const f=createExperimentalDocumentReview({greek:{language:'grc',lookup:q=>({q}),async openDocument(){opens++;return base;}}});
 const doc=await f.openDocument({language:'grc',text:i.text,documentId:'D',revision:'1'});
 assert.equal(opens,1);assert.equal(doc.reviewAt(5).hints.length,1);assert.equal(doc.reviewAt(5).selected,null);
 assert.deepEqual(doc.snapshot(),{existing:true});assert.deepEqual(f.lookup('grc','πόλις'),{q:'πόλις'});
 doc.close();assert.throws(()=>doc.grammaticalContext(),/Closed/);
});
