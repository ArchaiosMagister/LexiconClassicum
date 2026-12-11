// Read the complete native Collatinus catalogue, not only the Spanish glosses.
// Existing worker verifies its local pinned engine. No online requests here.
import {candidateKey} from '../../portable-identity.mjs';
import {latinSourceSpelling} from '../../lexicon-contract.mjs';
import {openPinnedGeneradorCatalogue,pinnedCandidateIdentity} from '../corrections/migration-identities.mjs';
export const LATIN_NATIVE_COUNT=81981;
const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
const validText=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.length<=max&&!/[\u0000-\u001f\u007f<>]/u.test(v);
const copy=v=>structuredClone(v);
export function createNativeLatinRegistry(rows,{expectedTotal=LATIN_NATIVE_COUNT,spanishRows=[]}={}){
 assert(Array.isArray(rows)&&rows.length===expectedTotal&&Number.isSafeInteger(expectedTotal)&&expectedTotal>=1&&expectedTotal<=100000,'Incomplete native Latin inventory');
 assert(Array.isArray(spanishRows)&&spanishRows.length<=expectedTotal,'Invalid Spanish catalogue overlay');
 const byId=new Map(),fingerprints=new Map(),out=[];
 let last=0;
 for(const r of rows){
  assert(r&&typeof r.sourceId==='string'&&/^[1-9]\d*$/u.test(r.sourceId)&&Number.isSafeInteger(Number(r.sourceId))&&Number(r.sourceId)>last,'Native Latin ID order or duplication changed');
  assert(validText(r.rawLemma,1000)&&validText(r.sourceKey,1000)&&typeof r.model==='string'&&r.model.length<=1000&&typeof r.partOfSpeech==='string'&&r.partOfSpeech.length<=100,'Invalid native Latin summary');
  assert(r.homograph===null||typeof r.homograph==='string'&&/^\d+$/u.test(r.homograph)&&r.sourceKey.endsWith(r.homograph),'Invalid native Latin homograph');
  last=Number(r.sourceId);
  const targetId=candidateKey({source:'Collatinus',sourceId:r.sourceId,lemmaStatus:'engine-attested'});
  const fingerprint=JSON.stringify([r.sourceKey,r.model,r.rawLemma]);
  const headword=latinSourceSpelling(r.rawLemma);
  const target={language:'la',kind:'lemma',targetId,headword,translations:{es:null,'ca-valencia':null},review:'source-morphology-only',
   provenance:{type:'Collatinus',sourceId:r.sourceId,sourceKey:r.sourceKey,model:r.model,homograph:r.homograph,partOfSpeech:r.partOfSpeech,fingerprint,...(headword!==r.rawLemma?{sourceOrthography:{id:'LC-ORTH-LA-0001',originalHead:r.rawLemma,normalizedHead:headword}}:{})},details:{}};
  out.push(target);byId.set(r.sourceId,target);
  if(fingerprints.has(fingerprint))fingerprints.set(fingerprint,null);else fingerprints.set(fingerprint,target);
 }
 const glossed=new Set();
 for(const r of spanishRows){
  assert(r?.language==='la'&&r.kind==='lemma'&&r.provenance?.type==='Collatinus'&&validText(r.translations?.es,4096),'Invalid native Spanish overlay');
  const id=pinnedCandidateIdentity(r.targetId);
  const target=id?.source==='Collatinus'?byId.get(id.sourceId):null;
  assert(target&&target.provenance.fingerprint===r.provenance.fingerprint&&fingerprints.get(target.provenance.fingerprint)===target&&!glossed.has(target.targetId),'Spanish overlay does not match exact native identity');
  target.translations.es=r.translations.es;target.review='source-declared-es';glossed.add(target.targetId);
 }
 return Object.freeze({rows:()=>copy(out),lookup:fingerprint=>{
  const target=fingerprints.get(fingerprint);return target?pinnedCandidateIdentity(target.targetId):null;
 },stats:Object.freeze({identities:out.length,spanish:glossed.size,withoutSpanish:out.length-glossed.size,numbered:out.filter(r=>r.provenance.homograph!==null).length,sourceEncodingCorrections:out.filter(r=>r.provenance.sourceOrthography).length,ambiguousFingerprints:[...fingerprints.values()].filter(r=>r===null).length})});
}
export async function collectNativeLatinRegistry(paradigms,{expectedTotal=LATIN_NATIVE_COUNT,spanishRows=[],pageSize=1000,signal,onProgress=()=>{}}={}){
 assert(typeof paradigms?.latinCatalogue==='function'&&Number.isInteger(pageSize)&&pageSize>=1&&pageSize<=1000&&Number.isSafeInteger(expectedTotal)&&expectedTotal>=1&&expectedTotal<=100000&&typeof onProgress==='function','Native catalogue API required');
 const rows=[];
 for(let offset=0;offset<expectedTotal;offset+=pageSize){
  signal?.throwIfAborted();
  const page=await paradigms.latinCatalogue({offset,limit:pageSize});
  signal?.throwIfAborted();
  const count=Math.min(pageSize,expectedTotal-offset);
  assert(page?.source==='Collatinus'&&page.total===expectedTotal&&page.offset===offset&&Array.isArray(page.rows)&&page.rows.length===count&&page.nextOffset===(offset+count<expectedTotal?offset+count:null),'Native Latin catalogue page incomplete or changed');
  rows.push(...page.rows);onProgress({completed:rows.length,total:expectedTotal});
 }
 return createNativeLatinRegistry(rows,{expectedTotal,spanishRows});
}
// Only include exact source-declared Spanish data (previously qualified
// catalogue); null is not a translation and must not enter reverse postings.
export async function nativeSpanishRows(bytes){
 const source=await openPinnedGeneradorCatalogue(bytes);
 return source.rows().map(([fp,id,short])=>({language:'la',kind:'lemma',targetId:candidateKey({source:'Collatinus',sourceId:id}),provenance:{type:'Collatinus',fingerprint:fp},translations:{es:short,'ca-valencia':null}}));
}
