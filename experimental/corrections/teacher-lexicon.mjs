// Teacher-owned lexical editor and projection. General lexical scope only;
// no contextual decisions, curricular units, exams or dictionary rewrites.
import {appendCorrection,listCorrections,readCorrection,correctionKey,correctionHistory} from './journal.mjs';
import {makeEnvelope} from './envelope.mjs';
import {teacherIdentity,parseTeacherIdentity,validLexicalParent,TYPED_FIELDS} from './teacher-schema.mjs';
import {parseSenseReference,resolveSenseReference} from './migration-identities.mjs';
import {fold as foldLatin} from '../../core.mjs';
import {foldGreek} from '../phraseology/greek-phraseology.mjs';
const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
const copy=v=>structuredClone(v);
const locales=['es','ca-valencia'];
const languages=['la','grc'];
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[45][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const text=(v,max=4096)=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=max&&!/[\u0000-\u001f\u007f<>]/u.test(v);
const targetKey=t=>JSON.stringify([t.language,t.kind,t.targetId]);
const rec=(target,field,locale=null)=>({language:target.language,kind:target.kind,targetId:target.targetId,field,locale});
const idTarget=(kind,language,id)=>({kind,language,targetId:teacherIdentity(kind,language,id)});
const approved=flag=>assert(flag===true,'Explicit general lexical scope approval required');
function targetOnly(t){
 assert(t&&languages.includes(t.language)&&typeof t.kind==='string'&&typeof t.targetId==='string','Explicit lexical target required');
 return {language:t.language,kind:t.kind,targetId:t.targetId};
}
function registerBase(rows){
 assert(Array.isArray(rows)&&rows.length<=150000,'Invalid registered lexical targets');
 const map=new Map();
 for(const r of rows){
  const t=targetOnly(r),sense=t.kind==='sense'?parseSenseReference(t.targetId):null;
  assert((validLexicalParent(t)&&t.kind!=='teacher-entry'||sense?.language===t.language)&&text(r.headword,1000),'Unregistered or invalid source target');
  const k=targetKey(t);assert(!map.has(k),'Duplicate registered lexical target');
  map.set(k,{...t,headword:r.headword});
 }
 return map;
}
function buildProjection(journal,base){
 const projections=listCorrections(journal),byKey=new Map(projections.map(p=>[p.key,p])),entries=[],senses=[],paradigms=[],rows=[],consumed=new Set();
 const known=new Map(base),own=new Map();
 const definitionParents=new Map();
 for(const e of journal.events)if(e.operation==='set'&&e.record.field==='senseDefinition'){
  const k=targetKey(e.record),set=definitionParents.get(k)??new Set();
  set.add(JSON.stringify([e.value.parentKind,e.value.parentId]));definitionParents.set(k,set);
 }
 const get=(target,field,locale=null)=>byKey.get(correctionKey(rec(target,field,locale)))??null;
 const details=t=>({citation:get(t,'citation'),translations:Object.fromEntries(locales.map(l=>[l,get(t,'translation',l)])),paradigm:['lemma','name','teacher-entry'].includes(t.kind)&&validLexicalParent(t)?get(t,'paradigm'):null});
 for(const p of projections.filter(p=>p.record.field==='lexicalDefinition')){
  const t=targetOnly(p.record),x={...t,state:p.state,definition:p,...details(t)};
  own.set(targetKey(t),x);entries.push(x);
  if(p.state!=='active')continue;
  const lemma=p.value.lemma,headword=x.citation?.state==='active'?x.citation.value:lemma;
  known.set(targetKey(t),{...t,headword});
  rows.push({...t,headword:lemma,translations:{es:null,'ca-valencia':null},provenance:{type:'teacher-entry',identity:t.targetId},
   review:'teacher-entered',details:{definition:copy(p.value),requiresConfirmation:true,sourceCertified:false}});
 }
 for(const p of projections.filter(p=>p.record.field==='senseDefinition')){
  const t=targetOnly(p.record),x={...t,state:p.state,definition:p,...details(t),parent:null};
  own.set(targetKey(t),x);senses.push(x);
  if(p.state!=='active')continue;
  if((definitionParents.get(targetKey(t))?.size??0)>1){x.state='identity-conflict';continue;}
  const parent={language:t.language,kind:p.value.parentKind,targetId:p.value.parentId},baseParent=known.get(targetKey(parent));
  if(!baseParent){x.state='parent-unavailable';x.parent=parent;continue;}
  x.parent=parent;
  const c=get(parent,'citation'),headword=c?.state==='active'?c.value:baseParent.headword;
  known.set(targetKey(t),{...t,headword});
  rows.push({...t,headword,translations:{es:null,'ca-valencia':null},provenance:{type:'teacher-sense',identity:t.targetId,parent},
   review:'teacher-entered',details:{label:p.value.label,parent,requiresConfirmation:true,sourceCertified:false}});
 }
 for(const p of projections.filter(p=>p.record.field==='paradigm')){
  const t=targetOnly(p.record);
  if(known.has(targetKey(t))||own.has(targetKey(t)))paradigms.push({...t,state:known.has(targetKey(t))?p.state:'target-unavailable',projection:p,sourceCertified:false});
 }
 for(const p of projections){
  const t=targetOnly(p.record),k=targetKey(t);
  if(own.has(k)||p.record.field==='paradigm'&&known.has(k))consumed.add(p.key);
 }
 return {rows,entries,senses,paradigms,consumedKeys:[...consumed],known,own};
}
export function projectTeacherLexicon(journal,{baseRows=[]}={}){
 const x=buildProjection(journal,registerBase(baseRows));
 return copy({rows:x.rows,entries:x.entries,senses:x.senses,paradigms:x.paradigms,consumedKeys:x.consumedKeys});
}
export function createTeacherLexicalLookup(journal,{baseRows=[]}={}){
 const p=projectTeacherLexicon(journal,{baseRows});
 function lookup(query,{language}={}){
  assert(languages.includes(language)&&text(query,256),'Exact lexical lookup required');
  const fold=language==='la'?foldLatin:foldGreek,key=fold(query),hits=[];
  for(const entry of p.entries){
   if(entry.language!==language||entry.state!=='active')continue;
   const byLemma=fold(entry.definition.value.lemma)===key;
   const byParadigm=entry.paradigm?.state==='active'&&entry.paradigm.value.forms.some(f=>fold(f.surface)===key);
   if(byLemma||byParadigm)hits.push({...entry,via:[...(byLemma?['lemma']:[]),...(byParadigm?['teacher-paradigm']:[])],
    sourceCertified:false,requiresConfirmation:true});
  }
  return {query,language,matches:copy(hits),selected:null,requiresConfirmation:true};
 }
 return Object.freeze({lookup});
}
export function createTeacherLexicalEditor({store,app,deviceId,baseRows=[],newId=()=>globalThis.crypto.randomUUID(),now=()=>new Date(),cryptoImpl=globalThis.crypto,loadGlosses=null}={}){
 assert(store?.read&&store?.transition&&['lexicon','generador','scrinium','philologus'].includes(app)&&uuid.test(deviceId)&&typeof newId==='function'&&typeof now==='function','Explicit teacher editor provenance required');
 const base=registerBase(baseRows),origin={app,deviceId};
 async function current(){const x=await store.read();assert(x,'Initialize corrections first');return x;}
 function buildChange(record,operation,value,expectedHeads,resolveConflict=false){
  const time=now();assert(time instanceof Date&&Number.isFinite(time.getTime()),'Invalid editor time');
  return {record,id:newId(),operation,...(operation==='set'?{value}:{}),origin,at:time.toISOString(),expectedHeads,resolveConflict};
 }
 async function writeBatch(x,changes){
  let journal=x.state.envelope.journal;
  for(const c of changes)journal=appendCorrection(journal,c);
  const envelope=await makeEnvelope(x.state.envelope.datasetId,journal,{cryptoImpl});
  return store.transition(x.version,{...x.state,envelope});
 }
 function translationsFor(target,translations={}){
  assert(translations&&typeof translations==='object'&&!Array.isArray(translations)&&Object.keys(translations).every(l=>locales.includes(l)),'Separate Spanish and Valencian translations required');
  const out=[];
  for(const locale of locales)if(Object.hasOwn(translations,locale)){
   assert(text(translations[locale]),'Invalid teacher translation');
   out.push(buildChange(rec(target,'translation',locale),'set',translations[locale],[]));
  }
  return out;
 }
 function newTarget(x,kind,language){
  const t=idTarget(kind,language,newId());
  assert(!x.state.envelope.journal.events.some(e=>targetKey(e.record)===targetKey(t)),'Teacher lexical identity already exists');
  return t;
 }
 async function createEntry({language,definition,citation,translations,paradigm,approveGeneralScope=false}={}){
  approved(approveGeneralScope);const x=await current(),t=newTarget(x,'teacher-entry',language);
  const changes=[buildChange(rec(t,'lexicalDefinition'),'set',definition,[])];
  if(citation!==undefined){assert(text(citation),'Invalid teacher citation');changes.push(buildChange(rec(t,'citation'),'set',citation,[]));}
  changes.push(...translationsFor(t,translations));
  if(paradigm!==undefined)changes.push(buildChange(rec(t,'paradigm'),'set',paradigm,[]));
  const saved=await writeBatch(x,changes);
  return {...t,hash:saved.state.envelope.hash,events:changes.map(c=>c.id)};
 }
 async function createSense({parent,label=null,translations,approveGeneralScope=false}={}){
  approved(approveGeneralScope);const x=await current(),p=targetOnly(parent),view=buildProjection(x.state.envelope.journal,base);
  assert(validLexicalParent(p)&&view.known.has(targetKey(p)),'Choose a known active lexical parent explicitly');
  const t=newTarget(x,'sense',p.language),changes=[buildChange(rec(t,'senseDefinition'),'set',{parentKind:p.kind,parentId:p.targetId,label},[])];
  changes.push(...translationsFor(t,translations));const saved=await writeBatch(x,changes);
  return {...t,parent:p,hash:saved.state.envelope.hash,events:changes.map(c=>c.id)};
 }
 async function edit({record,operation='set',value,expectedHeads,resolveConflict=false,approveGeneralScope=false}={}){
  approved(approveGeneralScope);
  assert(record&&['citation','translation','sensePreference',...TYPED_FIELDS].includes(record.field)&&['set','delete'].includes(operation),'Invalid teacher editor field');
  const x=await current(),journal=x.state.envelope.journal,t=targetOnly(record),view=buildProjection(journal,base),k=targetKey(t);
  assert(view.known.has(k)||view.own.has(k),'Unknown lexical target; register or create it explicitly');
  const own=view.own.get(k);
  if(record.field==='lexicalDefinition'||record.field==='senseDefinition'){
   assert(own&&own.definition.record.field===record.field,'Use explicit creation for new lexical identities');
   if(operation==='set'&&record.field==='senseDefinition'){
    const historical=correctionHistory(journal,record).filter(e=>e.operation==='set');
    assert(historical.length&&historical.every(e=>e.value.parentKind===value?.parentKind&&e.value.parentId===value?.parentId),'A teacher sense cannot be silently reparented; create a new identity');
   }
  }else if(operation==='set'){
   if(record.field==='citation'||record.field==='translation')assert(text(value),'Invalid teacher lexical text');
   if(record.field==='sensePreference'){
    const s=parseSenseReference(value);assert(s?.language===t.language&&typeof loadGlosses==='function','Exact local dictionary sense verification required');
    const actual=await loadGlosses(s.ordinal,{language:s.language});
    assert((await resolveSenseReference(value,actual,{cryptoImpl})).status==='verified','Source sense no longer matches');
   }
  }
  const c=buildChange(record,operation,value,expectedHeads,resolveConflict),saved=await writeBatch(x,[c]);
  return {hash:saved.state.envelope.hash,projection:readCorrection(saved.state.envelope.journal,record)};
 }
 async function restoreEvent({record,eventId,expectedHeads,resolveConflict=false,approveGeneralScope=false}={}){
  approved(approveGeneralScope);const x=await current(),event=correctionHistory(x.state.envelope.journal,record).find(e=>e.id===eventId);
  assert(event,'Historical event unavailable');
  return edit({record,operation:event.operation,value:event.value,expectedHeads,resolveConflict,approveGeneralScope:true});
 }
 async function inspect(){
  const {state}=await current(),p=buildProjection(state.envelope.journal,base);
  return copy({hash:state.envelope.hash,entries:p.entries,senses:p.senses,paradigms:p.paradigms,
   corrections:listCorrections(state.envelope.journal)});
 }
 async function history(record){const x=await current();return copy(correctionHistory(x.state.envelope.journal,record));}
 return Object.freeze({createEntry,createSense,edit,restoreEvent,inspect,history});
}
