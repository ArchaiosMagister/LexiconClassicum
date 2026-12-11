import {decodeGreekTag} from './lexicon-greek-tags.mjs';
// Lexicon Core public contract v1. All readings and source identities survive.
export const CORE_VERSION='0.2.0';
export const CORE_SCHEMA='lexicon-core/1';
export const LANGUAGES=Object.freeze(['la','grc']);
export function requireLanguage(language){if(!LANGUAGES.includes(language))throw TypeError('language must be la or grc');return language;}
export function normalizeWord(word,language,notation='unicode'){
  requireLanguage(language);
  if(typeof word!=='string')throw TypeError('word must be a string');
  const value=word.trim().normalize('NFC');
  if(!value||value.length>120)throw TypeError('Expected one nonempty word (max 120 characters)');
  if(notation==='beta-code'){
    if(language!=='grc'||!/^[A-Za-z'()\/\\=+|*_^]+$/u.test(value)||!/[a-z]/iu.test(value))throw TypeError('Invalid Greek Beta Code');
  }else if(notation!=='unicode'||!(language==='la'?/^\p{Script=Latin}[\p{Script=Latin}\p{M}]*$/u:/^\p{Script=Greek}[\p{Script=Greek}\p{M}]*$/u).test(value))throw TypeError('Expected one word in the chosen language');
  return value;
}
const tables={
  grammaticalCases:{nominative:'nominativo',genitive:'genitivo',dative:'dativo',accusative:'acusativo',vocative:'vocativo',ablative:'ablativo',locative:'locativo'},
  genders:{masculine:'masculino',feminine:'femenino',neuter:'neutro'},
  numbers:{singular:'singular',plural:'plural',dual:'dual'},
  moods:{indicative:'indicativo',subjunctive:'subjuntivo',optative:'optativo',imperative:'imperativo',infinitive:'infinitivo',participle:'participio',gerundive:'gerundivo',gerund:'gerundio',supine:'supino'},
  degrees:{positive:'positivo',comparative:'comparativo',superlative:'superlativo'}
};
function has(s,word){return new RegExp('(?:^|[^\\p{L}])'+word+'(?:$|[^\\p{L}])','u').test(s);}
const pick=(s,map)=>Object.entries(map).filter(([,word])=>has(s,word)).map(([key])=>key);
export function parseMorphology(raw,dialect=''){
  const s=String(raw??'').normalize('NFC').toLowerCase();
  // Long tense/voice names take priority over their component words.
  let t=s;const tenses=[];
  for(const [key,re] of [['future-perfect',/\bfuturo perfecto\b/gu],['pluperfect',/\bpluscuamperfecto\b/gu],['imperfect',/\bimperfecto\b/gu],['perfect',/\bperfecto\b/gu],['future',/\bfuturo\b/gu],['aorist',/\baoristo\b/gu],['present',/\bpresente\b/gu]]){
    if(re.test(t)){tenses.push(key);t=t.replace(re,' ');}
  }
  let v=s;const voices=[];
  for(const [key,re] of [['medio-passive',/\bmedio[- ]pasiv[oa]\b/gu],['middle',/\bmedi[oa]\b/gu],['passive',/\bpasiv[oa]\b/gu],['active',/\bactiv[oa]\b/gu],['deponent',/\bdeponente\b/gu]]){
    if(re.test(v)){voices.push(key);v=v.replace(re,' ');}
  }
  const persons=[...new Set([...s.matchAll(/(?:^|[^0-9])([123])(?:[ªº.]|\s+(?:pers|persona))/gu)].map(m=>Number(m[1])))];
  const out={raw:String(raw??''),dialect:String(dialect??''),persons,tenses,voices};
  for(const [field,map] of Object.entries(tables))out[field]=pick(s,map);
  out.dialects=String(dialect??'').split(',').map(d=>d.trim()).filter(Boolean);
  return out;
}
const string=(v)=>typeof v==='string'?v:'';
function sourceNumber(value){return string(value).match(/^\s*(\d+)\s+/u)?.[1]??string(value).match(/#(\d+)\s*$/u)?.[1]??null;}
// Collatinus encodes Latin y with breve as Cyrillic short u. Restore only this known source convention.
function latinSourceSpelling(value){
 if(typeof value!=='string'||!/[ўЎ]/u.test(value))return value;
 const corrected=value.replaceAll('ў','y\u0306').replaceAll('Ў','Y\u0306').normalize('NFC');
 return /\p{Script=Cyrillic}/u.test(corrected)?value:corrected;
}
export function dictionaryLemma(value,language){
  if(language==='la')return latinSourceSpelling(string(value)).trim().split(/[,;(]/u)[0].replace(/^\d+\s+/u,'').replace(/#\d+$/u,'').normalize('NFD').replace(/([aAeEiIoOuUyYæÆœŒ])[\u0304\u0306]+/gu,'$1').normalize('NFC').trim();
  return string(value).replace(/\s+[⁰¹²³⁴⁵⁶⁷⁸⁹]+$/u,'').trim();
}
function reading(raw,surface,exact,dialect='',tag=null,tagId=null,language='grc'){
  const corrected=language==='la'?latinSourceSpelling(surface):surface;
  const sourceOrthography=corrected!==surface&&typeof corrected==='string'&&/^\p{Script=Latin}[\p{Script=Latin}\p{M}]*$/u.test(corrected)?{id:'LC-ORTH-LA-0001',kind:'source-encoding',originalSurface:surface,normalizedSurface:corrected,nativeReading:true}:null;
  return {...parseMorphology(raw,dialect),...(language==='grc'&&typeof tag==='string'&&tag?decodeGreekTag(tag):{}),sourceTag:typeof tag==='string'?tag:null,sourceTagId:Number.isInteger(tagId)?tagId:null,surface:(sourceOrthography?corrected:surface)??null,exact:typeof exact==='boolean'?exact:null,...(sourceOrthography?{sourceOrthography}:{})};
}
// Editorial errata in normalized analysis, separate from the source record.
// Original tag IDs remain provenance anchors, not editorial tags.
const stripQuantity=s=>String(s??'').normalize('NFD').replace(/[\u0304\u0306]/gu,'').normalize('NFC');
const same=(xs,ys)=>Array.isArray(xs)&&xs.length===ys.length&&ys.every(x=>xs.includes(x));
function correctedReadings(language,sourceId,lemma,pos,readings,decomposed){
 if(decomposed)return readings;
 if(language==='la'&&sourceId==='18556'&&lemma==='quidam'&&pos==='p'){
  return readings.map(r=>{
   if(stripQuantity(r.surface)!=='quandam'||r.enclitic||r.sourceTagId!==25||r.sourceTag!=='feminine nominative singular'||!same(r.grammaticalCases,['nominative'])||!same(r.genders,['feminine'])||!same(r.numbers,['singular'])||r.moods.length||r.persons.length)return r;
   return {...r,grammaticalCases:['accusative'],effectiveMorphology:'acusativo femenino singular',
    editorialCorrection:{id:'LC-LA-0001',kind:'replace-incorrect-case',originalCases:[...r.grammaticalCases],effectiveCases:['accusative'],authority:'Allen & Greenough, New Latin Grammar §151.c',reference:'https://grammars.alpheios.net/allen-greenough/pronouns.htm',originalSourceTagId:r.sourceTagId,originalSourceTag:r.sourceTag,nativeReading:false}};
  });
 }
 if(language==='grc'&&sourceId==='91725'&&lemma.normalize('NFC')==='τριήρης'){
  const exact=readings.filter(r=>r.exact===true&&r.surface?.normalize('NFC')==='τριήρεις');
  if(exact.some(r=>r.grammaticalCases.includes('accusative')&&r.genders.includes('feminine')&&r.numbers.includes('plural')))return readings;
  const witness=exact.find(r=>r.sourceTagId===5130&&r.sourceTag==='fem nom/voc pl (attic epic ionic)'&&same(r.grammaticalCases,['nominative','vocative'])&&same(r.genders,['feminine'])&&same(r.numbers,['plural'])&&!r.moods.length&&!r.persons.length&&r.dialects.includes('attic'));
  if(witness)return [...readings,{...witness,grammaticalCases:['accusative'],dialects:['attic'],dialect:'attic',effectiveMorphology:'acusativo femenino plural (ático)',editorialCorrection:{id:'LC-GRC-0001',kind:'supplement-missing-case',originalCases:[...witness.grammaticalCases],originalDialects:[...witness.dialects],effectiveCases:['accusative'],effectiveDialects:['attic'],authority:'H. W. Smyth, Greek Grammar §264',reference:'https://www.ccel.org/s/smyth/grammar/html/smyth_2f_uni.htm',originalSourceTagId:witness.sourceTagId,originalSourceTag:witness.sourceTag,nativeReading:false}}];
 }
 return readings;
}
export function normalizeEngineCandidates(language,rows){
  requireLanguage(language);if(!Array.isArray(rows))throw TypeError('Invalid engine result');
  return rows.map((r,i)=>{
    const source=language==='la'?'Collatinus':'Eulexis';
    const rawLemma=string(r.lemma),prefixes=language==='grc'&&Array.isArray(r.prefixes)?r.prefixes.filter(x=>typeof x==='string'):[];
    const base=language==='grc'?string(r.base)||rawLemma:dictionaryLemma(rawLemma,'la');
    const sourceId=r.sourceId===null||r.sourceId===undefined?null:String(r.sourceId);
    const homograph=language==='grc'?(r.homograph?String(r.homograph):null):r.gloss?.homograph??sourceNumber(rawLemma);
    const decomposed=prefixes.length>0||rawLemma.includes(' + ');
    const readings=language==='la'?(r.readings?.length?r.readings.map(m=>({...reading(m.morpho,m.forme,null,'',m.tag,m.tagId,'la'),enclitic:m.enclitic??''})):(r.morphos??[]).map(m=>reading(m,null,null))):(r.readings??[]).map(m=>reading(m.morpho,m.forme,m.exact,m.dial,m.tag,m.tagId));
    return {id:source+':'+(sourceId??'unidentified')+':'+i,source,sourceId,homograph,...(language==='la'?{gloss:r.gloss??null}:{}),rawLemma,lemma:decomposed?null:base,baseLemma:base,prefixes,lemmaStatus:decomposed?'decomposed':'engine-attested',posRaw:string(r.pos),categoriesRaw:Array.isArray(r.categories)?[...r.categories]:[],exact:typeof r.exact==='boolean'?r.exact:null,caseMatch:typeof r.caseMatch==='boolean'?r.caseMatch:null,readings:correctedReadings(language,sourceId,base,string(r.pos),readings,decomposed),dictionaryMatches:[],dictionaryStatus:'not-requested'};
  });
}
// Exact missing Latin forms documented by A&G §151.c. Each spelling
// supplement must have an independently queried native variant of the SAME
// case, gender, number and identity; no fabricated native reading or tag.
const missingQuidam=Object.freeze({
 quendam:{id:'LC-LA-0002',variant:'quemdam',case:'accusative',number:'singular',genders:['masculine'],tags:{masculine:15}},
 quorundam:{id:'LC-LA-0003',variant:'quorumdam',case:'genitive',number:'plural',genders:['masculine','neuter'],tags:{masculine:22,neuter:46}},
 quarundam:{id:'LC-LA-0004',variant:'quarumdam',case:'genitive',number:'plural',genders:['feminine'],tags:{feminine:34}}
});
const latinForm=s=>stripQuantity(s).toLowerCase();
const quidamCandidate=c=>c?.source==='Collatinus'&&c.sourceId==='18556'&&c.lemma==='quidam'&&c.lemmaStatus==='engine-attested'&&c.posRaw==='p';
function missingGenders(query,candidates,spec){
 return spec.genders.filter(g=>!candidates.some(c=>quidamCandidate(c)&&c.readings.some(r=>latinForm(r.surface)===latinForm(query)&&!r.enclitic&&r.grammaticalCases.includes(spec.case)&&r.numbers.includes(spec.number)&&r.genders.includes(g))));
}
export function needsDocumentedLatinSupplement(language,query,candidates){
 if(language!=='la'||!Array.isArray(candidates)||!Object.hasOwn(missingQuidam,latinForm(query)))return false;
 return missingGenders(query,candidates,missingQuidam[latinForm(query)]).length>0;
}
export function documentedLatinVariantQuery(query){
 return Object.hasOwn(missingQuidam,latinForm(query))?missingQuidam[latinForm(query)].variant:null;
}
export function supplementDocumentedLatinForms(query,candidates,variantCandidates){
 if(!needsDocumentedLatinSupplement('la',query,candidates))return candidates;
 const spec=missingQuidam[latinForm(query)],anchor=variantCandidates?.find(quidamCandidate);
 if(!anchor)return candidates;
 const forms=[];
 for(const g of missingGenders(query,candidates,spec)){
  const witness=anchor.readings.find(r=>latinForm(r.surface)===spec.variant&&!r.enclitic&&r.sourceTagId===spec.tags[g]&&r.sourceTag===g+' '+spec.case+' '+spec.number&&same(r.grammaticalCases,[spec.case])&&same(r.genders,[g])&&same(r.numbers,[spec.number])&&!r.moods.length&&!r.persons.length&&!r.editorialCorrection);
  if(!witness)continue;
  forms.push({...structuredClone(witness),surface:latinForm(query),effectiveMorphology:tables.grammaticalCases[spec.case]+' '+tables.genders[g]+' '+tables.numbers[spec.number],editorialCorrection:{id:spec.id,kind:'supplement-missing-form',originalSurface:witness.surface,originalCases:[...witness.grammaticalCases],originalGenders:[...witness.genders],originalNumbers:[...witness.numbers],effectiveCases:[spec.case],effectiveGenders:[g],effectiveNumbers:[spec.number],authority:'Allen & Greenough, New Latin Grammar §151.c',reference:'https://grammars.alpheios.net/allen-greenough/pronouns.htm',originalSourceTagId:witness.sourceTagId,originalSourceTag:witness.sourceTag,nativeReading:false}});
 }
 if(!forms.length)return candidates;
 const i=candidates.findIndex(quidamCandidate);
 if(i>=0)return candidates.map((c,j)=>j===i?{...c,readings:[...c.readings,...forms]}:c);
 return [...candidates,{...structuredClone(anchor),id:'Collatinus:18556:'+candidates.length,readings:forms}];
}
export function makeAnalysis({language,word,notation='unicode',candidates=[],status='ok',error=null}){
  const n=candidates.reduce((a,c)=>a+c.readings.length,0);
  return {schema:CORE_SCHEMA,version:CORE_VERSION,language,input:word,notation,status:status==='ok'&&!candidates.length?'not-found':status,error,candidates,readingCount:n,ambiguous:candidates.length>1||n>1,selected:null};
}
