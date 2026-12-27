import {pairs} from './dependency-features.mjs';
import models from './dependency-model.mjs';

import extension from './link-extension.mjs';
import table from './link-priors.mjs';
import {contextFeatures,form} from './link-context.mjs';

const names={v:'Sujeto y verbo personal',a:'Sustantivo y adjetivo',p:'Sustantivo y participio'};
function score(features,role,source){
 const {bias,trees}=source[role];
 let value=bias;
 for(let node of trees){
  while(Array.isArray(node))node=features[node[0]]<=node[1]?node[2]:node[3];
  value+=node;
 }
 return 1/(1+Math.exp(-value));
}
export function rankedPairs(edges,source=models){
 const groups=new Map();
 for(const edge of edges){
  const key=edge.role+edge.j;
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push({...edge,score:score(edge.features,edge.role,source)});
 }
 for(const group of groups.values())group.sort((a,b)=>b.score-a.score);
 return groups;
}
const threshold={v:.78,a:.77,p:.72};
function original(tokens,edges){
 const out=[];
 for(const [best,other] of rankedPairs(edges).values()){
  const {i,j,role,score}=best;
  const distance=Math.abs(i-j);
  const minimum=role==='a'&&distance>1 ? .67 : threshold[role];
  if(score<minimum||other&&score-other.score<.2)continue;
  const n=tokens[i],partner=tokens[j];
  out.push({kind:role,label:names[role],nounStart:n.s,nounEnd:n.e,partnerStart:partner.s,partnerEnd:partner.e,
   distance,score:Math.round(score*1000)/1000,certified:false,model:'links/1'});
 }
 // A homograph cannot be suggested as two distinct modifiers or predicates.
 const seen=new Set(),conflicts=new Set();
 for(const h of out){
  if(seen.has(h.partnerStart))conflicts.add(h.partnerStart);
  seen.add(h.partnerStart);
 }
 return out.filter(h=>!conflicts.has(h.partnerStart)&&!seen.has(h.nounStart));
}

// Determiners and ordinals vary in their treatment across treebanks.
const marginal=new Set(`totus multus omnis universus alter unus nullus solus tantus quantus alius uter uterque ambo meus tuus suus noster vester primus secundus tertius quartus quintus sextus septimus octavus nonus decimus
πρῶτος δεύτερος τρίτος τέταρτος πέμπτος ἕκτος ἕβδομος ὄγδοος ἔνατος δέκατος ἐμός σός ἡμέτερος ὑμέτερος ὅλος ἴδιος πᾶς`.split(/\s+/).map(form));
export function baselineDependencies(tokens,text){
 return original(tokens,pairs(tokens,text));
}

// Never let a secondary suggestion displace an existing link.
export function dependencies(tokens,text){
 const edges=pairs(tokens,text);
 const baseline=original(tokens,edges);
 if(!edges.length)return baseline;
 const occupied=new Set(baseline.map(h=>h.partnerStart));
 const heads=new Set(baseline.map(h=>h.nounStart));
 const enriched=contextFeatures(tokens,edges,table);
 const groups=rankedPairs(edges.map((e,i)=>({...e,features:enriched[i]})),extension);
 const extra=[];
 for(const [best,other] of groups.values()){
  const {i,j,role,score}=best,n=tokens[i],partner=tokens[j];
  if(occupied.has(n.s)||occupied.has(partner.s)||heads.has(partner.s))continue;
  if(score<(role==='p' ? .85 : .90)||other&&score-other.score<.25)continue;
  if(role==='a'&&partner.cands.some(c=>marginal.has(form(String(c?.lemma||'')))))continue;
  // Latin subject additions did not maintain precision on ITTB.
  if(role==='v'&&(other&&score<.93||!/\p{Script=Greek}/u.test(partner.w)||Math.abs(i-j)>3))continue;
  extra.push({kind:role,label:names[role],nounStart:n.s,nounEnd:n.e,partnerStart:partner.s,partnerEnd:partner.e,
   distance:Math.abs(i-j),score:Math.round(score*1000)/1000,certified:false,model:'links/2'});
 }
 const seen=new Set(),conflicts=new Set();
 for(const h of extra){
  if(seen.has(h.partnerStart))conflicts.add(h.partnerStart);
  seen.add(h.partnerStart);
 }
 return baseline.concat(extra.filter(h=>!conflicts.has(h.partnerStart)&&!seen.has(h.nounStart)));
}
