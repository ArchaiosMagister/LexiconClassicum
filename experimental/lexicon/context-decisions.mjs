// Document-scoped explicit confirmations; never a lexical correction or
// automatic filtering of morphology. Snapshot is separate from shared journals.
export const CONTEXT_DECISION_SCHEMA='lexicon-context-decisions/1';
const copy=structuredClone;
const nonempty=v=>typeof v==='string'&&v.trim().length>0;
const anchor=t=>({start:t.start,end:t.end,exact:t.exact});
export function createContextDecisionSession({language,documentId,revision,text,review}={}){
 if(!['la','grc'].includes(language)||!nonempty(documentId)||!nonempty(revision)||typeof text!=='string'||
  review?.language!==language||review.selected!==null||!Array.isArray(review.hints))throw TypeError('Expected exact document and advisory review');
 const proposals=new Map(),scopes=new Map();let choices=new Map(),closed=false;
 const alive=()=>{if(closed)throw Error('Closed context decision session');};
 function valid(t){return Number.isInteger(t?.start)&&Number.isInteger(t?.end)&&t.start>=0&&t.end>t.start&&t.end<=text.length&&text.slice(t.start,t.end)===t.exact;}
 function add(h,l,r,a,b,traits){
  if(!valid(l)||!valid(r)||l.end>r.start||!nonempty(a?.identity)||!nonempty(b?.identity)||
   !Number.isInteger(a.sourceTagId)||!Number.isInteger(b.sourceTagId))throw Error('Invalid contextual reading anchor');
  if(traits.gap!==undefined){
   if(!Array.isArray(traits.gap)||traits.gap.length<1||traits.gap.length>2||traits.gap.some((t,i)=>!valid(t)||t.start<(i?traits.gap[i-1].end:l.end)||t.end>r.start||!Array.isArray(t.readings)||!t.readings.length||t.readings.some(v=>!nonempty(v.identity)||!Number.isInteger(v.sourceTagId))))throw Error('Invalid contextual gap evidence');
  }
  const scope=JSON.stringify([h.rule,l.start,l.end,r.start,r.end]);
  // The full original reading refs and traits are part of the key, so a
  // changed tag, order, native identity or provenance cannot silently rebind.
  const proposalId=JSON.stringify([scope,a,b,traits]);
  const p={proposalId,scope,rule:h.rule,left:anchor(l),right:anchor(r),leftReading:copy(a),rightReading:copy(b),traits:copy(traits),
   note:h.note,...(h.risks?{risks:copy(h.risks)}:{}),requiresConfirmation:true,scopeType:'document-occurrence'};
  proposals.set(proposalId,p);
  if(!scopes.has(scope))scopes.set(scope,new Set());scopes.get(scope).add(proposalId);
 }
 for(const h of review.hints){
  if(h.selected!==null||h.requiresConfirmation!==true)throw Error('Unconfirmed review required');
  if(h.rule.endsWith('-preposition-case')){
   for(const a of h.governor.readings)for(const b of h.dependent.readings)add(h,h.governor,h.dependent,a,b,{case:h.expectedCase,allowedCases:h.allowedCases??[h.expectedCase],...(h.gap?{gap:h.gap}:{}),...(h.orthography?{orthography:h.orthography}:{})});
  }else if(Array.isArray(h.pairs)){
   for(const p of h.pairs)add(h,h.left,h.right,p.left,p.right,p.traits);
  }
 }
 function at(p,offset){return offset===undefined||[p.left,p.right].some(t=>t.start<=offset&&offset<t.end);}
 function list(offset){
  alive();if(offset!==undefined&&(!Number.isInteger(offset)||offset<0||offset>=text.length))throw RangeError('Invalid occurrence offset');
  return [...proposals.values()].filter(p=>at(p,offset)).map(p=>({...copy(p),confirmed:choices.get(p.scope)===p.proposalId}));
 }
 function confirmed(offset){return list(offset).filter(p=>p.confirmed);}
 function confirm({proposalId,confirmed:explicit,replace=false}={}){
  alive();if(explicit!==true||typeof replace!=='boolean')throw Error('Explicit teacher confirmation required');
  const p=proposals.get(proposalId);if(!p)throw Error('Context proposal unavailable');
  const old=choices.get(p.scope);if(old&&old!==proposalId&&!replace)throw Error('Explicit replacement of confirmed relation required');
  choices.set(p.scope,proposalId);return {...copy(p),confirmed:true};
 }
 function revoke({proposalId,confirmed:explicit}={}){
  alive();if(explicit!==true)throw Error('Explicit teacher revocation required');
  const p=proposals.get(proposalId);if(!p||choices.get(p.scope)!==proposalId)throw Error('Confirmed contextual relation unavailable');
  return choices.delete(p.scope);
 }
 function snapshot(){alive();return {schema:CONTEXT_DECISION_SCHEMA,language,documentId,revision,text,proposalIds:[...choices.values()]};}
 function restore(saved){
  alive();if(saved?.schema!==CONTEXT_DECISION_SCHEMA||saved.language!==language||saved.documentId!==documentId||saved.revision!==revision||saved.text!==text||!Array.isArray(saved.proposalIds))throw Error('Context snapshot belongs to another document revision');
  const next=new Map();
  for(const id of saved.proposalIds){const p=proposals.get(id);if(!p||next.has(p.scope))throw Error('Context snapshot has stale or conflicting reading identities');next.set(p.scope,id);}
  choices=next;return snapshot();
 }
 return Object.freeze({list,confirmed,confirm,revoke,snapshot,restore,close(){closed=true;}});
}
