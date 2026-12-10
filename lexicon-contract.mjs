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
export function dictionaryLemma(value,language){
  if(language==='la')return string(value).trim().split(/[,;(]/u)[0].replace(/^\d+\s+/u,'').replace(/#\d+$/u,'').normalize('NFD').replace(/([aAeEiIoOuUyYæÆœŒ])[\u0304\u0306]+/gu,'$1').normalize('NFC').trim();
  return string(value).replace(/\s+[⁰¹²³⁴⁵⁶⁷⁸⁹]+$/u,'').trim();
}
function reading(raw,surface,exact,dialect='',tag=null,tagId=null,language='grc'){
  return {...parseMorphology(raw,dialect),...(language==='grc'&&typeof tag==='string'&&tag?decodeGreekTag(tag):{}),sourceTag:typeof tag==='string'?tag:null,sourceTagId:Number.isInteger(tagId)?tagId:null,surface:surface??null,exact:typeof exact==='boolean'?exact:null};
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
    return {id:source+':'+(sourceId??'unidentified')+':'+i,source,sourceId,homograph,...(language==='la'?{gloss:r.gloss??null}:{}),rawLemma,lemma:decomposed?null:base,baseLemma:base,prefixes,lemmaStatus:decomposed?'decomposed':'engine-attested',posRaw:string(r.pos),categoriesRaw:Array.isArray(r.categories)?[...r.categories]:[],exact:typeof r.exact==='boolean'?r.exact:null,caseMatch:typeof r.caseMatch==='boolean'?r.caseMatch:null,readings,dictionaryMatches:[],dictionaryStatus:'not-requested'};
  });
}
export function makeAnalysis({language,word,notation='unicode',candidates=[],status='ok',error=null}){
  const n=candidates.reduce((a,c)=>a+c.readings.length,0);
  return {schema:CORE_SCHEMA,version:CORE_VERSION,language,input:word,notation,status:status==='ok'&&!candidates.length?'not-found':status,error,candidates,readingCount:n,ambiguous:candidates.length>1||n>1,selected:null};
}
