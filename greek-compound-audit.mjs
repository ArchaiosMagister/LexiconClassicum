// Compare decomposed readings to DIRECT Eulexis lemma identities. Never select one.
import {compoundProposals} from './lexicon-compounds.mjs';
import {greekLookupKeys} from './lexicon-normalizers.mjs';
import {greekIdentity,parseEncoded} from './greek-paradigm-audit.mjs';
const inc=(m,k,n=1)=>m[k]=(m[k]??0)+n;
const add=(m,k,v)=>{if(!m.has(k))m.set(k,new Set());m.get(k).add(v);};
export function auditCompounds(files,betaToUni){
 const ids=new Map(),index=new Map(),exactIndex=new Map(),directSeen=new Set(),compounds=new Map();
 for(const f of files)if(/^data\/l\/\d+\.txt$/u.test(f.path))for(const line of f.text.split('\n')){
  if(!line)continue;
  const [id,beta]=line.split('\t'),n=parseInt(id,36),head=betaToUni(beta);
  ids.set(n,{beta,head});add(index,greekLookupKeys(head).editorial,n);add(exactIndex,greekIdentity(head),n);
 }
 function candidate(a){
  if(compounds.has(a.identity))return compounds.get(a.identity);
  const base=ids.get(a.id)?.head??'',prefixes=a.pre.split(',').filter(Boolean).map(betaToUni);
  const proposals=compoundProposals(base,prefixes),hits=new Set(),exact=new Set();
  for(const p of proposals){
   for(const id of index.get(greekLookupKeys(p).editorial)??[])if(id!==a.id)hits.add(id);
   for(const id of exactIndex.get(greekIdentity(p))??[])if(id!==a.id)exact.add(id);
  }
  const c={pre:a.pre,proposals:proposals.length,hits,exact,shared:new Set(),sharedRows:0,readings:0};
  compounds.set(a.identity,c);return c;
 }
 let compoundReadings=0,sharedReadings=0,allRows=0;
 for(const f of files)if(/^data\/f\/\d+\.txt$/u.test(f.path))for(const line of f.text.split('\n')){
  if(!line)continue;
  allRows++;
  const tab=line.indexOf('\t'),analyses=[...new Set(line.slice(tab+1).split(';'))].map(parseEncoded);
  const byTag=new Map();
  for(const a of analyses)if(!a.pre){directSeen.add(a.id);add(byTag,a.tagId,a.id);}
  for(const a of analyses)if(a.pre){
   const c=candidate(a);c.readings++;compoundReadings++;
   let shared=false;
   for(const direct of byTag.get(a.tagId)??[])if(c.hits.has(direct)){c.shared.add(direct);shared=true;}
   if(shared){c.sharedRows++;sharedReadings++;}
  }
 }
 const report={lemmaIds:ids.size,formRows:allRows,directIds:directSeen.size,compoundIdentities:compounds.size,compoundReadings,sharedReadings,classification:{},multipleDirectHeadCandidates:0,multipleSharedIdentities:0,byPrefix:{}};
 for(const c of compounds.values()){
  const hits=[...c.hits].filter(id=>directSeen.has(id)),exact=[...c.exact].filter(id=>directSeen.has(id));
  const status=c.shared.size?'same-form-and-tag':exact.length?'exact-head-only':hits.length?'editorial-head-only':c.proposals?'no-direct-head':'no-proposal';
  inc(report.classification,status);
  if(hits.length>1)report.multipleDirectHeadCandidates++;
  if(c.shared.size>1)report.multipleSharedIdentities++;
  const p=report.byPrefix[c.pre]??={identities:0,shared:0,unresolved:0};p.identities++;
  if(c.shared.size)p.shared++;else if(!hits.length)p.unresolved++;
 }
 report.byPrefix=Object.fromEntries(Object.entries(report.byPrefix).sort((a,b)=>b[1].identities-a[1].identities||a[0].localeCompare(b[0])).slice(0,40));
 return report;
}
