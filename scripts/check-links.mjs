import {data,gold} from './link-gold.mjs';
import {dependencies,rankedPairs} from '../dependencies.mjs';
import {pairs} from '../dependency-features.mjs';
import {contextRules} from '../school-engine.mjs';
const blind=process.argv[2]==='blind';
if(blind&&(process.env.BINS||process.env.DEBUG))throw Error('Aggregate results only');
for(const file of blind?['la-la_circse','la-la_udante','grc-grc_ptnk']:['la-dev','grc-dev']){
 const metrics={},bins={};
 let sentences=0,positions=0;
 const paired={wins:0,losses:0,other:0};
 for await(const {tokens,text,rows} of data(file)){
  sentences++;positions+=tokens.length;
  const ref=gold(rows),edges=pairs(tokens,text),groups=rankedPairs(edges);
  const links=dependencies(tokens,text),ids=new Map(tokens.map((t,i)=>[t.s,i]));
  const systems={previous:new Set(),nearest:new Set(),model:new Set(),sameTargets:new Set()};
  const spans=[],prior=contextRules.deterministicReadings(tokens,text);
  const proposals=contextRules.probabilisticReadings(tokens,text,prior,spans);
  for(const s of spans)if(!s.mood)systems.previous.add('p:'+ids.get(s.anchorStart)+':'+ids.get(s.targetStart));
  for(const h of proposals){
   const a=h.evidence.syntax;
   if(!a)continue;
   const i=ids.get(a.start),j=ids.get(h.start);
   if(a.kind==='subject')systems.previous.add('v:'+i+':'+j);
   if(a.kind==='nominative')systems.previous.add('v:'+j+':'+i);
   if(a.kind==='agreement'){
    const first=tokens[i].cands.some(c=>c.pos==='n');
    systems.previous.add('a:'+(first?i+':'+j:j+':'+i));
   }
  }
  const nearest=new Map();
  for(const [key,g] of groups){
   const {i,j,role,score}=g[0],distance=e=>Math.abs(e.i-e.j);
   const closest=g.slice().sort((a,b)=>distance(a)-distance(b)||a.i-b.i)[0];
   const edge=role+':'+closest.i+':'+j;
   nearest.set(key,edge);systems.nearest.add(edge);
   if(process.env.BINS){
    const bin=role+Math.floor(score*10);
    const stat=bins[bin]??=[0,0];stat[0]++;stat[1]+=+ref.has(role+':'+i+':'+j);
   }
  }
  for(const h of links){
   const i=ids.get(h.nounStart),j=ids.get(h.partnerStart);
   systems.model.add(h.kind+':'+i+':'+j);
   const fallback=nearest.get(h.kind+j),link=h.kind+':'+i+':'+j;
   systems.sameTargets.add(fallback);
   if(link!==fallback){
    if(ref.has(link)&&!ref.has(fallback))paired.wins++;
    else if(!ref.has(link)&&ref.has(fallback))paired.losses++;
    else paired.other++;
   }
  }
  for(const [method,set] of Object.entries({gold:ref,...systems})){
   for(const edge of set){
    const [role,i,j]=edge.split(':');
    for(const k of ['all',role,...(Math.abs(i-j)>=2?['separated']:[]),...(Math.abs(i-j)>=4?['far']:[])]){
     const count=(metrics[k]??={})[method]??=[0,0];
     count[0]++;count[1]+=+ref.has(edge);
    }
   }
  }
 }
 console.log(JSON.stringify({file,sentences,positions,paired,metrics,...(process.env.BINS?{bins}:{})}));
}
