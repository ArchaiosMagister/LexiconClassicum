// Compare positive evidence coverage against independently annotated targets.
// No automatic confirmation and no accuracy claim from unannotated alternatives.
import {collectPhraseologyEvidence} from '../phraseology/lexicon-phraseology.mjs';
import {tokenize} from '../phraseology/recognizer.mjs';
import {tokenizeGreek} from '../phraseology/greek-phraseology.mjs';
import {reviewGrammaticalContext} from './contextual-evidence.mjs';
import {collectGreekElisionEvidence} from './greek-elision-context.mjs';
function compatible(h,e){
 if(h.rule!==e.rule)return false;
 if(e.absent&&!e.case&&!e.tense&&!e.gender)return true;
 if(h.rule.endsWith('-preposition-case'))return h.expectedCase===e.case;
 return h.pairs?.some(p=>e.tense?p.traits.possibleTense===e.tense:
  p.traits.cases?.includes(e.case)&&p.traits.gender===e.gender&&p.traits.number===e.number);
}
function span(h){return [h.governor??h.left,h.dependent??h.right];}
export async function evaluateContextCorpus({corpus,core,latinGrammar=null}={}){
 if(corpus?.schema!=='lexicon-context-corpus/1'||!Array.isArray(corpus.fixtures)||typeof core?.analyzeMany!=='function')throw TypeError('Expected corpus and local engine');
 const ids=new Set(),details=[],counts={fixtures:0,positive:0,controls:0,baselineMatched:0,extendedMatched:0,uncovered:0,unavailable:0,controlAbstained:0,controlHint:0,controlUnavailable:0};
 for(const f of corpus.fixtures){
  if(!f?.id||ids.has(f.id)||!['la','grc'].includes(f.language)||typeof f.text!=='string'||!f.ref||!corpus.sources?.some(s=>s.id===f.source)||!Array.isArray(f.expect)||!f.expect.length)
   throw TypeError('Invalid corpus fixture');
  ids.add(f.id);counts.fixtures++;
  const tokens=(f.language==='la'?tokenize:tokenizeGreek)(f.text),wordPattern=f.language==='la'?/^\p{Script=Latin}[\p{Script=Latin}\p{M}]*$/u:/^\p{Script=Greek}[\p{Script=Greek}\p{M}]*$/u;
  const {evidence}=await collectPhraseologyEvidence(core,tokens,[],{language:f.language,wordPattern});
  const elisionEvidence=f.language==='grc'?await collectGreekElisionEvidence({core,text:f.text}):[];
  const args={language:f.language,text:f.text,evidence,latinGrammar},before=structuredClone(evidence),beforeElision=structuredClone(elisionEvidence);
  const base=reviewGrammaticalContext(args),extended=reviewGrammaticalContext({...args,extended:true,discontinuous:true,elisionEvidence});
  if(base.selected!==null||extended.selected!==null||[...base.hints,...extended.hints].some(h=>h.selected!==null||!h.requiresConfirmation)||JSON.stringify(evidence)!==JSON.stringify(before)||JSON.stringify(elisionEvidence)!==JSON.stringify(beforeElision))
   throw Error('Review policy violation '+f.id);
  for(const e of f.expect){
   if(!Number.isInteger(e.leftIndex)||e.leftIndex<0||!tokens[e.leftIndex+1]||!e.rule)throw TypeError('Invalid gold target '+f.id);
   const rightIndex=e.rightIndex??e.leftIndex+1;
   if(!Number.isInteger(rightIndex)||rightIndex<=e.leftIndex||!tokens[rightIndex])throw TypeError('Invalid right gold target '+f.id);
   const a=tokens[e.leftIndex],b=tokens[rightIndex];
   if(e.leftExact!==undefined&&e.leftExact!==a.word||e.rightExact!==undefined&&e.rightExact!==b.word)throw Error('Gold anchor mismatch '+f.id);
   const aligned=h=>{const [l,r]=span(h);return l?.start===a.start&&l?.end===a.end&&r?.start===b.start&&r?.end===b.end&&h.rule===e.rule;};
   const actual=extended.hints.filter(aligned),old=base.hints.filter(aligned);
   // Report alternative elision evidence for historical adjacency targets separately.
   // The frozen historical target and its outcome are never rewritten.
   const legacyElision=e.rule==='adjacent-preposition-case'&&f.language==='grc'&&!e.absent?extended.hints.some(h=>{const [l,r]=span(h);return h.rule==='elided-preposition-case'&&l?.start===a.start&&l?.end===a.end&&r?.start===b.start&&r?.end===b.end&&h.expectedCase===e.case;}):false;
   const eligible=[a,b].every((t,i)=>((e.rule==='elided-preposition-case'&&i===0)?elisionEvidence:evidence).some(v=>v.start===t.start&&v.end===t.end&&v.status==='ok'));
   let outcome;
   if(e.absent){
    counts.controls++;const found=actual.some(h=>compatible(h,e));
    outcome=!eligible?'control-unavailable':found?'control-hint':'control-abstained';
    counts[!eligible?'controlUnavailable':found?'controlHint':'controlAbstained']++;
   }else{
    counts.positive++;if(old.some(h=>compatible(h,e)))counts.baselineMatched++;
    outcome=actual.some(h=>compatible(h,e))?'matched':eligible?'uncovered':'unavailable';
    counts[outcome==='matched'?'extendedMatched':outcome]++;
   }
   details.push({id:f.id,language:f.language,source:f.source,ref:f.ref,text:f.text,target:e,outcome,
    baselineMatched:old.some(h=>compatible(h,e)),...(legacyElision?{legacyElisionHypothesis:true}:{}),risks:[...new Set(actual.flatMap(h=>h.risks??[]))],alternatives:actual.map(h=>h.expectedCase??h.pairs?.map(p=>p.traits)),
    editorialCorrections:[...new Set(actual.flatMap(h=>[...(h.governor?.readings??[]),...(h.dependent?.readings??[]),...(h.gap??[]).flatMap(g=>g.readings??[]),...(h.pairs??[]).flatMap(p=>[p.left,p.right,...(p.traits.gap??[]).flatMap(g=>g.readings??[])])]).map(r=>r.editorialCorrection?.id).filter(Boolean))],
    ...(e.rule==='elided-preposition-case'?{elisionStatus:elisionEvidence.find(v=>v.start===a.start)?.status??'unsupported'}:{}),
    ...(outcome==='uncovered'||outcome==='unavailable'||outcome==='control-hint'?{evidence:evidence.filter(v=>v.start>=a.start&&v.end<=b.end).map(v=>({exact:v.exact,status:v.status,candidates:v.analysis?.candidates.map(c=>({sourceId:c.sourceId,lemma:c.lemma,posRaw:c.posRaw,model:c.gloss?.model??null,genderEvidence:latinGrammar?.genderFor(c)??null,readings:c.readings.map(r=>({surface:r.surface,sourceTag:r.sourceTag,sourceTagId:r.sourceTagId,exact:r.exact,...(r.editorialCorrection?{editorialCorrection:r.editorialCorrection,effectiveMorphology:r.effectiveMorphology}:{})}))}))}))}:{})});
  }
 }
 return {schema:'lexicon-context-evaluation/1',annotationStatus:corpus.annotationStatus,counts,details,automaticConfirmations:0,
  caveat:'Coverage of annotated positive targets and explicit controls, not syntactic precision or semantic disambiguation. Unannotated alternatives retained.'};
}
