// Local reverse search; only existing source glosses, reviewed local translations
// and effective teacher corrections. No dictionary bulk translation or network.
import {listCorrections,emptyJournal,correctionKey} from '../corrections/journal.mjs';
import {projectTeacherLexicon} from '../corrections/teacher-lexicon.mjs';
import {pinnedCandidateIdentity,pinnedDictionaryIdentity,parseSenseReference,resolveSenseReference,openPinnedGeneradorCatalogue} from '../corrections/migration-identities.mjs';
import {createLatinPhraseology} from '../phraseology/lexicon-phraseology.mjs';
import {createGreekPhraseology} from '../phraseology/greek-phraseology.mjs';
import {createGreekOnomastics} from '../phraseology/greek-onomastics.mjs';
import {latinSourceSpelling} from '../../lexicon-contract.mjs';
export const REVERSE_SCHEMA='lexicon-reverse-pilot/1';
const locales=['es','ca-valencia'],languages=['la','grc'],copy=v=>structuredClone(v);
const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
const text=(s,n)=>typeof s==='string'&&s.trim().length>0&&s.length<=n;
const cmp=(a,b)=>a<b?-1:a>b?1:0;
function normalize(value,{accentFold=false}={}){
 let s=value.normalize('NFC').toLowerCase().replace(/[’ʼ‘\u0060´]/gu,"'");
 // Keep ñ, ç, ü and the middle dot meaningful. Only stress accents are relaxed.
 if(accentFold)s=s.normalize('NFD').replace(/[\u0300\u0301\u0302]/gu,'').normalize('NFC');
 return s;
}
function tokens(value,options){
 return normalize(value,options).match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:[·'][\p{L}\p{N}][\p{L}\p{M}\p{N}]*)*/gu)??[];
}
const segments=value=>value.split(/[,;.!?¡¿:\n\r]+/u).map(s=>s.trim()).filter(Boolean);
const rec=(r,field,locale)=>({language:r.language,kind:r.kind,targetId:r.targetId,field,locale});
const key=(r,field,locale)=>correctionKey(rec(r,field,locale));
function baseRow({language,kind,targetId,headword,translations,provenance,review,details={}}){
 assert(languages.includes(language)&&['lemma','sense','phrase','name','teacher-entry'].includes(kind)&&text(targetId,4096)&&text(headword,1000)&&text(review,1000)&&provenance&&typeof provenance==='object','Invalid reverse lexical identity');
 assert(translations&&locales.every(l=>translations[l]===null||text(translations[l],4096)),'Invalid reverse gloss locale');
 return {language,kind,targetId,headword,translations:copy(translations),provenance:copy(provenance),review,details:copy(details)};
}
// Source-backed catalogue regeneration is qualified separately; consumers must
// pass local bytes, not a remote URL or an unverified array.
export async function buildReverseRows({collatinusCatalogueBytes=null,latinPhraseData=null,latinNameData=null,greekPhraseData=null,greekNameData=null,additional=[],reviewedSenses=[],loadGlosses=null,cryptoImpl=globalThis.crypto}={}){
 const rows=[];
 if(collatinusCatalogueBytes!==null){
  const c=await openPinnedGeneradorCatalogue(collatinusCatalogueBytes);
  for(const [fp,id,short,note,full] of c.rows()){
   const mapped=c.lookup(fp);if(!mapped)continue;
   const originalHead=JSON.parse(fp)[2],headword=latinSourceSpelling(originalHead);
   rows.push(baseRow({language:'la',kind:'lemma',targetId:mapped.targetId,headword,
    translations:{es:short,'ca-valencia':null},provenance:{type:'Collatinus',sourceId:id,fingerprint:fp,pin:c.pin.gitBlob,...(headword!==originalHead?{sourceOrthography:{id:'LC-ORTH-LA-0001',originalHead,normalizedHead:headword}}:{})},
    review:'source-declared-es',details:{sourceFull:full,sourceNote:note}}));
  }
 }
 if(latinPhraseData!==null||latinNameData!==null){
  assert(latinPhraseData!==null&&latinNameData!==null,'Supply both Latin catalogues');
  const engine=createLatinPhraseology({phraseData:latinPhraseData,nameData:latinNameData});
  for(const d of [latinPhraseData,latinNameData])for(const raw of d.entries){
   const e=engine.entry(raw.id);assert(e,'Unknown Latin phraseological ID');
   rows.push(baseRow({language:'la',kind:e.kind,targetId:e.identity,headword:e.headword,translations:{es:e.meaning,'ca-valencia':null},
    provenance:{type:'Latin phraseology',id:e.id,...e.provenance},review:e.review??'provisional',details:{lemma:e.lemma,category:e.category??null}}));
  }
 }
 if(greekPhraseData!==null){
  const g=createGreekPhraseology(greekPhraseData);
  for(const raw of greekPhraseData.entries){const e=g.entry(raw.id);
   rows.push(baseRow({language:'grc',kind:e.kind,targetId:e.identity,headword:e.lemma,
    translations:{es:e.translations?.es??e.meaning,'ca-valencia':e.translations?.['ca-valencia']??null},
    provenance:{type:'Greek phraseology',id:e.id,evidence:e.patterns.flatMap(p=>p.evidence)},
    review:e.review,details:{category:e.category??null}}));
  }
 }
 if(greekNameData!==null){
  const n=createGreekOnomastics(greekNameData);
  for(const raw of greekNameData.entries){const e=n.entry(raw.id);
   rows.push(baseRow({language:'grc',kind:'name',targetId:e.identity,headword:e.citation.headword,translations:e.translations,
    provenance:{type:'Greek onomastics',id:e.id},review:e.review,details:{lemma:e.lemma,category:e.category,note:e.note??null,referentUnresolved:true}}));
  }
 }
 assert(Array.isArray(additional)&&additional.length<=100000,'Invalid local registered targets');
 for(const a of additional){
  const mapped=pinnedCandidateIdentity(a?.targetId)??pinnedDictionaryIdentity(a?.targetId);
  assert(mapped&&a.language===mapped.language&&a.kind==='lemma'&&a.approved===true&&text(a.headword,1000),'Explicit pinned local target approval required');
  rows.push(baseRow({language:a.language,kind:'lemma',targetId:a.targetId,headword:a.headword,
   translations:a.translations??{es:null,'ca-valencia':null},provenance:{type:'local-registered',source:mapped.source},
   review:'explicit-local-target',details:{}}));
 }
 assert(Array.isArray(reviewedSenses)&&reviewedSenses.length<=10000,'Invalid reviewed local sense list');
 if(reviewedSenses.length)assert(typeof loadGlosses==='function','Local dictionary sense verifier required');
 for(const s of reviewedSenses){
  const ref=parseSenseReference(s?.senseRef);
  assert(ref&&s.approved===true&&text(s.headword,1000)&&s.translations,'Explicit reviewed source-sense translation required');
  const actual=await loadGlosses(ref.ordinal,{language:ref.language});
  const result=await resolveSenseReference(s.senseRef,actual,{cryptoImpl});
  assert(result.status==='verified','Reviewed sense no longer matches pinned source');
  rows.push(baseRow({language:ref.language,kind:'sense',targetId:s.senseRef,headword:s.headword,translations:s.translations,
   provenance:{type:'reviewed-local-sense',authority:ref.authority,ordinal:ref.ordinal,index:ref.index,reference:s.senseRef},
   review:'explicit-local-review',details:{}}));
 }
 const ids=new Set();
 for(const r of rows){const k=JSON.stringify([r.language,r.kind,r.targetId]);assert(!ids.has(k),'Duplicate reverse lexical identity; resolve explicitly');ids.add(k);}
 return rows;
}
function projection(rows,journal){
 const projections=new Map(listCorrections(journal).map(p=>[p.key,p])),mapped=new Set(),results=[];
 for(const raw of rows){
  const r=baseRow(raw),citationKey=key(r,'citation',null),citation=projections.get(citationKey);
  if(citation)mapped.add(citationKey);
  const headword=citation?.state==='active'?citation.value:r.headword;
  const glos={};
  for(const locale of locales){
   const k=key(r,'translation',locale),p=projections.get(k),original=r.translations[locale];
   if(p)mapped.add(k);
   const senseKey=key(r,'sensePreference',locale),sense=projections.get(senseKey);
   if(sense)mapped.add(senseKey);
   const state=p?.state??'absent';
   const alternatives=state==='conflict'?p.alternatives.filter(a=>a.operation==='set').map(a=>a.value):[];
   glos[locale]={original,effective:state==='active'?p.value:state==='conflict'?null:original,
    state,alternatives,hasDeletionAlternative:state==='conflict'&&p.alternatives.some(a=>a.operation==='delete'),
    preference:sense?.state==='active'?{reference:parseSenseReference(sense.value)?sense.value:null,requiresLocalResolution:true}:null,
    preferenceConflict:sense?.state==='conflict'};
  }
  results.push({...r,headword,originalHeadword:r.headword,citationState:citation?.state??'absent',glosses:glos});
 }
 const unmapped=[...projections.values()].filter(p=>!mapped.has(p.key));
 return {results,unmapped};
}
function matchSequence(words,q,mode){
 if(q.length>words.length)return 0;
 let best=0;
 for(let start=0;start+q.length<=words.length;start++){
  let exact=true,matched=true;
  for(let i=0;i<q.length;i++){
   if(words[start+i]===q[i])continue;
   exact=false;
   if(mode==='prefix'&&i===q.length-1&&words[start+i].startsWith(q[i]))continue;
   matched=false;break;
  }
  if(matched)best=Math.max(best,exact?(start===0&&q.length===words.length?3:2):1);
 }
 return best;
}
function prepareVariant({text:value,origin,originalOnly=false,teacher=false}){
 const parts=segments(value).map(s=>({exact:tokens(s),folded:tokens(s,{accentFold:true})})).filter(s=>s.exact.length);
 return {text:value,origin,originalOnly,teacher,parts};
}
function indexOf(rows,journal){
 const {results,unmapped}=projection(rows,journal);
 const entries=results.map(r=>{
  const variants={};
  for(const l of locales){
   const g=r.glosses[l],v=[];
   if(g.state==='active'){
    v.push(prepareVariant({text:g.effective,origin:'teacher',teacher:true}));
    if(g.original&&g.original!==g.effective)v.push(prepareVariant({text:g.original,origin:'original',originalOnly:true}));
   }else if(g.state==='conflict'){
    for(const a of g.alternatives)v.push(prepareVariant({text:a,origin:'conflict-alternative'}));
    if(g.original)v.push(prepareVariant({text:g.original,origin:'conflict-original'}));
   }else if(g.effective)v.push(prepareVariant({text:g.effective,origin:'source'}));
   variants[l]=v;
  }
  return {r,variants};
 });
 const postings=Object.fromEntries(locales.map(l=>[l,{exact:new Map(),folded:new Map()}]));
 for(let i=0;i<entries.length;i++)for(const l of locales)for(const v of entries[i].variants[l])for(const part of v.parts)for(const mode of ['exact','folded'])for(const word of new Set(part[mode])){
  const index=postings[l][mode];let bucket=index.get(word);if(!bucket){bucket=new Set();index.set(word,bucket);}bucket.add(i);
 }
 const keys=Object.fromEntries(locales.map(l=>[l,Object.fromEntries(['exact','folded'].map(m=>[m,[...postings[l][m].keys()].sort(cmp)]))]));
 function candidates(locale,mode,word,prefix){
  const map=postings[locale][mode];
  if(!prefix)return map.get(word)??new Set();
  const ordered=keys[locale][mode],out=new Set();let lo=0,hi=ordered.length;
  while(lo<hi){const mid=(lo+hi)>>1;if(ordered[mid]<word)lo=mid+1;else hi=mid;}
  for(let i=lo;i<ordered.length&&ordered[i].startsWith(word);i++)for(const row of map.get(ordered[i]))out.add(row);
  return out;
 }
 return {entries,unmapped,candidates};
}
export function createReverseLexicon(rows,{journal=emptyJournal()}={}){
 assert(Array.isArray(rows)&&rows.length<=150000,'Invalid reverse corpus');
 const unique=new Set();
 for(const r of rows){const k=JSON.stringify([r.language,r.kind,r.targetId]);assert(!unique.has(k),'Duplicate reverse identity');unique.add(k);}
 const teacher=projectTeacherLexicon(journal,{baseRows:rows});
 const {entries,unmapped:allUnmapped,candidates}=indexOf([...rows,...teacher.rows],journal);
 const consumed=new Set(teacher.consumedKeys),unmapped=allUnmapped.filter(p=>!consumed.has(p.key));
 const stats={entries:entries.length,byLanguage:Object.fromEntries(languages.map(l=>[l,entries.filter(e=>e.r.language===l).length])),
  byLocale:Object.fromEntries(locales.map(l=>[l,entries.filter(e=>e.r.glosses[l].effective!==null).length])),
  conflicts:entries.filter(e=>locales.some(l=>e.r.glosses[l].state==='conflict')).length,unmappedCorrections:unmapped.length};
 function search(query,{locale='es',language='all',mode='prefix',accentFold=true,includeOriginals=false,limit=30,offset=0}={}){
  assert(text(query,160)&&locales.includes(locale)&&['all',...languages].includes(language)&&['prefix','phrase','exact'].includes(mode)&&typeof accentFold==='boolean'&&typeof includeOriginals==='boolean'&&Number.isInteger(limit)&&limit>=1&&limit<=100&&Number.isSafeInteger(offset)&&offset>=0&&offset<=150000,'Invalid reverse search query/options');
  const q=tokens(query),qf=tokens(query,{accentFold:true});assert(q.length&&q.length<=16,'Reverse query requires words');
  const ids=new Set(candidates(locale,'exact',q[0],mode==='prefix'&&q.length===1));
  if(accentFold)for(const n of candidates(locale,'folded',qf[0],mode==='prefix'&&q.length===1))ids.add(n);
  const hits=[];
  for(const i of ids){
   const {r,variants}=entries[i];if(language!=='all'&&r.language!==language)continue;
   let score=0,matched=null;
   for(const v of variants[locale]){
    if(v.originalOnly&&!includeOriginals)continue;
    for(const p of v.parts){
     const exact=matchSequence(p.exact,q,mode),folded=accentFold?matchSequence(p.folded,qf,mode):0;
     const a=mode==='exact'&&exact!==3?0:exact,b=mode==='exact'&&folded!==3?0:folded;
     if(!a&&!b)continue;
     const value=Math.max(a?100+a*10:0,b?50+b*10:0)+(v.teacher?4:0)-(v.originalOnly?5:0);
     if(value>score){score=value;matched={text:v.text,origin:v.origin,accentRelaxed:!a};}
    }
   }
   if(matched)hits.push({score,...r,matched,locale,selected:null,requiresConfirmation:true,italic:r.language==='la'});
  }
  hits.sort((a,b)=>b.score-a.score||cmp(a.headword,b.headword)||cmp(a.targetId,b.targetId));
  return {schema:REVERSE_SCHEMA,query:query.trim(),locale,language,total:hits.length,offset,limit,truncated:offset+limit<hits.length,selected:null,matches:copy(hits.slice(offset,offset+limit))};
 }
 return Object.freeze({schema:REVERSE_SCHEMA,stats:copy(stats),search,unmapped:()=>copy(unmapped),teacherStatus:()=>copy({entries:teacher.entries,senses:teacher.senses,paradigms:teacher.paradigms})});
}
