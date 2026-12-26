import {readFileSync,writeFileSync} from 'node:fs';

import {wordKey} from '../rank-features.mjs';
import {caseOf} from '../probability.mjs';
import * as current from '../rank-order.mjs';
import * as rules from '../school-context.mjs';
// --baseline points to a frozen pre-change module for timing comparisons.
// Otherwise reproduce the previous pattern profile with the same scoring code.
const file=process.argv.indexOf('--baseline');
const before=file>0?await import(process.argv[file+1]):{
 rankSentence:(t,s,p)=>current.rankSentence(t,s,p,{profile:process.argv.includes('--reader')?'reader':'patterns'})
};
const changes=[];
function context(api,tokens,text){
 const det=api.deterministicReadings(tokens,text);
 return [...api.probabilisticReadings(tokens,text,det),...det,...api.editorialGreek(text)];
}
for(const name of process.argv.includes('--holdout')?['laITTBDev','laLLCTDev']:['laPROIEL','laPerseus','grcPROIEL','grcPerseus','laITTB','laLLCT','grcDev','laDev']){
 const lang=name.slice(0,name.startsWith('la')?2:3),key=w=>wordKey(w||'',lang);
 const data=JSON.parse(readFileSync('build/ud/'+name+'.json','utf8'));
 const rows=data.map(seq=>{
  let text='';
  const tokens=seq.map(({word:w,cands=[]},i)=>{
   if(i)text+=' ';
   const s=text.length;text+=w;
   const c=cands.length===1?cands[0]:null;
   return {i,w,s,e:text.length,sent:0,cands,sel:c?{lid:c.lid,morpho:c.morphos.length===1?c.morphos[0]:''}:null};
  });
  return {seq,text,tokens};
 });
 const run=api=>rows.map(({tokens,text})=>{
  const prior=context(rules,tokens,text);
  return [...prior,...api.rankSentence(tokens,text,prior)];
 });
 const a=run(before),b=run(current);
 let sharedGain=0,otherLemma=0,otherCase=0,lg=0,ll=0,caseLoss=0,n=0,cases=0,gain=0,loss=0,lemmas=0,joint=0;
 rows.forEach(({seq,text,tokens},j)=>{
  for(const [i,t] of seq.entries()){
   if(!t.cands)continue;
   n++;
   const start=tokens[i].s,first=current.orderEntries(t.cands,t.word,lang)[0];
   const predict=rank=>{
    const h=rank[j].find(x=>x.start===start);
    const c=t.cands.find(c=>c.lid===h?.lid)??first;
    return [key(c?.lemma),h?.evidence?.case?.label||h?.case||caseOf(h?.morpho)||caseOf(c?.morphos[0])];
   };
   const [l,x]=predict(a),[m,y]=predict(b);
   const gold=key(t.lemma),ok=l===gold,now=m===gold;
   const e=t.external.find(r=>r.lid===t.vote?.lid)??t.external[0];
   const external=key(lang==='la'?e?.gr:e?.lemme);
   const form=e?.formes.find(f=>f.m===t.vote?.morpho)??e?.formes[0];
   if(external===gold&&!ok)otherLemma++;
   if(external===gold&&ok&&t.cas&&caseOf(form?.morpho)===t.cas&&x!==t.cas)otherCase++;
   if(!ok&&now)lg++;
   if(ok&&!now)ll++;
   const externalCase=caseOf(form?.morpho);
   if(now&&external===gold&&(!ok||t.cas&&x!==t.cas&&y===t.cas&&externalCase===t.cas))sharedGain++;
   if(l!==m||x!==y)changes.push({name,j,i,word:t.word,l,m,x,y,gold,cas:t.cas,ok,now,external,externalCase});

   if(ok)lemmas++;
   if(!t.cas)continue;
   cases++;
   if(ok&&x===t.cas)joint++;
   if(x===t.cas&&y!==t.cas)caseLoss++;
   if(x===y&&l===m)continue;
   if(ok&&x===t.cas)loss++;
   if(now&&y===t.cas)gain++;
  }
 });
 const times=[[],[]];
 for(let i=0;i<(process.argv.includes('--quick')?0:10);i++){
  const k=[0,1,1,0][i%4],start=performance.now();
  run([before,current][k]);
  times[k].push(performance.now()-start);
 }
 console.log({name,n,lemmas,cases,joint,sharedGain,otherLemma,otherCase,lg,ll,gain,loss,caseLoss,ms:times.map(a=>a.sort((x,y)=>x-y)[2]?.toFixed(2))});
 if(loss||ll||caseLoss)process.exitCode=1;
}
writeFileSync(process.argv.includes('--holdout')?'build/ud/changes-holdout.json':'build/ud/changes.json',JSON.stringify(changes,null,2));
