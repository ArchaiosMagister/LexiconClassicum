// Read-only second-stage citation audit. Exact native evidence, not a new
// school formatter, dictionary substitution or diagnosis of defectivity.
import {auditLatinCitation} from './citation-coverage-audit.mjs';
import {parseNativeNounGenders} from './latin-context-grammar.mjs';
import {decodeGreekTag} from '../../lexicon-greek-tags.mjs';
import {principalSlot,PRINCIPAL_SLOTS} from '../../greek-paradigms.mjs';
const require=(ok,message)=>{if(!ok)throw Error(message);};
const latinSlots=Object.freeze({
 presentFirstActive:[121],presentThirdActive:[123],presentFirstPassive:[267],
 perfectFirstActive:[139],perfectThirdActive:[141],perfectParticipleNomMasc:[303,375],
 supineInUm:[265],nomSingular:[1],nomPlural:[7],genSingular:[4],genPlural:[10],
 adjectiveNomMasc:[13,19],adjectiveNomFem:[25,31],adjectiveNomNeut:[37,43]
});
export function diagnoseIncompleteLatin(row,citation,paradigm){
 const base=auditLatinCitation(row,citation);
 require(base.status==='incomplete','Only incomplete native citations');
 require(paradigm?.source==='Collatinus'&&paradigm.sourceId===row.sourceId&&paradigm.sourceKey===row.sourceKey&&paradigm.rawLemma===row.rawLemma&&paradigm.model===row.model&&paradigm.partOfSpeech===row.partOfSpeech&&paradigm.rawGrammar===row.rawGrammar&&paradigm.selected===null&&paradigm.certified===false&&Array.isArray(paradigm.readings),'Mismatched native paradigm');
 require(['ok','no-readings'].includes(paradigm.status)&&paradigm.readings.length===paradigm.total,'Incomplete native paradigm response');
 const slots=Object.fromEntries(Object.entries(latinSlots).map(([name,ids])=>[name,paradigm.readings.filter(r=>ids.includes(r.sourceTagId)).map(r=>{
  require(typeof r.surface==='string'&&r.surface.length&&typeof r.sourceTag==='string'&&r.sourceTag.length,'Invalid native reading');
  return {surface:r.surface,sourceTagId:r.sourceTagId,sourceTag:r.sourceTag,raw:r.raw??null};
 })]));
 const has=s=>slots[s].length>0;
 let diagnostic='other-format-review';
 if(!paradigm.readings.length)diagnostic='no-native-forms';
 else if(base.category==='verb'){
  const present=has('presentFirstActive')||has('presentThirdActive')||has('presentFirstPassive');
  const perfect=has('perfectFirstActive')||has('perfectThirdActive'),participle=has('perfectParticipleNomMasc'),supine=has('supineInUm');
  if(!present)diagnostic='no-present-in-queried-slots';
  else if(perfect&&supine)diagnostic='present-perfect-supine-evidence-format-review';
  else if(perfect&&!supine)diagnostic='present-perfect-without-supine-evidence';
  else if(participle)diagnostic='participle-without-simple-perfect-evidence';
  else diagnostic='no-perfect-in-queried-slots';
 }else if(['noun','third'].includes(base.category)){
  const nomGen=has('nomSingular')&&has('genSingular')||has('nomPlural')&&has('genPlural');
  diagnostic=nomGen?(base.category==='third'&&!parseNativeNounGenders(row.rawGrammar).length?'nom-gen-present-gender-not-parsed':'nom-gen-present-format-review'):'no-matching-nom-gen-number';
 }else if(base.category==='genders'){
  diagnostic=['adjectiveNomMasc','adjectiveNomFem','adjectiveNomNeut'].every(has)?'all-three-gender-slots-present-format-review':'restricted-or-missing-gender-evidence';
 }
 return {...base,rawGrammar:row.rawGrammar,readingCount:paradigm.readings.length,slots,diagnostic,
  absentMeans:'not returned in queried native slots; not proof of a defective lemma',selected:null,requiresConfirmation:true};
}
// Broad tense/voice evidence uses the same slot semantics as principalSlot,
// but does NOT demand the first-person singular indicative. No form is
// converted, promoted or borrowed from another identity.
export function broadGreekSlot(t){
 if(t.tenses.length!==1||t.voices.length!==1||!t.moods.length)return null;
 const [tense]=t.tenses,[voice]=t.voices;
 if(tense==='present')return 'present';
 if(tense==='future'&&['active','middle'].includes(voice))return 'future';
 if(tense==='aorist'&&['active','middle'].includes(voice))return 'aorist';
 if(tense==='perfect'&&voice==='active')return 'perfectActive';
 if(tense==='perfect'&&['middle','passive','medio-passive'].includes(voice))return 'perfectMiddlePassive';
 if(tense==='aorist'&&voice==='passive')return 'aoristPassive';
 return null;
}
export function prepareGreekSlotDiagnostics(tags){
 require(Array.isArray(tags)&&tags.every(t=>typeof t==='string'),'Invalid source tags');
 const properties=tags.map(raw=>{
  const t=decodeGreekTag(raw);return {strict:principalSlot(t),broad:broadGreekSlot(t),
   nom:!t.moods.length&&t.grammaticalCases.includes('nominative')?t.numbers:[],
   gen:!t.moods.length&&t.grammaticalCases.includes('genitive')?t.numbers:[]};
 });
 return entry=>{
  require(Array.isArray(entry?.rows),'Invalid source entry');
  const strict=new Set(),broad=new Set(),nom=new Set(),gen=new Set();
  for(const id of new Set(entry.rows.map(r=>r[1]))){
   require(Number.isInteger(id)&&properties[id],'Invalid original tag');
   const p=properties[id];if(p.strict)strict.add(p.strict);if(p.broad)broad.add(p.broad);
   p.nom.forEach(n=>nom.add(n));p.gen.forEach(n=>gen.add(n));
  }
  return {slots:PRINCIPAL_SLOTS.map(slot=>({slot,status:strict.has(slot)?'principal-part-recorded':broad.has(slot)?'other-tense-voice-evidence':'no-matching-tense-voice-evidence'})),
   singularNomGenGap:nom.has('singular')&&!gen.has('singular'),pluralNomGenGap:nom.has('plural')&&!gen.has('plural'),
   dualNomGenGap:nom.has('dual')&&!gen.has('dual'),selected:null,requiresConfirmation:true};
 };
}
