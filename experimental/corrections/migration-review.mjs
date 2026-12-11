// Explicit, local-only migration review. The captured snapshot never changes
// while reviewing it. Any change of mapping/selection invalidates simulation.
import {createLegacyMigration,readLegacySnapshot} from './legacy-migration.mjs';
import {correctionKey} from './journal.mjs';
const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
const copy=v=>structuredClone(v),order=(a,b)=>a<b?-1:a>b?1:0;
const APPS=Object.freeze(['lexicon','generador','notebook','examinator']);
const selectionKey=r=>JSON.stringify([r.source,r.key,r.rowHash]);
export function createMigrationReviewController({store,storage=null,loadSnapshot=null,migrationOptions={},factory=createLegacyMigration}={}){
 assert(store?.read&&store?.transition&&typeof factory==='function','Transactional migration store required');
 assert(loadSnapshot===null||typeof loadSnapshot==='function','Invalid snapshot loader');
 assert(loadSnapshot||storage?.getItem,'Explicit local snapshot source required');
 const options={...migrationOptions};
 let snapshot=null,original=null,plan=null,preview=null,mappings=new Map(),selected=new Set(),simulation=null,result=null,busy=false,stage='source';
 let sourceApps=[];
 function view(){return copy({stage,busy,apps:sourceApps,original,preview,mappings:[...mappings.values()],selected:[...selected].sort(order),simulation,result});}
 function requireIdle(){assert(!busy,'Migration operation in progress');}
 function clearPlan(){plan=null;preview=null;selected=new Set();simulation=null;result=null;}
 function reset(){requireIdle();snapshot=null;original=null;mappings=new Map();sourceApps=[];clearPlan();stage='source';}
 async function build(mappingList){
  return factory({...options,store,snapshot:copy(snapshot),scriniumSelections:copy(mappingList)});
 }
 async function capture(apps){
  requireIdle();assert(Array.isArray(apps)&&apps.length>0&&new Set(apps).size===apps.length&&apps.every(a=>APPS.includes(a)),'Select legacy sources explicitly');
  reset();busy=true;
  try{
   sourceApps=[...apps];
   const supplied=copy(await (loadSnapshot?loadSnapshot([...apps]):readLegacySnapshot({storage,apps})));
   assert(supplied&&typeof supplied==='object','Invalid local snapshot');
   snapshot={lexicon:apps.includes('lexicon')?supplied.lexicon:[],generador:apps.includes('generador')?supplied.generador:null,examinator:apps.includes('examinator')?supplied.examinator:null,...(apps.includes('notebook')?{notebook:supplied.notebook??null}:{})};
   const next=await build([]);original=next.preview();plan=next;preview=copy(original);stage='mapping';
  }catch(e){snapshot=null;original=null;clearPlan();stage='source';throw e;}finally{busy=false;}
  return view();
 }
 function setMapping({rowId,targetId,fields=[]}){
  requireIdle();assert(stage==='mapping'&&original,'Open identity review first');
  const r=original.rows.find(x=>x.rowId===rowId),q=r?.review;
  assert(r?.status==='review-required'&&q?.rowHash,'Not an eligible identity review row');
  const key=selectionKey({source:r.source,key:r.key,rowHash:q.rowHash});
  if(targetId===null){mappings.delete(key);return view();}
  assert(q.choices.some(c=>c.targetId===targetId),'Choose a displayed original candidate');
  assert(Array.isArray(fields)&&fields.length>0&&new Set(fields).size===fields.length&&fields.every(f=>q.eligibleFields.includes(f)),'Choose eligible fields explicitly');
  mappings.set(key,{source:r.source,key:r.key,rowHash:q.rowHash,targetId,fields:[...fields].sort(order)});
  clearPlan();return view();
 }
 async function prepare(){
  requireIdle();assert(stage==='mapping'&&snapshot&&original,'Capture a source first');
  clearPlan();busy=true;
  try{const next=await build([...mappings.values()]);plan=next;preview=next.preview();assert(preview.sourceHash===original.sourceHash,'Captured source changed');stage='selection';}
  catch(e){clearPlan();stage='mapping';throw e;}finally{busy=false;}
  return view();
 }
 function reviewMappings(){requireIdle();assert(snapshot&&original&&stage!=='source','No captured migration');clearPlan();stage='mapping';return view();}
 function select(rowId,checked){
  requireIdle();assert(stage==='selection'||stage==='simulation','Prepare proposals before selecting');
  assert(typeof checked==='boolean'&&preview.rows.some(r=>r.rowId===rowId&&r.status==='proposed'),'Only proposed fields may be selected');
  if(checked)selected.add(rowId);else selected.delete(rowId);
  simulation=null;stage='selection';return view();
 }
 function selectPage(rowIds,checked){
  requireIdle();assert(stage==='selection'||stage==='simulation','Prepare proposals before selecting');
  assert(Array.isArray(rowIds)&&new Set(rowIds).size===rowIds.length&&typeof checked==='boolean'&&rowIds.every(id=>preview.rows.some(r=>r.rowId===id&&r.status==='proposed')),'Invalid explicit page selection');
  for(const id of rowIds){if(checked)selected.add(id);else selected.delete(id);}
  simulation=null;stage='selection';return view();
 }
 function simulate(){
  requireIdle();assert(stage==='selection'&&plan&&selected.size>0,'Choose fields before simulating');
  const ids=[...selected].sort(order),affected=new Map();
  for(const r of preview.rows.filter(r=>selected.has(r.rowId))){
   const key=correctionKey(r.record),v=affected.get(key)??{record:r.record,existingState:r.existingState,existingValue:r.existingValue,rows:[]};
   v.rows.push({rowId:r.rowId,source:r.source,value:r.value});affected.set(key,v);
  }
  const projections=plan.simulate(ids),byKey=new Map(projections.map(p=>[p.key,p]));
  const effects=[...affected].map(([key,v])=>({...copy(v),after:copy(byKey.get(key))}));
  assert(effects.every(e=>e.after),'Simulation missing selected record');
  simulation={planHash:preview.planHash,rowIds:ids,effects,selectedFields:ids.length,affectedRecords:effects.length,affectedConflicts:effects.filter(e=>e.after.state==='conflict').length,totalConflicts:projections.filter(p=>p.state==='conflict').length};
  stage='simulation';return view();
 }
 function backToSelection(){requireIdle();assert(stage==='simulation','No simulation');simulation=null;stage='selection';return view();}
 async function apply({approveGeneralScope=false}={}){
  requireIdle();assert(stage==='simulation'&&simulation&&plan&&approveGeneralScope===true,'Explicit simulation and general-scope approval required');
  assert(simulation.planHash===preview.planHash&&JSON.stringify(simulation.rowIds)===JSON.stringify([...selected].sort(order)),'Simulation no longer matches selection');
  busy=true;
  try{result=await plan.apply({approvedPlanHash:simulation.planHash,rowIds:simulation.rowIds,approveGeneralScope:true});stage='complete';selected.clear();simulation=null;return copy(result);}
  catch(e){simulation=null;selected.clear();stage='stale';throw e;}finally{busy=false;}
 }
 async function refreshPlan(){
  requireIdle();assert(stage==='stale'||stage==='selection'||stage==='simulation','No current plan to refresh');
  clearPlan();stage='mapping';return prepare();
 }
 function exportSnapshot(){assert(snapshot&&original,'Capture a local snapshot first');return JSON.stringify(copy(snapshot));}
 return Object.freeze({view,reset,capture,setMapping,prepare,reviewMappings,select,selectPage,simulate,backToSelection,apply,refreshPlan,exportSnapshot});
}
