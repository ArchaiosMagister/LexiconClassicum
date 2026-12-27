import {data,gold} from './link-gold.mjs';
import {dependencies,baselineDependencies} from '../dependencies.mjs';
import {deepStrictEqual,ok} from 'node:assert';
for(const file of process.argv.slice(2)){
 const metrics={};
 let sentences=0,positions=0;
 for await(const {tokens,text,rows} of data(file)){
  sentences++;positions+=rows.length;
  const ref=gold(rows),links=dependencies(tokens,text);
  deepStrictEqual(links.filter(d=>d.model==='links/1'),baselineDependencies(tokens,text));
  const index=new Map(tokens.map((t,i)=>[t.s,i]));
  const partners=new Set(links.map(d=>d.partnerStart));
  ok(partners.size===links.length);
  for(const kind of ['all','v','a','p']){
   const m=metrics[kind]??={gold:0,base:[0,0],added:[0,0],total:[0,0]};
   m.gold+=kind==='all'?ref.size:[...ref].filter(k=>k.startsWith(kind+':')).length;
   for(const d of links){
    if(kind!=='all'&&kind!==d.kind)continue;
    ok(!partners.has(d.nounStart));
    const hit=ref.has([d.kind,index.get(d.nounStart),index.get(d.partnerStart)].join(':'));
    for(const a of [m.total,d.model==='links/1'?m.base:m.added]){
     a[0]++;a[1]+=Number(hit);
    }
   }
  }
 }
 ok(sentences>0);
 console.log(JSON.stringify({file,sentences,positions,metrics}));
}
