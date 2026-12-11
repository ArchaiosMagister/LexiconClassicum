import test from 'node:test';
import assert from 'node:assert/strict';
import {createLatinContextGrammar,parseNativeNounGenders} from '../../experimental/lexicon/latin-context-grammar.mjs';
import {normalizeEngineCandidates,makeAnalysis} from '../../lexicon-contract.mjs';
import {reviewGrammaticalContext} from '../../experimental/lexicon/contextual-evidence.mjs';
const row=(lemma,id,pos,readings,gloss)=>({lemma,base:lemma,sourceId:String(id),pos,readings,gloss});
const la=(forme,morpho,tagId)=>({forme,morpho,tag:'synthetic latin '+tagId,tagId,enclitic:''});
const gr=(forme,tag,tagId)=>({forme,tag,tagId,morpho:'',exact:true});
function input(language,text,rows){
 const words=text.split(' ');let start=0;
 const evidence=words.map((word,i)=>{const a={start,end:start+word.length,exact:word,status:'ok',analysis:makeAnalysis({language,word,candidates:normalizeEngineCandidates(language,rows[i])})};start+=word.length+1;return a;});
 return {language,text,evidence,extended:true};
}
const native={sourceId:'12882',sourceKey:'lux',rawLemma:'lux',model:'fixture',partOfSpeech:'n',rawGrammar:'lucis, f.'};
const noun=row('lux',12882,'n',[la('luce','ablativo singular',6)],{sourceId:'12882',sourceKey:'lux',head:'lux',model:'fixture'});
const adj=row('primus',17766,'a',[la('prima','ablativo femenino singular',30)]);
test('native gender parser uses explicit grammar field only, never endings',()=>{
 assert.deepEqual(parseNativeNounGenders('lucis, f.'),['feminine']);
 assert.deepEqual(parseNativeNounGenders('ei, m. y f.'),['masculine','feminine']);
 for(const v of ['lucis','fem. gloss','a, fortuna','lucis, adj.'])assert.deepEqual(parseNativeNounGenders(v),[]);
});
test('Latin gender metadata attaches only to the same original native identity',()=>{
 const i=input('la','prima luce',[[adj],[noun]]),latinGrammar=createLatinContextGrammar([native]);
 assert.equal(reviewGrammaticalContext(i).hints.length,0);
 const h=reviewGrammaticalContext({...i,latinGrammar}).hints[0];
 assert.equal(h.pairs[0].traits.gender,'feminine');
 assert.equal(h.pairs[0].traits.rightGenderEvidence.rawGrammar,'lucis, f.');
 assert.deepEqual(i.evidence[1].analysis.candidates[0].readings[0].genders,[]);
 for(const change of [c=>c.sourceId='12883',c=>c.gloss.model='wrong',c=>c.gloss.head='other']){
  const j=structuredClone(i);change(j.evidence[1].analysis.candidates[0]);assert.equal(reviewGrammaticalContext({...j,latinGrammar}).hints.length,0);
 }
});
test('multi-gender Greek source tag is preserved as separate compatible alternatives',()=>{
 const i=input('grc','τῷ μέσῳ',[[row('ὁ',65371,'',[gr('τῷ','masc/neut dat sg',257)])],[row('μέσος',60665,'',[gr('μέσῳ','masc/neut dat sg',257)])]]);
 const before=structuredClone(i),h=reviewGrammaticalContext(i).hints[0];
 assert.deepEqual(h.pairs.map(p=>p.traits.gender),['masculine','neuter']);assert.equal(h.pairs[0].left.sourceTagId,257);assert.deepEqual(i,before);
});
test('active-tagged perfect participle only combines with sum when native model is deponent',()=>{
 const p=row('loquor',12724,'v',[la('locutus','participio de perfecto activo: nominativo masculino singular',375)],{sourceId:'12724',model:'sequor'});
 const a=row('sum',21493,'v',[la('est','presente de indicativo activo, 3ª pers. singular',123)]);
 const i=input('la','locutus est',[[p],[a]]),h=reviewGrammaticalContext(i).hints[0];
 assert.equal(h.pairs[0].traits.participleVoice,'active');assert.equal(h.pairs[0].traits.nativeDeponentModel,'sequor');
 for(const m of ['amo','unknown']){const j=structuredClone(i);j.evidence[0].analysis.candidates[0].gloss.model=m;assert.equal(reviewGrammaticalContext(j).hints.length,0);}
});
test('post source POS rd is compatible with preposition without excluding adverb',()=>{
 const p=row('post',17320,'rd',[la('post','invariable',416)]),n=row('tergum',21996,'n',[la('tergum','acusativo singular',3)]);
 const i=input('la','post tergum',[[p],[n]]),h=reviewGrammaticalContext(i).hints[0];assert.equal(h.expectedCase,'accusative');assert.match(h.note,/adverbial/);
 const j=structuredClone(i);j.evidence[0].analysis.candidates[0].posRaw='d';assert.equal(reviewGrammaticalContext(j).hints.length,0);
});
