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
export function latinSourceSpelling(value){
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
    return {id:source+':'+(sourceId??'unidentified')+':'+i,source,sourceId,homograph,...(language==='la'&&latinSourceSpelling(rawLemma)!==rawLemma?{sourceLemmaOrthography:{id:'LC-ORTH-LA-0001',kind:'source-encoding',originalHead:rawLemma,normalizedHead:latinSourceSpelling(rawLemma)}}:{}),...(language==='la'?{gloss:r.gloss??null}:{}),rawLemma,lemma:decomposed?null:base,baseLemma:base,prefixes,lemmaStatus:decomposed?'decomposed':'engine-attested',posRaw:string(r.pos),categoriesRaw:Array.isArray(r.categories)?[...r.categories]:[],exact:typeof r.exact==='boolean'?r.exact:null,caseMatch:typeof r.caseMatch==='boolean'?r.caseMatch:null,readings:correctedReadings(language,sourceId,base,string(r.pos),readings,decomposed),dictionaryMatches:[],dictionaryStatus:'not-requested'};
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
  const checked=language==='la'?excludeWrongPrincipalAnalyses(candidates):{active:candidates,excluded:[]};
  const active=checked.active,n=active.reduce((a,c)=>a+c.readings.length,0);
  return {schema:CORE_SCHEMA,version:CORE_VERSION,language,input:word,notation,status:status==='ok'&&!active.length?'not-found':status,error,candidates:active,readingCount:n,ambiguous:active.length>1||n>1,selected:null,...(checked.excluded.length?{excludedCandidates:checked.excluded}:{})};
}


// The raw paradigm RPC remains the authoritative source record. This
// optional projection reuses the same editorial rules as analyze(), keeping
// native pagination, original tags and source locations independently.
export function projectEffectiveParadigm(original,{completeGreek=null}={}){
 const base={schema:'lexicon-effective-paradigm/1',source:original?.source??null,sourceId:original?.sourceId??null,
  status:original?.status??'unavailable',nativeTotal:original?.total??null,nativeOffset:original?.offset??0,
  nativeNextOffset:original?.nextOffset??null,selected:null,certified:false,readings:[],editorialCorrections:0,sourceEncodingCorrections:0,editorialCoverage:'complete-page'};
 if(!['ok','no-readings'].includes(base.status)||!Array.isArray(original.readings))return base;
 const isLatin=original.source==='Collatinus',isGreek=original.source==='Eulexis';
 if(!isLatin&&!isGreek)throw TypeError('Original native paradigm required');
 if(!Number.isInteger(original.total)||original.total<original.readings.length||isLatin&&original.total!==original.readings.length)throw Error('Incomplete native paradigm');
 const key=String(original.sourceId);
 const sourceRows=original.readings;
 const corrected=(native,r)=>({
  ...native,...r,raw:native.raw??r.raw,
  ...(r.editorialCorrection||r.sourceOrthography?{originalReading:structuredClone(native)}:{}),
  ...(r.editorialCorrection?{evidence:r.editorialCorrection.kind==='replace-incorrect-case'?'editorial-correction':'editorial-supplement'}:{}),
  certified:false
 });
 let result=[],excluded=[];
 if(isLatin){
  const candidate=normalizeEngineCandidates('la',[{sourceId:key,lemma:original.rawLemma,pos:original.partOfSpeech,
   readings:sourceRows.map(r=>({forme:r.surface,morpho:r.raw,tag:r.sourceTag,tagId:r.sourceTagId,enclitic:''}))}])[0];
  result=candidate.readings.map((r,i)=>corrected(sourceRows[i],r));
  let candidates=[candidate];
  for(const form of Object.keys(missingQuidam))candidates=supplementDocumentedLatinForms(form,candidates,[candidate]);
  for(const r of candidates[0].readings.slice(sourceRows.length)){
   const native=sourceRows.find(v=>v.surface===r.editorialCorrection.originalSurface&&v.sourceTagId===r.editorialCorrection.originalSourceTagId&&v.sourceTag===r.editorialCorrection.originalSourceTag);
   if(native)result.push(corrected(native,r));
  }
  const principal=projectPrincipalRows(original,result);result=principal.rows;excluded=principal.excluded;
 }else{
  // Greek native rows already expose decoded traits. Only the exact
  // direct identity with the documented erratum needs full-inventory proof.
  result=sourceRows.map(r=>({...r,certified:false}));
  if(key==='91725'&&original.lemmaStatus==='engine-attested'&&original.lemma==='τριήρης'){
   const full=completeGreek??original;
   const complete=full.source===original.source&&String(full.sourceId)===key&&full.lemma===original.lemma&&full.lemmaStatus===original.lemmaStatus&&full.sourceRevision===original.sourceRevision&&
    full.status==='ok'&&full.offset===0&&full.nextOffset===null&&full.total===original.total&&Array.isArray(full.readings)&&full.readings.length===full.total;
   if(!complete)base.editorialCoverage='requires-complete-native-inventory';
   else{
    const rows=full.readings,c=normalizeEngineCandidates('grc',[{sourceId:key,lemma:original.lemma,base:original.lemma,
     readings:rows.map(r=>({forme:r.surface,tag:r.sourceTag,tagId:r.sourceTagId,exact:true,morpho:r.raw??'',dial:(r.dialects??[]).join(', ')}))}])[0];
    const location=r=>JSON.stringify([r.surface,r.sourceTagId,r.sourceTag,r.beta,r.sourceLocation]);
    const slice=rows.slice(original.offset,original.offset+sourceRows.length);
    if(slice.length!==sourceRows.length||slice.some((r,i)=>location(r)!==location(sourceRows[i])))throw Error('Mismatched native paradigm page');
    for(const r of c.readings.slice(rows.length)){
     const i=rows.findIndex(v=>v.surface===r.surface&&v.sourceTagId===r.editorialCorrection.originalSourceTagId&&v.sourceTag===r.editorialCorrection.originalSourceTag);
     // Append exactly once, on the page containing the first source witness.
     if(i>=original.offset&&i<original.offset+sourceRows.length)result.push(corrected(rows[i],r));
    }
   }
  }
 }
 return {...base,readings:result,editorialCorrections:result.filter(r=>r.editorialCorrection).length,sourceEncodingCorrections:result.filter(r=>r.sourceOrthography).length,...(excluded.length?{excludedReadings:excluded}:{})};
}


// Presentation only; the raw and normalized evidence remain accessible.
export function displayMorphology(reading){
 const r=reading??{};
 return [r.effectiveMorphology||r.raw||r.sourceTag||'',...(r.editorialCorrection?['enmienda '+r.editorialCorrection.id]:[])].filter(Boolean).join(' · ');
}
// Compatibility projection for the Latin dictionary's candidate-based
// lookup. Preserve exact identity/gloss and every normalized reading.
export function latinSearchDisplayCandidates(analysis){
 if(analysis?.language!=='la'||!Array.isArray(analysis.candidates))throw TypeError('Normalized Latin analysis required');
 if(analysis.status==='unavailable')throw Error(analysis.error??'Motor no disponible');
 return analysis.candidates.map(c=>({...c,lemma:c.lemma??c.rawLemma,morphos:[...new Set(c.readings.map(displayMorphology).filter(Boolean))]}));
}


// Individually verified against pinned native radical provenance and Gaffiot
// 2016, not a rule that regularizes arbitrary verbs or suppresses rare forms.
// See docs/audits/principal-origins-20261211.json for original witnesses.
const principalErrata=Object.freeze({
 "2107":{"id":"LC-LA-0035","lemma":"aspargo","sourceKey":"aspargo","model":"lego","grammar":"is, ere, persi, persum","oldEntry":"aspargo, aspargavi (3ª)","oldPerfect":"aspargavi","oldStem":"aspargav","ordinal":null,"kind":"cross-reference-principal-parts","newEntry":"aspargo, aspersi, aspersum (3ª)","additionalPerfect":"aspersi","supine":"aspersum","requiresConfirmation":true,"authority":"Gaffiot 2016, aspargo 1 → aspergo 1; Lewis & Short, aspargo → aspergo; Georges, aspergo","reference":"https://logeion.org/aspargo","note":"La identidad verbal es distinta del sustantivo aspargo, inis. Se conservan el lema aspargo y su clave; aspersi, aspersum son las partes de la entrada verbal a la que remiten los diccionarios, coherentes con persi/persum. Georges recoge también la grafía asparso. No se fusiona con aspergo ni se proyecta una familia completa sin confirmación."},
 "1415":{"id":"LC-LA-0036","lemma":"ango","sourceKey":"ango","model":"lego","grammar":"is, ere, -, -","oldEntry":"ango, angavi (3ª)","oldPerfect":"angavi","oldStem":"angav","ordinal":null,"kind":"grammatical-tradition-parts","newEntry":"ango, anxi, anctum / anxum (3ª)","additionalPerfect":"anxi","additionalSupines":["anctum","anxum"],"requiresConfirmation":true,"authority":"Lewis & Short, ango: Priscian p. 895 P.; Diomedes p. 366 P.; Paul. ex Fest. p. 24 Müll.","reference":"https://logeion.uchicago.edu/angat","note":"Lewis & Short atribuye las partes anxi, anctum y anxum a la tradición gramatical, no a un paradigma literario completo. Solo se ofrecen estas partes como propuestas; no se genera su familia. Se retira el perfecto automático angavi."},
 "19288":{"id":"LC-LA-0037","lemma":"rigeo","sourceKey":"rigeo","model":"moneo","grammar":"es, ere, -, -","oldEntry":"rigeo, rigeavi (2ª)","oldPerfect":"rigeavi","oldStem":"rigeav","ordinal":null,"kind":"source-conflict-parts","newEntry":"rigeo, rigui (2ª)","additionalPerfect":"rigui","incomplete":true,"requiresConfirmation":true,"authority":"Frieze-Dennison Vergil and LaNe, rigeo; Gaffiot 2016 and Lewis & Short distinguish rigesco, rigui","reference":"https://logeion.org/rigeo","note":"Frieze-Dennison y LaNe dan rigui para rigeo; Gaffiot y Lewis & Short documentan ese perfecto bajo rigesco. Se ofrece únicamente como candidato para la identidad rigeo, sin transferir ni fusionar rigesco. No se añade supino."},
 "582":{"id":"LC-LA-0038","lemma":"adsugo","sourceKey":"adsugo","model":"lego","grammar":"is, ere, -, ctum","oldEntry":"adsugo, adsugavi, adsuctum (3ª)","oldPerfect":"adsugavi","oldStem":"adsugav","ordinal":null,"kind":"documented-perfect-absence","newEntry":"adsugo, –, adsuctum (3ª)","authority":"Gaffiot 1934, adsugo; Collatinus explicit dash and native supine","reference":"https://fr.wikisource.org/wiki/Dictionnaire_illustr%C3%A9_Latin-Fran%C3%A7ais/Adnutativus_%C3%A0_Aliquantum","note":"Gaffiot recoge el supino y no registra perfecto; se excluye el radical adsugav- generado por el modelo, conservando el supino original. No se afirma la inexistencia absoluta de otros testimonios."},
 "2056":{"id":"LC-LA-0039","lemma":"ascalpo","sourceKey":"ascalpo","model":"lego","grammar":"is, ere, -, -","oldEntry":"ascalpo, ascalpavi (3ª)","oldPerfect":"ascalpavi","oldStem":"ascalpav","ordinal":null,"kind":"unsupported-classical-perfect","newEntry":"ascalpo, –, – (3ª)","incomplete":true,"authority":"Gaffiot 2016, Lewis & Short, Georges, ascalpo; Apuleius Met. 6.9","reference":"https://logeion.org/ascalpo","note":"Las fuentes cotejadas registran el presente y el infinitivo; no se justifican ascalpavi ni un supino. La ficha queda incompleta."},
 "4945":{"id":"LC-LA-0040","lemma":"confulcio","sourceKey":"confulcio","model":"audio","grammar":"is, ire, -, fultum","oldEntry":"confulcio, confulciavi, confultum (4ª)","oldPerfect":"confulciavi","oldStem":"confulciav","ordinal":null,"kind":"documented-perfect-absence","newEntry":"confulcio, –, confultum (4ª)","authority":"Gaffiot 1934, confulcio, fultum; Collatinus original declaration; Lewis & Short, confultus","reference":"https://fr.wikisource.org/wiki/Page:Gaffiot_-_Dictionnaire_illustr%C3%A9_Latin-Fran%C3%A7ais.djvu/397","note":"Gaffiot registra confultum (Lucr. 2,98); Lewis & Short da confultus como adjetivo/participio. Se conserva la parte original, sin reconstruir un perfecto de fulcio ni inventar confulciavi."},
 "6337":{"id":"LC-LA-0041","lemma":"denseo","sourceKey":"denseo","model":"moneo","grammar":"es, ere, - ,etum","oldEntry":"denseo, denseavi, densetum (2ª)","oldPerfect":"denseavi","oldStem":"denseav","ordinal":null,"kind":"grammatical-tradition-parts","newEntry":"denseo, densi, densetum (2ª)","additionalPerfect":"densi","requiresConfirmation":true,"authority":"Georges, denseo: Charisius 262.4; Gaffiot 2016 and Lewis & Short, denso/denseo","reference":"https://logeion.org/denseo","note":"Georges atribuye densi a Carisio, sin cita literaria; Gaffiot no da perfecto y Lewis & Short indica no perf. Se ofrece esa parte gramatical como propuesta, no una conjugación certificada; se distingue denso, densavi, densatum."},
 "6358":{"id":"LC-LA-0042","lemma":"depango","sourceKey":"depango","model":"lego","grammar":"is, ere, -, pactum","oldEntry":"depango, depangavi, depactum (3ª)","oldPerfect":"depangavi","oldStem":"depangav","ordinal":null,"kind":"documented-perfect-absence","newEntry":"depango, –, depactum (3ª)","incomplete":true,"requiresConfirmation":true,"authority":"Gaffiot 2016, Lewis & Short, Georges, depango; OLD-attributed secondary index lists depegi","reference":"https://logeion.org/depango","note":"Gaffiot, Georges y Lewis & Short no recogen el perfecto. Un índice secundario atribuye depegi al OLD; requiere verificación en la entrada original. Se elimina depangavi del análisis efectivo, sin afirmar ausencia absoluta ni insertar depegi automáticamente."},
 "6522":{"id":"LC-LA-0043","lemma":"detendo","sourceKey":"detendo","model":"lego","grammar":"is, ere, -, tensum","oldEntry":"detendo, detendavi, detensum (3ª)","oldPerfect":"detendavi","oldStem":"detendav","ordinal":null,"kind":"source-conflict-parts","newEntry":"detendo, detendi, detensum (3ª)","additionalPerfect":"detendi","requiresConfirmation":true,"authority":"Kirsch, Cornucopiae, detendo; Gaffiot 1934, detendo (tensum; no printed perfect)","reference":"https://mateo.uni-mannheim.de/camenaref/kirsch/kirsch1/p1/Kirsch_cornucopiae_p1_220_despvo.html","note":"El diccionario histórico de Kirsch da detendi; Gaffiot no enuncia el perfecto. Se mantiene la forma únicamente como propuesta lexicográfica, sin generar su paradigma."},
 "6964":{"id":"LC-LA-0044","lemma":"divendo","sourceKey":"diuendo","model":"lego","grammar":"is, ere, -, uenditum","oldEntry":"divendo, divendavi, divenditum (3ª)","oldPerfect":"divendavi","oldStem":"divendav","ordinal":null,"kind":"source-conflict-parts","newEntry":"divendo, divendidi, divenditum (3ª)","additionalPerfect":"divendidi","requiresConfirmation":true,"authority":"Georges, divendo (vendidi); Gaffiot 2016 and Lewis & Short, divendo","reference":"https://logeion.org/divendo","note":"Georges da el perfecto entre paréntesis; Gaffiot lo omite y Lewis & Short indica no perf. Se ofrece la variante como candidato y se conserva el supino nativo."},
 "65585":{"id":"LC-LA-0045","lemma":"nigrefacio","sourceKey":"nigrefacio","model":"facio","grammar":"is, ere, feci, factum","oldEntry":"nigrefacio, nigrefaciavi (mx.)","oldPerfect":"nigrefaciavi","oldStem":"nigrefaciav","ordinal":null,"kind":"historical-lexicon-parts","newEntry":"nigrefacio, nigrefeci, nigrefactum (mx.)","additionalPerfect":"nigrefeci","supine":"nigrefactum","requiresConfirmation":true,"authority":"Estienne/Gesner, Thesaurus, nigrefacio (feci, factum); original Collatinus notation","reference":"https://mateo.uni-mannheim.de/camenaref/gesner/gesner1/v3/Estienne-Gesner_thesaurus_3-n-o.html","note":"La tradición lexicográfica documenta las partes, pero no se ha verificado un paradigma literario antiguo completo. Se añaden las partes aisladas y se conserva la identidad exacta."},
 "48050":{"id":"LC-LA-0017","lemma":"commando","sourceKey":"commando","model":"lego","grammar":"no perf., sum, ĕre","oldEntry":"commando, commansus sum (3ª)","ordinal":14239,"oldStem":"commandav","oldPerfect":"commandavi","newEntry":"commando, –, commansum (3ª)","authority":"Lewis & Short: explicit no perf. and supine suffix sum; original Collatinus declaration and generated-only perfect","reference":"https://logeion.org/commando","kind":"documented-perfect-absence","note":"La fuente declara no perf.; el supuesto perfecto del modelo carece de respaldo en el cotejo. El supino se conserva. No se afirma la inexistencia absoluta de testimonios."},
 "70649":{"id":"LC-LA-0018","lemma":"praerado","sourceKey":"praerado","model":"lego","grammar":"no perf., sum, 3","oldEntry":"praerado, praerasus sum (3ª)","ordinal":52541,"oldStem":"praeradav","oldPerfect":"praeradavi","newEntry":"praerado, –, praerasum (3ª)","authority":"Lewis & Short: explicit no perf. and supine suffix sum; original Collatinus declaration and generated-only perfect","reference":"https://thrax.mpiwg-berlin.mpg.de/mpiwg-mpdl-cms-web/lt/GetDictionaryEntries?language=lat&outputFormat=html&query=a%2A&resultPageNumber=788","kind":"documented-perfect-absence","note":"La fuente declara no perf.; el supuesto perfecto del modelo carece de respaldo en el cotejo. El supino se conserva. No se afirma la inexistencia absoluta de testimonios."},
 "71602":{"id":"LC-LA-0019","lemma":"prospergo","sourceKey":"prospergo","model":"lego","grammar":"no perf., sum, 3","oldEntry":"prospergo, prospersus sum (3ª)","ordinal":null,"oldStem":"prospergav","oldPerfect":"prospergavi","newEntry":"prospergo, –, prospersum (3ª)","authority":"Lewis & Short: explicit no perf. and supine suffix sum; original Collatinus declaration and generated-only perfect","reference":"https://logeion.org/prospergo","kind":"documented-perfect-absence","note":"La fuente declara no perf.; el supuesto perfecto del modelo carece de respaldo en el cotejo. El supino se conserva. No se afirma la inexistencia absoluta de testimonios."},
 "71711":{"id":"LC-LA-0020","lemma":"proverto","sourceKey":"prouerto","model":"lego","grammar":"no perf., sum, 3","oldEntry":"proverto, proversus sum (3ª)","ordinal":54141,"oldStem":"provertav","oldPerfect":"provertavi","newEntry":"proverto, –, proversum (3ª)","authority":"Lewis & Short: explicit no perf. and supine suffix sum; original Collatinus declaration and generated-only perfect","reference":"https://atlas.perseus.tufts.edu/dictionaries/entry/urn:cite2:scaife-viewer:dictionary-entries.atlas_v1:lat.ls.perseus-eng2-n39201/","kind":"documented-perfect-absence","note":"La fuente declara no perf.; el supuesto perfecto del modelo carece de respaldo en el cotejo. El supino se conserva. No se afirma la inexistencia absoluta de testimonios."},
 "71728":{"id":"LC-LA-0021","lemma":"provorto","sourceKey":"prouorto","model":"lego","grammar":"no perf., sum, 3","oldEntry":"provorto, provorsus sum (3ª)","ordinal":null,"oldStem":"provortav","oldPerfect":"provortavi","newEntry":"provorto, –, provorsum (3ª)","authority":"Lewis & Short: explicit no perf. and supine suffix sum; original Collatinus declaration and generated-only perfect","reference":"https://atlas.perseus.tufts.edu/dictionaries/entry/urn:cite2:scaife-viewer:dictionary-entries.atlas_v1:lat.ls.perseus-eng2-n39201/","kind":"documented-perfect-absence","note":"La fuente declara no perf.; el supuesto perfecto del modelo carece de respaldo en el cotejo. El supino se conserva. No se afirma la inexistencia absoluta de testimonios."},
 "72852":{"id":"LC-LA-0022","lemma":"redaccendo","sourceKey":"redaccendo","model":"lego","grammar":"no perf., sum, 3","oldEntry":"redaccendo, redaccensus sum (3ª)","ordinal":56081,"oldStem":"redaccendav","oldPerfect":"redaccendavi","newEntry":"redaccendo, –, redaccensum (3ª)","authority":"Lewis & Short: explicit no perf. and supine suffix sum; original Collatinus declaration and generated-only perfect","reference":"https://logeion.org/redaccendo","kind":"documented-perfect-absence","note":"La fuente declara no perf.; el supuesto perfecto del modelo carece de respaldo en el cotejo. El supino se conserva. No se afirma la inexistencia absoluta de testimonios."},
 "77011":{"id":"LC-LA-0023","lemma":"subinvideo","sourceKey":"subinuideo","model":"moneo","grammar":"no perf., sum, 2","oldEntry":"subinvideo, subinvisus sum (2ª)","ordinal":63442,"oldStem":"subinvideav","oldPerfect":"subinvideavi","newEntry":"subinvideo, –, subinvisum (2ª)","authority":"Lewis & Short: explicit no perf. and supine suffix sum; original Collatinus declaration and generated-only perfect","reference":"https://www.alatius.com/ls/index.php?l=subinvideo","kind":"documented-perfect-absence","note":"La fuente declara no perf.; el supuesto perfecto del modelo carece de respaldo en el cotejo. El supino se conserva. No se afirma la inexistencia absoluta de testimonios."},
 "72657":{"id":"LC-LA-0024","lemma":"raucio","sourceKey":"raucio","model":"audio","grammar":"no perf., sum, 4, intr.","oldEntry":"raucio, rausus sum (4ª)","ordinal":55778,"oldPerfect":"rausi","newEntry":"raucio, rausi, rausum (4ª)","authority":"Gaffiot 2016 and Georges; explicit native radical versus Lewis & Short no perf.","reference":"https://logeion.org/raucio","kind":"source-conflict-format","requiresConfirmation":true,"note":"Gaffiot y Georges recogen rausi; Prisciano documenta el paradigma. Lewis & Short declara no perf. Se conserva la forma explícita y se solicita confirmación docente."},
 "73088":{"id":"LC-LA-0025","lemma":"relido","sourceKey":"relido","model":"lego","grammar":"no perf., sum, 3","oldEntry":"relido, relisus sum (3ª)","ordinal":56453,"oldPerfect":"relisi","newEntry":"relido, relisi, relisum (3ª)","authority":"Gaffiot 2016 and Georges; explicit native radical versus Lewis & Short no perf.","reference":"https://logeion.org/relido","kind":"source-conflict-format","requiresConfirmation":true,"note":"Gaffiot y Georges recogen relisi; Lewis & Short declara no perf. Se conserva la forma explícita del motor y se solicita confirmación docente."},
 "4100":{"id":"LC-LA-0026","lemma":"circumlino","sourceKey":"circumlino","model":"lego","grammar":"is, ere, lininisti, linistum","oldEntry":"circumlino, circumlinisti, circumlitum (3ª)","ordinal":null,"oldStem":"circumlinist","oldPerfect":"circumlinisti","newEntry":"circumlino, –, circumlitum (3ª)","authority":"Lewis & Short, circumlino; Vulgate Ezekiel 23.40; Gaffiot 1934, circumlino","reference":"https://atlas.perseus.tufts.edu/dictionaries/entry/urn:cite2:scaife-viewer:dictionary-entries.atlas_v1:lat.ls.perseus-eng2-n8231/","kind":"attested-second-person-only","incomplete":true,"requiresConfirmation":true,"attestedSecondPerson":"circumlinisti","note":"Circumlinisti se documenta como 2ª persona singular del perfecto (Vulgata, Ez 23,40). No hay perfecto de 1ª persona confirmado en las fuentes cotejadas; no se genera un paradigma a partir de circumlinist-. Se conserva circumlitum."},
 "7399":{"id":"LC-LA-0027","lemma":"elavo","sourceKey":"elauo","model":"amo","grammar":"as, are, lāvi, lautum (lōtum)","oldEntry":"elavo, elavavi, elautum / elotum (1ª)","ordinal":23111,"oldStem":"elavav","newStem":"elav","oldPerfect":"elavavi","newEntry":"elavo, elavi, elautum / elotum (1ª)","authority":"Gaffiot 2016; Lewis & Short; Georges; Plautus Asin. 135 and Rud. 1307","reference":"https://logeion.org/elavo","kind":"perfect-stem"},
 "16928":{"id":"LC-LA-0028","lemma":"piso","sourceKey":"piso4","model":"lego","grammar":"is, ere, pinsi (pinsŭi), pinsum (pinsĭtum, pistum)","oldEntry":"piso, pinsi, pinsum (3ª)","ordinal":null,"oldStem":"pinst","newStem":"pist","oldSupine":"pinstum","newEntry":"piso, pinsi / pinsui, pinsum / pinsitum / pistum (3ª)","authority":"Lewis & Short, pinso/piso (3); Georges 1 pinso; Gaffiot 2016 2 pinso","reference":"https://logeion.org/pinso","kind":"malformed-radical","note":"Solo se enmienda la identidad piso4 de 3ª conjugación; las variantes pinsi/pinsui, pinsum/pinsitum se conservan. No se fusiona con el verbo de 1ª conjugación."},
 "8085":{"id":"LC-LA-0029","lemma":"expando","sourceKey":"expando","model":"lego","grammar":"is, ere, pandi, pansum (passum)","oldEntry":"expando, expandi, expansum (3ª)","ordinal":25472,"oldPerfect":"expandi","supine":"expassum","newEntry":"expando, expandi, expansum / expassum (3ª)","authority":"Lewis & Short, expando; Caecilius apud Gellius 15.15.2 (expassum)","reference":"https://logeion.org/expando","kind":"attested-variant-supplement","note":"Expassum se documenta en Cecilio citado por Gelio; no se genera su familia participial completa."},
 "13728":{"id":"LC-LA-0030","lemma":"mingo","sourceKey":"mingo","model":"lego","grammar":"is, ere, minxi, minctum (mictum)","oldEntry":"mingo, minxi, minctum (3ª)","ordinal":41337,"oldPerfect":"minxi","supine":"mictum","newEntry":"mingo, minxi, minctum / mictum (3ª)","authority":"Gaffiot 2016; Lewis & Short; Horace Sat. 1.8.38 (mictum)","reference":"https://logeion.org/mingo","kind":"attested-variant-supplement","note":"Supino mictum atestiguado; se conserva minctum. No se genera un paradigma participial nuevo."},
 "17862":{"id":"LC-LA-0031","lemma":"procurro","sourceKey":"procurro","model":"lego","grammar":"is, ere, curri (cucurri), cursum","oldEntry":"procurro, procurri, procursum (3ª)","ordinal":53319,"oldPerfect":"procurri","additionalPerfect":"procucurri","newEntry":"procurro, procurri / procucurri, procursum (3ª)","authority":"Gaffiot 2016; Lewis & Short; Livy 25.11 (procucurrissent)","reference":"https://logeion.org/procurro","kind":"attested-variant-supplement","note":"Se añade la variante del perfecto impresa sin fabricar un nuevo paradigma."},
 "6446":{"id":"LC-LA-0032","lemma":"descisco","sourceKey":"descisco","model":"lego","grammar":"is, ere, sciui (ii), scitum","oldEntry":"descisco, descivi, descitum (3ª)","ordinal":20011,"oldPerfect":"descivi","additionalPerfect":"descii","newEntry":"descisco, descivi / descii, descitum (3ª)","authority":"Gaffiot 1934 and Lewis & Short, descisco (both perfect variants)","reference":"https://atlas.perseus.tufts.edu/dictionaries/entry/urn:cite2:scaife-viewer:dictionary-entries.atlas_v1:lat.ls.perseus-eng2-n13335/","kind":"attested-variant-supplement","note":"Se conserva descivi y se incorpora la variante descii documentada en el enunciado."},
 "19110":{"id":"LC-LA-0033","lemma":"rescisco","sourceKey":"rescisco","model":"lego","grammar":"is, ere, īvi (ii), ītum","oldEntry":"rescisco, rescivi, rescitum (3ª)","ordinal":56872,"oldPerfect":"rescivi","additionalPerfect":"rescii","newEntry":"rescisco, rescivi / rescii, rescitum (3ª)","authority":"Lewis & Short, rescisco (two perfect variants); Nepos Dat. 2.4 (resciit); Gaffiot distinguishes rescio","reference":"https://www.alatius.com/ls/index.php?l=resciscet","kind":"attested-variant-supplement","requiresConfirmation":true,"note":"Lewis & Short y la declaración de Collatinus admiten ambas variantes; Gaffiot separa rescio. Se mantiene la identidad y se pide confirmación del uso."},
 "17521":{"id":"LC-LA-0034","lemma":"praemordeo","sourceKey":"praemordeo","model":"moneo","grammar":"es, ere, morsi (mordi), morsum","oldEntry":"praemordeo, praemorsi, praemorsum (2ª)","ordinal":52411,"oldPerfect":"praemorsi","additionalPerfect":"praemordi","newEntry":"praemordeo, praemorsi / praemordi, praemorsum (2ª)","authority":"Lewis & Short, praemordeo; Priscian, Gramm. II 482.2","reference":"https://atlas.perseus.tufts.edu/dictionaries/entry/urn:cite2:scaife-viewer:dictionary-entries.atlas_v1:lat.ls.perseus-eng2-n37772/","kind":"attested-variant-supplement","note":"Prisciano documenta praemordi; no se inventa una familia adicional."},
 "4256":{"id":"LC-LA-0012","lemma":"claudo","sourceKey":"claudo2","model":"lego","grammar":"is, ere, clausi, clausum, intr.","oldStem":"claudav","oldPerfect":"claudavi","oldEntry":"claudo, claudavi, clausum (3ª)","newEntry":"claudo, –, clausum (3ª)","ordinal":13129,"authority":"Lewis & Short, claudeo/claudo (no perf.); native intransitive gloss; Gaffiot 2016, claudo 2","reference":"https://www.alatius.com/ls/index.php?l=clausi","kind":"documented-perfect-absence","incomplete":true,"note":"Identidad 4256 (claudo2), ‘cojear, renquear; vacilar’: Lewis & Short no documenta perfecto y da el sufijo del supino -sum. Se excluye claudavi, generado por el modelo; se conserva clausum del original. No se transfiere clausi de claudo 4257. Revisión docente de la discrepancia con la declaración original."},
 "15956":{"id":"LC-LA-0013","lemma":"pavefacio","sourceKey":"pauefacio","model":"facio","grammar":"is, ere, feci, factum","oldStem":"pavefaciav","newStem":"pavefec","oldPerfect":"pavefaciavi","oldEntry":"pavefacio, pavefaciavi, pavefactum (mx.)","newEntry":"pavefacio, pavefeci, pavefactum (mx.)","ordinal":47864,"authority":"Lewis & Short, pavefacio; Augustine, Quaest. in Hept. 7.27 (pavefecit); native feci, factum","reference":"https://www.alatius.com/ls/index.php?l=pavefacio","kind":"perfect-stem"},
 "72110":{"id":"LC-LA-0014","lemma":"putisco","sourceKey":"putisco","model":"lego","grammar":"pūtŭi, 3, intr.","oldStem":"putiscav","newStem":"putu","oldPerfect":"putiscavi","oldEntry":"putisco, putiscavi (3ª)","newEntry":"putisco, putui (3ª)","ordinal":54775,"authority":"Lewis & Short, putesco/putisco; Horace Sat. 2.4.66 (putuit); native pūtŭi","reference":"https://www.alatius.com/ls/index.php?l=putuit","kind":"perfect-stem","incomplete":true,"note":"Perfecto putui documentado; no se reconstruye un supino ausente."},
 "73622":{"id":"LC-LA-0015","lemma":"revivesco","sourceKey":"reuiuesco","model":"lego","grammar":"vixi, 3, intr.","oldStem":"revivescav","newStem":"revix","oldPerfect":"revivescavi","oldEntry":"revivesco, revivescavi (3ª)","newEntry":"revivesco, revixi (3ª)","ordinal":57246,"authority":"Lewis & Short, revivisco/revivesco; Cicero Att. 6.2.4 (revixerunt), Livy 26.41.25 (revixisse); native vixi","reference":"https://cld.bbaw.de/lemma/lat/revivisco","kind":"perfect-stem","incomplete":true,"note":"Perfecto revixi documentado; se conserva la variante gráfica de esta identidad y no se reconstruye un supino ausente."},
 "80994":{"id":"LC-LA-0016","lemma":"vivisco","sourceKey":"uiuisco","model":"lego","grammar":"vixi, 3, intr.","oldStem":"viviscav","newStem":"vix","oldPerfect":"viviscavi","oldEntry":"vivisco, viviscavi (3ª)","newEntry":"vivisco, vixi (3ª)","ordinal":71580,"authority":"Lewis & Short, vivesco/vivisco; Columella Arb. 16.2 (vixerit); native vixi","reference":"https://www.alatius.com/ls/index.php?l=vivescit","kind":"perfect-stem","incomplete":true,"note":"Perfecto vixi documentado; no se fusiona con vivo ni se reconstruye un supino ausente."},
 '21239':{id:'LC-LA-0006',lemma:'subjicio',model:'capio',grammar:'is, ere, ieci, iectum',oldStem:'subjiciav',newStem:'subjec',oldPerfect:'subjiciavi',oldEntry:'subjicio, subjiciavi (mx.)',newEntry:'subjicio, subjeci, subjectum (mx.)',supine:'subjectum',ordinal:63470,authority:'Gaffiot 2016; Lewis & Short, subicio',reference:'https://alatius.com/ls/index.php?l=subjectos',kind:'perfect-stem'},
 '4847':{id:'LC-LA-0007',lemma:'concustodio',model:'audio',grammar:'is, ire, iui, itum',oldStem:'concustodi(',newStem:'concustodit',oldSupine:'concustodi(um',oldEntry:'concustodio, concustodivi, concustodi(um (4ª)',newEntry:'concustodio, concustodivi, concustoditum (4ª)',ordinal:15127,authority:'Gaffiot 2016, concustodio',reference:'https://github.com/Gaffiot/digital-gaffiot-json/tree/f88dc7480d44e6f3713e46770ef2c473fee77694',kind:'malformed-radical'},
 '81890':{id:'LC-LA-0009',lemma:'prendo',anchorQuery:'prendidi',model:'lego',grammar:'is, ere, i, prensum',oldPerfect:'prendidi',oldEntry:'prendo, prendidi (3ª)',newEntry:'prendo, prendi / prendidi, prensum (3ª)',supine:'prensum',additionalPerfect:'prendi',ordinal:52992,authority:'Gaffiot 2016, prendo → prehendo; Lewis & Short, prehendo',reference:'https://www.gaffiot.org/77317',kind:'attested-variant-supplement'},
 '19710':{id:'LC-LA-0010',lemma:'sapio',model:'capio',grammar:'is, ere, ii',oldStem:'sapiav',newStem:'sapiv',oldPerfect:'sapiavi',oldEntry:'sapio, sapiavi (mx.)',newEntry:'sapio, sapii / sapivi / sapui (mx.)',additionalPerfects:['sapii','sapui'],incomplete:true,note:'Gaffiot documenta sapii, sapivi y sapui (este último tardío). No se inventa un supino.',ordinal:58712,authority:'Gaffiot 2016, sapio; Lewis & Short, sapio',reference:'https://www.gaffiot.org/83046',kind:'perfect-stem'},
 '18528':{id:'LC-LA-0011',lemma:'quatio',model:'capio',grammar:'is, ere, -, quassum',oldStem:'quatiav',oldPerfect:'quatiavi',oldEntry:'quatio, quatiavi, quassum (mx.)',newEntry:'quatio, –, quassum (mx.)',note:'El perfecto activo no se usa en latín clásico (Lewis & Short, quatio); se conserva quassum.',ordinal:55223,authority:'Lewis & Short, quatio (no perf.); declaración original de Collatinus',reference:'https://atlas.perseus.tufts.edu/dictionaries/entry/urn:cite2:scaife-viewer:dictionary-entries.atlas_v1:lat.ls.perseus-eng2-n40053/',kind:'documented-perfect-absence'},
 '1204':{id:'LC-LA-0008',lemma:'ambigo',model:'lego',grammar:'is, ere, igi, actum',oldStem:'ambigav',oldPerfect:'ambigavi',oldEntry:'ambigo, ambigavi (3ª)',newEntry:'ambigo (3ª)',ordinal:3538,authority:'Gaffiot 2016; Lewis & Short, ambigo (perfect not used)',reference:'https://alatius.com/ls/index.php?l=ambigis',kind:'unsupported-classical-perfect'}
});
const foldPrincipal=s=>latinForm(s).replaceAll('j','i').replaceAll('v','u').replaceAll('æ','ae').replaceAll('œ','oe');
const principalKey=(id,lemma,model)=>Object.hasOwn(principalErrata,String(id))&&foldPrincipal(lemma)===foldPrincipal(principalErrata[String(id)].lemma)&&model===principalErrata[String(id)].model?principalErrata[String(id)]:null;
function principalOriginal(p){
 if(p?.source!=='Collatinus'||p.partOfSpeech!=='v'||p.certified!==false||p.selected!==null)return null;
 const spec=principalKey(p.sourceId,dictionaryLemma(p.rawLemma,'la'),p.model);
 return spec&&foldPrincipal(p.sourceKey)===foldPrincipal(spec.sourceKey??spec.lemma)&&p.rawGrammar===spec.grammar?spec:null;
}
function principalCandidate(c,{verifiedPrendo=false}={}){
 if(c?.source!=='Collatinus'||c.lemmaStatus!=='engine-attested'||!c.gloss||String(c.gloss.sourceId)!==c.sourceId)return null;
 const spec=principalKey(c.sourceId,c.lemma,c.gloss.model);
 if(!spec||foldPrincipal(dictionaryLemma(c.gloss.head,'la'))!==foldPrincipal(spec.lemma)||foldPrincipal(c.gloss.sourceKey)!==foldPrincipal(spec.sourceKey??spec.lemma))return null;
 // Only this observed native identity has an empty POS on the query path.
 // Its verb status must already have been independently verified by the paradigm.
 return c.posRaw==='v'||(verifiedPrendo&&c.sourceId==='81890'&&c.posRaw==='')?spec:null;
}
function isAttestedPrendoAnchor(c){
 return c.sourceId==='81890'&&c.posRaw===''&&Array.isArray(c.readings)&&c.readings.some(r=>latinForm(r.surface)==='prendidi'&&r.sourceTagId===139&&r.sourceTag==='perfect indicative active 1st singular'&&!r.enclitic&&!r.editorialCorrection);
}
function principalProof(spec,kind,reading=null){
 return {id:spec.id,kind,authority:spec.authority,reference:spec.reference,...(Number.isInteger(spec.ordinal)?{dictionaryRevision:'git:3d83c5cb082d1d3ee64c32a939857f784461d336',dictionaryOrdinal:spec.ordinal}:{}),rawGrammar:spec.grammar,...(spec.requiresConfirmation?{requiresConfirmation:true}:{}),
  ...(reading?{originalSurface:reading.surface,originalSourceTagId:reading.sourceTagId,originalSourceTag:reading.sourceTag}:{}),nativeReading:false};
}
function activePerfectReading(r){
 return typeof r.sourceTag==='string'&&/^(?:perfect|pluperfect|future perfect) (?:indicative|subjunctive|infinitive) active(?:\s|$)/u.test(r.sourceTag);
}
function wrongPrincipalReading(spec,r){
 return !!spec&&typeof spec.oldStem==='string'&&!r.editorialCorrection&&typeof r.surface==='string'&&Number.isInteger(r.sourceTagId)&&typeof r.sourceTag==='string'&&latinForm(r.surface).startsWith(spec.oldStem)&&
  (spec.kind==='malformed-radical'||activePerfectReading(r));
}
// An attested finite second-person form is NOT a first principal part.
function attestedSecondPerson(spec,r){
 if(!spec.attestedSecondPerson||r.sourceTagId!==139||r.sourceTag!=='perfect indicative active 1st singular'||latinForm(r.surface)!==spec.attestedSecondPerson||r.enclitic||r.editorialCorrection)return null;
 const label='perfecto de indicativo activo, 2ª pers. singular';
 return {...r,...parseMorphology(label),raw:r.raw,sourceTagId:null,sourceTag:null,effectiveMorphology:label,effectiveSlot:'attested-perfect-second-person',
  originalReading:structuredClone(r),editorialCorrection:principalProof(spec,'reclassify-attested-second-person',r),evidence:'editorial-correction',certified:false};
}
const additionalPrincipalPerfects=spec=>spec.additionalPerfects??(spec.additionalPerfect?[spec.additionalPerfect]:[]);
const additionalPrincipalSupines=spec=>spec.additionalSupines??(spec.supine?[spec.supine]:[]);
function explicitPrincipalPart(spec,slot,explicitSurface=null){
 const surface=explicitSurface??(slot==='supine'?spec.supine:spec.additionalPerfect),label=slot==='supine'?'supino en -um':'perfecto de indicativo activo, 1ª pers. singular';
 const r=reading(label,surface,null,'',null,null,'la');
 return {...r,effectiveMorphology:label,effectiveSlot:slot,editorialCorrection:principalProof(spec,'supplement-printed-principal-part'),evidence:'editorial-supplement',certified:false};
}
function projectPrincipalRows(original,rows){
 const spec=principalOriginal(original),excluded=[];
 if(!spec)return {rows,excluded};
 // Require the precise previously observed slot before altering ANY row.
 const old=rows.find(r=>spec.oldPerfect?latinForm(r.surface)===spec.oldPerfect&&r.sourceTagId===139&&r.sourceTag==='perfect indicative active 1st singular':
  latinForm(r.surface)===spec.oldSupine&&r.sourceTagId===265&&r.sourceTag==='supine in -um');
 if(!old)return {rows,excluded};
 const next=[];
 for(const r of rows){
  if(!wrongPrincipalReading(spec,r)){next.push(r);continue;}
  if(!spec.newStem){excluded.push({...r,editorialCorrection:principalProof(spec,'exclude-unsupported-classical-form',r),effectiveMorphology:'Forma generada sin respaldo documental',originalReading:structuredClone(r),certified:false});
   const attested=attestedSecondPerson(spec,r);if(attested)next.push(attested);continue;}
  const surface=spec.newStem+latinForm(r.surface).slice(spec.oldStem.length);
  if(!/^\p{Script=Latin}[\p{Script=Latin}\p{M}]*$/u.test(surface)){next.push(r);continue;}
  next.push({...r,surface,editorialCorrection:principalProof(spec,'replace-incorrect-radical',r),effectiveMorphology:r.raw||r.sourceTag,
   originalReading:structuredClone(r),evidence:'editorial-correction',certified:false});
 }
 for(const form of additionalPrincipalSupines(spec))if(!next.some(r=>foldPrincipal(r.surface)===foldPrincipal(form)&&(r.sourceTagId===265||r.effectiveSlot==='supine')))next.push(explicitPrincipalPart(spec,'supine',form));
 for(const form of additionalPrincipalPerfects(spec))if(!next.some(r=>foldPrincipal(r.surface)===foldPrincipal(form)&&(r.sourceTagId===139||r.effectiveSlot==='perfect')))next.push(explicitPrincipalPart(spec,'perfect',form));
 return {rows:next,excluded};
}
export function correctEditorialSchoolCitation(original){
 const spec=principalOriginal(original);
 if(!spec||original.citation?.entry!==spec.oldEntry)return original;
 const complete=spec.kind!=='unsupported-classical-perfect'&&!spec.incomplete;
 return {...original,status:complete?'candidate':'incomplete',citation:{...original.citation,entry:spec.newEntry,complete},
  originalCitation:structuredClone(original.citation),editorialCorrection:principalProof(spec,spec.kind==='unsupported-classical-perfect'||spec.kind==='documented-perfect-absence'?'exclude-unsupported-classical-perfect':'replace-incorrect-school-citation'),selected:null,certified:false,
  ...(spec.requiresConfirmation?{requiresConfirmation:true}:{}),
  ...(spec.note?{note:spec.note}:!complete?{note:'El perfecto generado no tiene respaldo clásico; las partes ausentes no se reconstruyen.'}:spec.kind==='attested-variant-supplement'?{note:'Prendidi es una variante tardía documentada (Vulgata, Jn 21, 10); se conserva junto a prendi.'}:{})};
}
// Only a narrow prefix of the two independently reviewed corrected families
// can cause an extra lookup. Every returned form still requires the complete
// matching original paradigm and native identity anchor.
export function principalSupplementRequests(language,query){
 if(language!=='la')return [];
 const q=foldPrincipal(query);
 return Object.entries(principalErrata).filter(([,s])=>q!==foldPrincipal(s.anchorQuery??s.lemma)&&(s.newStem&&q.startsWith(foldPrincipal(s.newStem))||additionalPrincipalSupines(s).some(p=>q===foldPrincipal(p))||additionalPrincipalPerfects(s).some(p=>q===foldPrincipal(p)))).map(([sourceId,s])=>({sourceId,lemma:s.lemma,...(s.anchorQuery?{anchorQuery:s.anchorQuery}:{})}));
}
export function supplementPrincipalReadings(query,candidates,original,anchorCandidates){
 const spec=principalOriginal(original);
 if(!spec||(!spec.newStem&&!additionalPrincipalSupines(spec).length&&!additionalPrincipalPerfects(spec).length)||!Array.isArray(anchorCandidates))return candidates;
 const anchor=anchorCandidates.find(c=>c.sourceId===String(original.sourceId)&&principalCandidate(c,{verifiedPrendo:isAttestedPrendoAnchor(c)})===spec);
 if(!anchor)return candidates;
 const projected=projectEffectiveParadigm(original);
 const rows=projected.readings.filter(r=>r.editorialCorrection?.id===spec.id&&foldPrincipal(r.surface)===foldPrincipal(query));
 if(!rows.length)return candidates;
 const i=candidates.findIndex(c=>c.sourceId===anchor.sourceId&&principalCandidate(c,{verifiedPrendo:isAttestedPrendoAnchor(anchor)})===spec),current=i<0?[]:candidates[i].readings;
 const seen=new Set(current.map(c=>JSON.stringify([c.sourceTagId,c.sourceTag,c.effectiveSlot??null,foldPrincipal(c.surface)])));
 const extra=rows.filter(r=>{const key=JSON.stringify([r.sourceTagId,r.sourceTag,r.effectiveSlot??null,foldPrincipal(r.surface)]);if(seen.has(key))return false;seen.add(key);return true;});
 if(!extra.length)return candidates;
 const c=i<0?{...structuredClone(anchor),id:'Collatinus:'+anchor.sourceId+':'+candidates.length,readings:extra}:{...candidates[i],readings:[...current,...extra]};
 return i<0?[...candidates,c]:candidates.map((r,j)=>i===j?c:r);
}
function excludeWrongPrincipalAnalyses(candidates){
 const active=[],excluded=[];
 for(const c of candidates){
  const spec=principalCandidate(c);
  if(!spec){active.push(c);continue;}
  const readings=c.readings.filter(r=>!wrongPrincipalReading(spec,r));
  if(readings.length===c.readings.length){active.push(c);continue;}
  for(const r of c.readings){const attested=attestedSecondPerson(spec,r);if(attested)readings.push(attested);}
  const rejected=c.readings.filter(r=>wrongPrincipalReading(spec,r)).map(r=>({...r,editorialCorrection:principalProof(spec,'exclude-incorrect-original-form',r),effectiveMorphology:'Lectura original excluida por enmienda'}));
  excluded.push({...c,readings:rejected});
  if(readings.length)active.push({...c,readings});
 }
 return {active,excluded};
}
