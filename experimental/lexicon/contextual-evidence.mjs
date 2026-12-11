// Experimental positive grammatical evidence, not a parser, a sense selector,
// a correction, or a filtering/ranking step. No source entry is rewritten.
import {candidateKey} from '../../portable-identity.mjs';
import {fold,tokenize,isWordGap} from '../phraseology/recognizer.mjs';
import {foldGreek,tokenizeGreek} from '../phraseology/greek-phraseology.mjs';

export const CONTEXT_REVIEW_SCHEMA='lexicon-context-review/1';
const profiles={
 la:[
  ['ab','a ab','ablative'],['ex','e ex','ablative'],['de','de','ablative'],
  ['sine','sine','ablative'],['cum','cum','ablative'],['ad','ad','accusative'],
  ['per','per','accusative'],['apud','apud','accusative'],['contra','contra','accusative']
 ],
 grc:[
  ['ἐκ','ἐκ ἐξ','genitive'],['ἀπό','ἀπό','genitive'],['ἄνευ','ἄνευ','genitive'],
  ['πρό','πρό','genitive'],['ἐν','ἐν','dative'],['σύν','σύν','dative'],
  ['εἰς','εἰς ἐς','accusative']
 ]
};
const copy=v=>structuredClone(v);
const intersects=(a,b)=>a.start<b.end&&b.start<a.end;
const sourceOf=language=>language==='la'?'Collatinus':'Eulexis';
const nonempty=v=>typeof v==='string'&&v.length>0;
const validWord=(word,language)=>language==='la'?/^\p{Script=Latin}[\p{Script=Latin}\p{M}]*$/u.test(word):/^\p{Script=Greek}[\p{Script=Greek}\p{M}]*$/u.test(word);
function directKey(c,language){
 if(c?.source!==sourceOf(language)||c.lemmaStatus!=='engine-attested'||!nonempty(c.lemma)||!Array.isArray(c.readings)||c.prefixes?.length)return null;
 try{return candidateKey(c);}catch{return null;}
}
function alignedReading(r,t,key,language){
 return r&&typeof r.surface==='string'&&validWord(r.surface,language)&&key(r.surface)===key(t.word)&&
  Number.isInteger(r.sourceTagId)&&r.sourceTagId>=0&&nonempty(r.sourceTag)&&
  (language==='la'?!r.enclitic:r.exact===true);
}
function ref(c,ci,r,ri,identity){
 return {candidateIndex:ci,readingIndex:ri,identity,source:c.source,sourceId:c.sourceId,
  lemma:c.lemma,sourceTagId:r.sourceTagId,sourceTag:r.sourceTag};
}
function checkedRanges(text,ranges){
 if(!Array.isArray(ranges)||ranges.some(r=>!r||!Number.isInteger(r.start)||!Number.isInteger(r.end)||r.start<0||r.end<=r.start||r.end>text.length))throw TypeError('Invalid protected ranges');
 return ranges;
}
// The caller may pass evidence() from either experimental phraseology document.
// Verify exact offsets, input and language independently. Stale or duplicated
// evidence is unusable, and gaps/punctuation/protected spans block a pair.
export function reviewGrammaticalContext({text,language,evidence=[],protectedRanges=[]}={}){
 if(typeof text!=='string'||!['la','grc'].includes(language)||!Array.isArray(evidence))throw TypeError('Exact document, language and evidence required');
 const ranges=checkedRanges(text,protectedRanges);
 const key=language==='la'?fold:foldGreek,tokens=(language==='la'?tokenize:tokenizeGreek)(text),byStart=new Map();
 for(const ev of evidence){
  if(!ev||!Number.isInteger(ev.start))continue;
  if(byStart.has(ev.start))byStart.set(ev.start,null);else byStart.set(ev.start,ev);
 }
 function aligned(t){
  if(t.abbreviation||!validWord(t.word,language)||ranges.some(r=>intersects(t,r)))return null;
  const ev=byStart.get(t.start),a=ev?.analysis;
  return ev?.end===t.end&&ev.exact===t.word&&ev.status==='ok'&&a?.status==='ok'&&a.language===language&&a.input===t.word.normalize('NFC')&&Array.isArray(a.candidates)?a:null;
 }
 const hints=[];
 for(let i=0;i<tokens.length-1;i++){
  const g=tokens[i],d=tokens[i+1],span={start:g.start,end:d.end};
  if(!isWordGap(text.slice(g.end,d.start))||ranges.some(r=>intersects(span,r)))continue;
  const ga=aligned(g),da=aligned(d);if(!ga||!da)continue;
  for(const [lemma,surfaces,expectedCase] of profiles[language]){
   if(!surfaces.split(' ').map(key).includes(key(g.word)))continue;
   const governors=[],dependents=[];
   ga.candidates.forEach((c,ci)=>{
    const identity=directKey(c,language);
    // Latin r is the pinned motor's preposition POS; Greek uses the exact
    // decoded source tag. The numeral or conjunction is never a governor.
    if(!identity||![lemma,...surfaces.split(' ')].map(key).includes(key(c.lemma)))return;
    c.readings.forEach((r,ri)=>{
     if(!alignedReading(r,g,key,language))return;
     if(language==='la'?c.posRaw==='r':Array.isArray(r.partsOfSpeech)&&r.partsOfSpeech.includes('preposition'))
      governors.push(ref(c,ci,r,ri,identity));
    });
   });
   if(!governors.length)continue;
   da.candidates.forEach((c,ci)=>{
    const identity=directKey(c,language);if(!identity)return;
    c.readings.forEach((r,ri)=>{
     if(alignedReading(r,d,key,language)&&Array.isArray(r.grammaticalCases)&&r.grammaticalCases.includes(expectedCase))
      dependents.push(ref(c,ci,r,ri,identity));
    });
   });
   if(!dependents.length)continue;
   hints.push({rule:'adjacent-preposition-case',expectedCase,
    governor:{start:g.start,end:g.end,exact:g.word,readings:governors},
    dependent:{start:d.start,end:d.end,exact:d.word,readings:dependents},
    note:'La lectura es compatible con el régimen de esta preposición si ambas formas están vinculadas sintácticamente. La proximidad no demuestra esa relación.',
    selected:null,requiresConfirmation:true});
  }
 }
 return {schema:CONTEXT_REVIEW_SCHEMA,language,selected:null,requiresConfirmation:true,hints:copy(hints)};
}
