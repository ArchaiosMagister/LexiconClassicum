// Experimental coverage audit, not a reconstruction of citations.
import {candidateKey} from '../../portable-identity.mjs';
import {decodeGreekTag} from '../../lexicon-greek-tags.mjs';
import {principalSlot,PRINCIPAL_SLOTS} from '../../greek-paradigms.mjs';
const check=(condition,message)=>{if(!condition)throw Error(message);};
export function auditLatinCitation(row,result){
 check(row?.sourceId===result?.sourceId&&result.source==='Collatinus'&&result.selected===null&&result.certified===false,'Invalid Latin result identity');
 check(row.rawLemma===result.rawLemma&&row.sourceKey===result.sourceKey&&row.model===result.model&&row.partOfSpeech===result.partOfSpeech,'Latin source fingerprint changed');
 const status=result.status,c=result.citation;
 check(['candidate','incomplete','unavailable'].includes(status),'Unexpected citation status');
 check(status==='candidate'?c?.complete===true&&typeof c.entry==='string'&&c.entry.trim():status==='incomplete'?c===null||c?.complete===false:c===null,'Inconsistent citation status');
 const category=c?.category??'unspecified';
 const reason=status==='candidate'?'format-candidate':status==='unavailable'?'engine-unavailable':!c?'no-citation':category==='verb'?(c.shortComplete?'full-format-incomplete':'short-format-incomplete'):category==='third'?'third-declension-incomplete':category==='noun'?'genitive-format-incomplete':category==='genders'?'gender-format-incomplete':'other-format-incomplete';
 return {identity:candidateKey({source:'Collatinus',sourceId:row.sourceId}),sourceId:row.sourceId,head:row.rawLemma,model:row.model,pos:row.partOfSpeech??'',category,status,reason,entry:c?.entry??null,short:c?.short??null,selected:null,requiresConfirmation:true};
}
export function prepareGreekCitationCoverage(tags){
 check(Array.isArray(tags)&&tags.every(t=>typeof t==='string'),'Invalid Greek tags');
 const properties=tags.map(raw=>{
  const t=decodeGreekTag(raw);
  return {slot:principalSlot(t),verb:t.moods.length>0&&t.tenses.length>0,
   nominative:!t.moods.length&&t.grammaticalCases.includes('nominative')?t.numbers:[],
   genitive:!t.moods.length&&t.grammaticalCases.includes('genitive')?t.numbers:[]};
 });
 return function inspect(sourceId,entry){
  check(typeof sourceId==='string'&&/^(0|[1-9]\d*)(?:\|[^\s|]+)?$/u.test(sourceId)&&typeof entry?.beta==='string'&&Array.isArray(entry.rows),'Invalid Greek identity');
  const filled=new Set(),nominative=new Set(),genitive=new Set();let verbal=false;
  for(const tagId of new Set(entry.rows.map(r=>r[1]))){
   const t=properties[tagId];check(Number.isInteger(tagId)&&!!t,'Unknown Greek source tag');
   if(t.slot)filled.add(t.slot);if(t.verb)verbal=true;
   for(const n of t.nominative)nominative.add(n);
   for(const n of t.genitive)genitive.add(n);
  }
  const slots=PRINCIPAL_SLOTS.filter(s=>filled.has(s)),missingSlots=PRINCIPAL_SLOTS.filter(s=>!filled.has(s));
  return {identity:candidateKey({source:'Eulexis',sourceId}),sourceId,rawLemma:entry.beta,compound:sourceId.includes('|'),readingCount:entry.rows.length,verbal,slots,missingSlots,
   nominativeNumbers:[...nominative].sort(),genitiveNumbers:[...genitive].sort(),nominativeWithoutMatchingGenitive:[...nominative].filter(n=>!genitive.has(n)).sort(),
   selected:null,requiresConfirmation:true};
 };
}
