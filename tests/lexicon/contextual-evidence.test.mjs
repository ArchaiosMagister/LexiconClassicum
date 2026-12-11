import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeEngineCandidates,makeAnalysis} from '../../lexicon-contract.mjs';
import {reviewGrammaticalContext} from '../../experimental/lexicon/contextual-evidence.mjs';
import {readFileSync} from 'node:fs';
const audit=JSON.parse(readFileSync(new URL('../../docs/audits/required-special-cases-20261211.json',import.meta.url),'utf8'));
const row=(lemma,sourceId,readings,pos='')=>({lemma,base:lemma,sourceId,pos,readings});
const greek=(forme,tag,tagId)=>({forme,tag,tagId,morpho:'',exact:true});
const latin=(forme,morpho,tag,tagId)=>({forme,morpho,tag,tagId,enclitic:''});
function occurrence(text,language,word,rows,start=text.indexOf(word)){
 const candidates=normalizeEngineCandidates(language,rows);
 return {start,end:start+word.length,exact:word,status:'ok',analysis:makeAnalysis({language,word:word.normalize('NFC'),candidates})};
}
function pair(text,language,g,gs,d,ds,options={}){
 return {text,language,evidence:[occurrence(text,language,g,gs),occurrence(text,language,d,ds)],...options};
}
test('real audited Greek source tags distinguish preposition from unrelated reading without selecting',()=>{
 const prep=audit.greekForms.find(x=>x.head==='ἐκ/ἐξ').targets[0],gen=audit.greekForms.find(x=>x.head==='νεανίας').targets[0];
 const p=prep.forms.find(x=>x.surface==='ἐξ').readings[0],n=gen.forms.find(x=>x.surface==='νεανίου').readings[0];
 // Constructed grammar fixture, not a literary quotation.
 const input=pair('ἐξ νεανίου','grc','ἐξ',[row(prep.head,prep.id,[greek('ἐξ',p.sourceTag,p.sourceTagId)]),row('ἕξ','999',[greek('ἐξ','numeral',999)])],'νεανίου',[row(gen.head,gen.id,[greek('νεανίου',n.sourceTag,n.sourceTagId)])]);
 const original=structuredClone(input),out=reviewGrammaticalContext(input);
 assert.equal(out.hints.length,1);const h=out.hints[0];
 assert.equal(h.expectedCase,'genitive');assert.equal(h.governor.readings[0].sourceId,'35494');assert.equal(h.governor.readings.length,1);
 assert.equal(h.dependent.readings[0].sourceId,'64244');assert.equal(h.dependent.readings[0].sourceTagId,96);
 assert.equal(h.selected,null);assert.equal(out.selected,null);assert.deepEqual(input,original);
});
const gs=[row('cum','17',[latin('cum','invariable','invariable',5)],'r'),row('cum','18',[latin('cum','invariable','invariable',5)],'c')];
const ds=[row('rosa','20',[latin('rŏsā','ablativo singular','ablative singular',9),latin('rŏsă','nominativo singular','nominative singular',10)],'n')];
test('Latin case hints keep both homographs and all original readings unchanged',()=>{
 const input=pair('cum rosa','la','cum',gs,'rosa',ds),original=structuredClone(input);
 const {hints}=reviewGrammaticalContext(input);
 assert.equal(hints.length,1);assert.equal(hints[0].expectedCase,'ablative');
 assert.deepEqual(hints[0].governor.readings.map(x=>x.sourceId),['17']);
 assert.deepEqual(hints[0].dependent.readings.map(x=>x.readingIndex),[0]);assert.deepEqual(input,original);
});
test('no hint across punctuation, a blank line, protected text, or mixed script',()=>{
 for(const text of ['cum, rosa','cum. rosa','cum\n\nrosa','cum ρ rosa','cum 9 rosa']){
  assert.equal(reviewGrammaticalContext(pair(text,'la','cum',gs,'rosa',ds)).hints.length,0,text);
 }
 assert.equal(reviewGrammaticalContext(pair('cum rosa','la','cum',gs,'rosa',ds,{protectedRanges:[{start:3,end:4}]})).hints.length,0);
 assert.equal(reviewGrammaticalContext(pair('cum\nrosa','la','cum',gs,'rosa',ds)).hints.length,1);
});
test('stale or duplicated evidence and missing original tags cannot supply a hint',()=>{
 const input=pair('cum rosa','la','cum',gs,'rosa',ds);
 for(const mutate of [x=>x.evidence[1].analysis.input='rosam',x=>x.evidence[1].exact='rosam',x=>x.evidence.push(x.evidence[0]),x=>x.evidence[0].analysis.language='grc',x=>x.evidence[1].analysis.candidates[0].readings[0].sourceTagId=null,x=>x.evidence[0].analysis.candidates[0].lemmaStatus='decomposed']){
  const x=structuredClone(input);mutate(x);assert.equal(reviewGrammaticalContext(x).hints.length,0);
 }
});
test('governor alternatives with multiple regimes and an incompatible case stay unresolved',()=>{
 assert.equal(reviewGrammaticalContext(pair('in rosa','la','in',[row('in','21',[latin('in','invariable','invariable',5)],'r')],'rosa',ds)).hints.length,0);
 assert.equal(reviewGrammaticalContext(pair('ad rosa','la','ad',[row('ad','22',[latin('ad','invariable','invariable',5)],'r')],'rosa',ds)).hints.length,0);
 assert.equal(reviewGrammaticalContext(pair('cum rosa','la','cum',[gs[1]],'rosa',ds)).hints.length,0);
});
test('Greek relaxed match and untagged category are not accepted as direct evidence',()=>{
 const g=[row('ἐκ','35494',[greek('ἐκ','proclitic indeclform (prep)',9)])],d=[row('νεανίης','64244',[greek('νεανίου','masc gen sg',96)])];
 const input=pair('ἐκ νεανίου','grc','ἐκ',g,'νεανίου',d);
 for(const mutate of [x=>x.evidence[0].analysis.candidates[0].readings[0].exact=false,x=>x.evidence[0].analysis.candidates[0].readings[0].partsOfSpeech=[],x=>x.evidence[1].analysis.candidates[0].readings[0].surface='νεανίας']){
  const x=structuredClone(input);mutate(x);assert.equal(reviewGrammaticalContext(x).hints.length,0);
 }
});
