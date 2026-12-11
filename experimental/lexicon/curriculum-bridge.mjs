// Read-only boundary between a general lexicon and a separately owned
// curriculum. No storage writes, no automatic promotion, no exam eligibility.
import {gitHash} from '../../core.mjs';
import {pinnedCandidateIdentity,pinnedDictionaryIdentity,describeGeneradorLegacyId,parseSenseReference} from '../corrections/migration-identities.mjs';
import {validLexicalParent,parseTeacherIdentity} from '../corrections/teacher-schema.mjs';
export const BASELINE_PIN=Object.freeze({repository:'ArchaiosMagister/GeneradorExamenes',revision:'c8ee78ed5314a50c0baca1116acd4c464507bdf1',path:'required-latin-units.js',gitBlob:'d838e5c4a58f96bbbe4335fdb9cddb6fdb1ed66c',bytes:78331});
export const COURSE_LANGUAGE=Object.freeze({latin1:'la',latin4:'la',greek1:'grc'});
const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
const copy=v=>structuredClone(v),encoder=new TextEncoder(),own=(o,k)=>Object.hasOwn(o,k);
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const text=(v,n)=>typeof v==='string'&&v.trim().length>0&&v.length<=n&&!/[\u0000-\u001f\u007f<>]/u.test(v);
const sort=(a,b)=>a<b?-1:a>b?1:0;
const localeFields={es:'meaning','ca-valencia':'meaning_va'};
async function hash(v,cryptoImpl){return [...new Uint8Array(await cryptoImpl.subtle.digest('SHA-256',encoder.encode(JSON.stringify(v))))].map(b=>b.toString(16).padStart(2,'0')).join('');}
function language(course){assert(own(COURSE_LANGUAGE,course),'Unknown course');return COURSE_LANGUAGE[course];}
export function unitThreshold(course,unit){
 language(course);if(course==='greek1'&&unit==='Básicas')return 0;
 if(course==='greek1'&&unit==='Preposiciones')return 4;
 if(typeof unit!=='string')return null;
 const match=unit.match(/^UDs?\s*(\d{1,2})(?:\s*[–-]\s*(\d{1,2}))?$/u);
 if(!match)return null;const a=Number(match[1]),b=match[2]?Number(match[2]):a;
 return a>=1&&b>=a&&b<=14?b:null;
}
export function defaultReviewPolicy(course){
 language(course);
 // Only a documented review/export policy from the pinned host, not a
 // replacement for its actual assessment eligibility or grammar programme.
 const max=course==='greek1'?14:10;
 const units=Array.from({length:max},(_,i)=>'UD'+(i+1));
 if(course==='greek1')units.unshift('Básicas','Preposiciones','UDs 1–4','UDs 6–7');
 if(course==='latin4')units.push('UD8–9');
 return {course,units:units.map(unit=>({unit,threshold:unitThreshold(course,unit),reserve:course!=='greek1'&&unitThreshold(course,unit)>=9}))};
}
function policyMap(policy,course){
 assert(policy?.course===course&&Array.isArray(policy.units)&&policy.units.length<=100,'Explicit course review policy required');
 const m=new Map();
 for(const x of policy.units){
  assert(plain(x)&&text(x.unit,80)&&Number.isSafeInteger(x.threshold)&&x.threshold>=0&&x.threshold<=100&&typeof x.reserve==='boolean'&&!m.has(x.unit),'Invalid or duplicate unit policy');
  m.set(x.unit,copy(x));
 }
 return m;
}
function rowOf(row){
 assert(plain(row)&&own(COURSE_LANGUAGE,row.course)&&text(row.unit,80)&&text(row.entry,1000),'Invalid required row');
 for(const k of ['meaning','meaning_va','lexicalIdentity','canonicalIdentity','key'])if(own(row,k))assert(row[k]===null||typeof row[k]==='string'&&row[k].length<=(k.includes('Identity')?4096:2000),'Invalid required row field '+k);
 // Exact projection of allowed lexical fields only; deliberately no exams,
 // personal history or arbitrary attached object metadata.
 return {course:row.course,unit:row.unit,entry:row.entry,meaning:row.meaning??'',meaning_va:row.meaning_va??'',
  lexicalIdentity:row.lexicalIdentity??null,canonicalIdentity:row.canonicalIdentity??null,key:row.key??null};
}
async function capture(rows,origin,cryptoImpl){
 assert(Array.isArray(rows)&&rows.length<=20000,'Invalid required list');
 const clean=rows.map(rowOf);
 const h=await hash(['lexicon-required-snapshot/1',origin,clean],cryptoImpl);
 const counts=new Map();
 const records=[];
 for(const row of clean){
  const signature=JSON.stringify(row),n=counts.get(signature)??0;counts.set(signature,n+1);
  records.push({...row,rowId:await hash(['required-row/1',row,n],cryptoImpl)});
 }
 return {schema:'lexicon-required-snapshot/1',origin,hash:h,rows:records};
}
export async function openPinnedRequiredBaseline(bytes,{cryptoImpl=globalThis.crypto}={}){
 const b=bytes instanceof ArrayBuffer?bytes:bytes instanceof Uint8Array?bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength):null;
 assert(b&&b.byteLength===BASELINE_PIN.bytes&&await gitHash(b)===BASELINE_PIN.gitBlob,'Required baseline pin mismatch');
 const s=new TextDecoder('utf-8',{fatal:true}).decode(b);
 const start=s.indexOf('window.ExaminaRequiredLatinUnits='),end=s.indexOf('\n};',start);
 assert(start>=0&&end>start,'Unexpected baseline structure');
 const d=JSON.parse(s.slice(s.indexOf('{',start),end+2)); // never eval host JS
 assert(d.schema===1&&d.revision==='2026-12-11'&&Array.isArray(d.rows)&&d.rows.length===416,'Unexpected baseline revision');
 for(const course of Object.keys(COURSE_LANGUAGE)){
  const blocks=d.courses[course];assert(plain(blocks),'Missing baseline course');
  for(const [unit,entries] of Object.entries(blocks))assert(JSON.stringify(d.rows.filter(r=>r.course===course&&r.unit===unit).map(r=>r.entry))===JSON.stringify(entries),'Baseline list mismatch');
  assert(d.rows.filter(r=>r.course===course).length===Object.values(blocks).reduce((n,a)=>n+a.length,0),'Unlisted baseline rows');
 }
 return capture(d.rows,'baseline:2026-12-11:'+BASELINE_PIN.gitBlob,cryptoImpl);
}
export async function openRequiredExport(value,{cryptoImpl=globalThis.crypto}={}){
 const parsed=typeof value==='string'?JSON.parse(value):value;
 assert(plain(parsed)&&parsed.format==='examina-required-v1'&&Array.isArray(parsed.entries),'Explicit Generador vocabulary export required');
 return capture(parsed.entries,'teacher-export',cryptoImpl);
}
export async function verifyRequiredSnapshot(s,{cryptoImpl=globalThis.crypto}={}){
 assert(s?.schema==='lexicon-required-snapshot/1'&&typeof s.origin==='string'&&Array.isArray(s.rows),'Invalid required snapshot');
 const restored=await capture(s.rows,s.origin,cryptoImpl);
 assert(s.hash===restored.hash&&s.rows.every((r,i)=>r.rowId===restored.rows[i].rowId),'Required snapshot changed');
 return restored;
}
// Spelling evidence only. Preserve word boundaries, all Greek breathings,
// circumflex and iota subscript in the stricter key, and written head numbers.
export function spellingKey(entry,language,{relaxed=false}={}){
 if(!['la','grc'].includes(language)||typeof entry!=='string')return '';
 let head=entry.split(',')[0].split(/\s+\+/u)[0].replace(/\([^)]*\)/gu,'').trim()
  .normalize('NFD').toLowerCase().replace(/[\s…]+/gu,' ').replace(/['’ʼ᾽]/gu,'’').trim();
 if(language==='la'){
  head=head.replace(/[\u0304\u0306]/gu,'').replace(/æ/gu,'ae').replace(/œ/gu,'oe');
  if(relaxed)head=head.replace(/\p{M}/gu,'').replace(/j/gu,'i').replace(/v/gu,'u');
 }else{
  head=head.replace(/\u0300/gu,'\u0301').replaceAll('ς','σ');
  if(relaxed)head=head.replace(/[\u0300\u0301\u0304\u0306\u0313\u0314\u0342]/gu,'');
 }
 return head.normalize('NFC');
}
const identityKey=t=>JSON.stringify([t.language,t.kind,t.targetId]);
function targetValid(t){
 const own=parseTeacherIdentity(t.targetId);
 return validLexicalParent(t)||(t.kind==='sense'&&(parseSenseReference(t.targetId)?.language===t.language||own?.kind==='sense'&&own.language===t.language));
}
export function createCurriculumIndex(candidates){
 assert(Array.isArray(candidates)&&candidates.length<=200000,'Invalid local candidate registry');
 const identities=new Map(),strict=new Map(),relaxed=new Map();
 for(const raw of candidates){
  assert(plain(raw)&&targetValid(raw)&&text(raw.headword,1000),'Unregistered lexical target');
  const t={language:raw.language,kind:raw.kind,targetId:raw.targetId,headword:raw.headword,
   // A selected own sense is a separate lexical target, not a head alias.
   review:raw.review??null,provenance:copy(raw.provenance??null),translations:Object.fromEntries(Object.keys(localeFields).map(l=>[l,typeof raw.translations?.[l]==='string'?raw.translations[l]:null]))};
  const key=identityKey(t);assert(!identities.has(key),'Duplicate lexical identity');
  identities.set(key,t);
  for(const [m,relax] of [[strict,false],[relaxed,true]]){
   const h=spellingKey(t.headword,t.language,{relaxed:relax});if(!h)continue;
   const k=JSON.stringify([t.language,h]),a=m.get(k)??[];a.push(t);m.set(k,a);
  }
 }
 function lookup(entry,language){
  const exact=strict.get(JSON.stringify([language,spellingKey(entry,language)]))??[];
  const more=relaxed.get(JSON.stringify([language,spellingKey(entry,language,{relaxed:true})]))??[];
  const seen=new Set(exact.map(identityKey));
  return [...exact.map(t=>({...copy(t),evidence:'strict-spelling'})),...more.filter(t=>!seen.has(identityKey(t))).map(t=>({...copy(t),evidence:'relaxed-spelling'}))].sort((a,b)=>(a.evidence==='strict-spelling'?0:1)-(b.evidence==='strict-spelling'?0:1)||sort(a.targetId,b.targetId));
 }
 return Object.freeze({size:identities.size,lookup,identity:t=>copy(identities.get(identityKey(t))??null)});
}
function rowIdentity(row,{index,collatinus,greek}){
 const l=language(row.course);
 if(row.canonicalIdentity){
  // Shape alone is not existence; require exact local registry and explicit
  // row identity provided by the authoritative host. No inferred aliases.
  const possible=['lemma','phrase','name','teacher-entry','sense'].map(kind=>index.identity({language:l,kind,targetId:row.canonicalIdentity})).filter(Boolean);
  return possible.length===1?{target:possible[0],basis:'host-canonical-identity'}:null;
 }
 if(!row.lexicalIdentity)return null;
 const p=describeGeneradorLegacyId(row.lexicalIdentity);
 let t=null;
 if(p?.language!==l)return null;
 if(p.kind==='legacy-collatinus')t=collatinus?.lookup(p.fingerprint)??null;
 if(p.kind==='legacy-eulexis')t=greek?.lookupLegacy(row.lexicalIdentity)?.target??null;
 const target=t&&index.identity(t);
 return target?{target,basis:'verified-legacy-identity'}:null;
}
export function compareRequired(snapshot,{course,throughUnit=null,unit=null,includeReserve=false,policy=defaultReviewPolicy(course),index,collatinus=null,greek=null}={}){
 assert(snapshot?.schema==='lexicon-required-snapshot/1'&&Array.isArray(snapshot.rows)&&index?.lookup&&index?.identity,'Explicit verified snapshot and registry required');
 assert(typeof includeReserve==='boolean'&&!(unit!==null&&throughUnit!==null),'Choose exact block or cumulative review');
 const l=language(course),units=policyMap(policy,course);
 assert(unit===null||units.has(unit),'Unknown requested block');
 assert(throughUnit===null||units.has(throughUnit),'Unknown cumulative block');
 const limit=throughUnit===null?null:units.get(throughUnit).threshold;
 const rows=[],excluded={otherCourse:0,reserve:0,outsideScope:0,unknownUnit:0};
 for(const row of snapshot.rows){
  if(row.course!==course){excluded.otherCourse++;continue;}
  const u=units.get(row.unit);
  if(!u){excluded.unknownUnit++;continue;}
  if(u.reserve&&!includeReserve){excluded.reserve++;continue;}
  if(unit!==null&&row.unit!==unit||limit!==null&&u.threshold>limit){excluded.outsideScope++;continue;}
  const matches=index.lookup(row.entry,l),id=rowIdentity(row,{index,collatinus,greek});
  let status=id?'identity-confirmed':row.canonicalIdentity||row.lexicalIdentity?'identity-unresolved':matches.length>1?'multiple-spellings':matches.length===1?'single-spelling':'not-found';
  const glossComparison=Object.fromEntries(Object.entries(localeFields).map(([locale,field])=>{
   const school=row[field],source=id?.target.translations[locale]??null;
   const norm=s=>s.normalize('NFC').trim().replace(/\s+/gu,' ').toLocaleLowerCase(locale==='es'?'es':'ca');
   return [locale,{school,source,status:!id?'identity-unconfirmed':!school?'school-empty':!source?'source-empty':norm(school)===norm(source)?'same-text':'different-text'}];
  }));
  rows.push({row:copy(row),threshold:u.threshold,reserve:u.reserve,status,confirmed:id?.target??null,identityBasis:id?.basis??null,
   candidates:matches,glossComparison,requiresReview:!id||!matches.some(t=>identityKey(t)===identityKey(id.target))});
 }
 const counts={rows:rows.length,confirmed:rows.filter(r=>r.status==='identity-confirmed').length,singleSpelling:rows.filter(r=>r.status==='single-spelling').length,
  multipleSpellings:rows.filter(r=>r.status==='multiple-spellings').length,notFound:rows.filter(r=>r.status==='not-found').length,identityUnresolved:rows.filter(r=>r.status==='identity-unresolved').length};
 return {schema:'lexicon-required-comparison/1',snapshotHash:snapshot.hash,origin:snapshot.origin,course,scope:{unit,throughUnit,includeReserve},counts,excluded,rows};
}
export async function prepareRequiredPromotion(snapshot,{index,target,course,unit,entry,translations={},policy=defaultReviewPolicy(course),approveReserve=false,approveRepeat=false,approveSchoolCitation=false,approveCurricularScope=false,collatinus=null,greek=null,cryptoImpl=globalThis.crypto}={}){
 assert(approveCurricularScope===true&&approveSchoolCitation===true,'Explicit course assignment and reviewed citation required');
 const verified=await verifyRequiredSnapshot(snapshot,{cryptoImpl}),l=language(course),units=policyMap(policy,course),u=units.get(unit);
 assert(u&&(!u.reserve||approveReserve===true),'Explicit valid unit and reserve approval required');
 const t=target&&index?.identity(target);
 assert(t&&t.language===l&&text(entry,1000),'Choose an existing lexical identity of the correct language and reviewed citation');
 assert(plain(translations)&&Object.keys(translations).every(k=>own(localeFields,k))&&Object.values(translations).every(v=>text(v,1000)),'Independent reviewed translation locales required');
 const key=spellingKey(entry,l,{relaxed:true}),head=spellingKey(t.headword,l,{relaxed:true});
 assert(key&&head&&key===head,'Edited citation no longer matches the selected head; reselect explicitly');
 // Current host deduplicates by head in the same unit. Do not silently
 // collapse two homographs, or claim it can already import this new format.
 const same=verified.rows.filter(r=>r.course===course&&(r.canonicalIdentity===t.targetId||spellingKey(r.entry,l,{relaxed:true})===key||rowIdentity(r,{index,collatinus,greek})?.target.targetId===t.targetId));
 assert(!same.some(r=>r.unit===unit),'Existing same-unit identity or homograph; host review required');
 assert(!same.length||approveRepeat===true,'Existing course occurrence; explicit repeat approval required');
 const draft={schema:'lexicon-required-proposal/1',expectedSnapshotHash:verified.hash,course,unit,reserve:u.reserve,
  identity:{language:t.language,kind:t.kind,targetId:t.targetId},entry,translations:copy(translations),
  review:{schoolCitation:true,curricularScope:true,repeatApproved:approveRepeat===true,reserveApproved:approveReserve===true},
  existingRows:same.map(r=>r.rowId),commit:'host-review-required'};
 return {...draft,proposalHash:await hash(draft,cryptoImpl)};
}
export async function verifyRequiredPromotion(proposal,currentSnapshot,{cryptoImpl=globalThis.crypto}={}){
 const current=await verifyRequiredSnapshot(currentSnapshot,{cryptoImpl});
 assert(proposal?.schema==='lexicon-required-proposal/1'&&proposal.commit==='host-review-required'&&proposal.expectedSnapshotHash===current.hash,'Stale or invalid curriculum proposal');
 const {proposalHash,...body}=proposal;
 assert(proposalHash===await hash(body,cryptoImpl),'Curriculum proposal changed');
 // Integrity/staleness only. Host must revalidate identity, duplicates,
 // school citation, course policy and obtain its own explicit commit.
 return {status:'review-required',proposal:copy(proposal),writes:0};
}
