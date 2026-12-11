import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewGrammaticalContext} from '../../experimental/lexicon/contextual-evidence.mjs';
import {createContextDecisionSession} from '../../experimental/lexicon/context-decisions.mjs';
import {normalizeEngineCandidates,makeAnalysis} from '../../lexicon-contract.mjs';
const la=(lemma,id,pos,forme,morpho,tagId)=>({lemma,base:lemma,sourceId:String(id),pos,readings:[{forme,morpho,tag:'synthetic '+tagId,tagId,enclitic:''}]});
const gr=(lemma,id,forme,tag,tagId,exact=true)=>({lemma,base:lemma,sourceId:String(id),readings:[{forme,tag,tagId,morpho:'',exact}]});
function fixture(language,text,rows){
 let cursor=0;
 const evidence=rows.map(([word,candidates])=>{const start=text.indexOf(word,cursor);assert(start>=0);cursor=start+word.length;
  return {start,end:cursor,exact:word,status:'ok',analysis:makeAnalysis({language,word,candidates:normalizeEngineCandidates(language,candidates)})};});
 return {language,text,evidence,extended:true,discontinuous:true};
}
const p=gr('περί',1,'περὶ','indeclform (prep)',1),m=gr('μέν',2,'μὲν','indeclform (particle)',2),
 o=gr('οὖν',3,'οὖν','indeclform (particle)',3),n=gr('λόγος',4,'λόγου','masc gen sg',4);
const prep=()=>fixture('grc','περὶ μὲν οὖν λόγου',[['περὶ',[p]],['μὲν',[m]],['οὖν',[o]],['λόγου',[n]]]);
test('two explicitly documented Greek particles retain all native gap readings and no automatic choice',()=>{
 const f=prep(),before=structuredClone(f),h=reviewGrammaticalContext(f).hints;
 assert.equal(h.length,1);assert.equal(h[0].rule,'gapped-preposition-case');assert.equal(h[0].expectedCase,'genitive');
 assert.deepEqual(h[0].gap.map(t=>[t.exact,t.readings[0].sourceId]),[['μὲν','2'],['οὖν','3']]);assert.equal(h[0].selected,null);assert.deepEqual(f,before);
 assert.equal(reviewGrammaticalContext({...f,discontinuous:false}).hints.length,0);
 const s=createContextDecisionSession({language:f.language,text:f.text,documentId:'D',revision:'1',review:reviewGrammaticalContext(f)});
 const v=s.list()[0];assert.equal(v.traits.gap.length,2);assert.equal(v.confirmed,false);
 s.confirm({proposalId:v.proposalId,confirmed:true});assert.equal(s.confirmed().length,1);
});
test('gapped prepositions require every exact tagged particle and respect boundaries',()=>{
 for(const mutate of [
  f=>f.evidence[1].analysis.candidates[0].readings[0].exact=false,
  f=>f.evidence[2].analysis.candidates[0].lemma='ἄλλος',
  f=>f.evidence[1].analysis.candidates[0].readings[0].partsOfSpeech=[],
  f=>f.evidence.push(f.evidence[1]),
  f=>f.protectedRanges=[{start:f.evidence[1].start,end:f.evidence[1].end}]
 ]){const f=prep();mutate(f);assert.equal(reviewGrammaticalContext(f).hints.length,0);}
 const f=fixture('grc','περὶ, μὲν οὖν λόγου',[['περὶ',[p]],['μὲν',[m]],['οὖν',[o]],['λόγου',[n]]]);assert.equal(reviewGrammaticalContext(f).hints.length,0);
});
test('Latin perfect across one verified adverb retains passive source tag, not semantic voice',()=>{
 const part=la('audeo',5,'v','ausi','participio de perfecto pasivo: nominativo masculino plural',5),
 adverb=la('non',6,'d','non','invariable',6),aux=la('sum',7,'v','sunt','presente de indicativo activo, 3ª pers. plural',7);
 const f=fixture('la','ausi non sunt',[['ausi',[part]],['non',[adverb]],['sunt',[aux]]]);
 const h=reviewGrammaticalContext(f).hints[0];assert.equal(h.rule,'gapped-latin-perfect-construction');
 assert.equal(h.pairs[0].traits.possibleTense,'perfect');assert.equal(h.pairs[0].traits.gap[0].exact,'non');
 const j=structuredClone(f);j.evidence[1].analysis.candidates[0].posRaw='n';assert.equal(reviewGrammaticalContext(j).hints.length,0);
});
test('Greek three-way article agreement requires one common gender, case and number',()=>{
 const f=fixture('grc','τὴν καλήν οἰκίαν',[['τὴν',[gr('ὁ',8,'τὴν','fem acc sg',8)]],['καλήν',[gr('καλός',9,'καλήν','fem acc sg',9)]],['οἰκίαν',[gr('οἰκία',10,'οἰκίαν','fem acc sg',10)]]]);
 const h=reviewGrammaticalContext(f).hints.find(h=>h.rule==='gapped-greek-article-agreement');assert.equal(h.pairs.length,1);assert.deepEqual(h.pairs[0].traits.cases,['accusative']);assert.equal(h.pairs[0].traits.gap[0].readings[0].sourceId,'9');
 f.evidence[1].analysis.candidates[0].readings[0].genders=['masculine'];assert.equal(reviewGrammaticalContext(f).hints.some(h=>h.rule.startsWith('gapped')),false);
});
test('do not bridge adversative or distributive Greek article uses merely by agreement',()=>{
 const f=fixture('grc','τοὺς δὲ φίλους',[['τοὺς',[gr('ὁ',8,'τοὺς','masc acc pl',8)]],['δὲ',[gr('δέ',11,'δὲ','indeclform (particle)',11)]],['φίλους',[gr('φίλος',12,'φίλους','masc acc pl',12)]]]);
 assert.equal(reviewGrammaticalContext(f).hints.some(h=>h.rule==='gapped-greek-article-agreement'),false);
});
test('praeter combined source category is allowed but expressly ambiguous',()=>{
 const f=fixture('la','praeter opinionem',[['praeter',[la('praeter',13,'cr','praeter','invariable',13)]],['opinionem',[la('opinio',14,'n','opinionem','acusativo singular',14)]]]);
 const h=reviewGrammaticalContext(f).hints[0];assert.equal(h.expectedCase,'accusative');assert.deepEqual(h.risks,['governor-category-ambiguous']);
});
test('competing neighbouring agreement and governor categories stay advisory',()=>{
 const f=fixture('la','turba mea fama',[['turba',[la('turba',15,'n','turba','ablativo femenino singular',15)]],['mea',[la('meus',16,'a','mea','ablativo femenino singular',16)]],['fama',[la('fama',17,'n','fama','ablativo femenino singular',17)]]]);
 const h=reviewGrammaticalContext(f).hints;assert.equal(h.length,2);assert.ok(h.every(v=>v.risks.includes('competing-nominal-neighbour')&&v.selected===null));
});
