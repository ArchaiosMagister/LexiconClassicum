import {data,gold} from './link-gold.mjs';
import {pairs} from '../dependency-features.mjs';
import {contextFeatures,form} from '../link-context.mjs';
import {createWriteStream,writeFileSync} from 'node:fs';
import {once} from 'node:events';
const folds=5;
const counts=new Map();
function add(t,[,pos,f,,rel],fold){
 const key=form(t.w);
 if(!counts.has(key))counts.set(key,Array.from({length:folds},()=>new Int32Array(11)));
 const c=counts.get(key)[fold];
 const flags=[pos==='NOUN'||pos==='PROPN',pos==='ADJ',f.includes('VerbForm=Part'),f.includes('VerbForm=Fin'),
  f.includes('Case=Nom'),rel.startsWith('nsubj'),pos==='DET',pos==='ADP',pos==='PRON',rel==='amod'||rel==='nmod',true];
 flags.forEach((v,k)=>{if(v)c[k]++});
}
function table(skip){
 const result=new Map();
 for(const [w,arr] of counts){
  const totals=new Int32Array(11);
  arr.forEach((v,i)=>{if(i!==skip)v.forEach((n,j)=>{totals[j]+=n})});
  if(totals[10]>=4)result.set(w,Array.from(totals.slice(0,10),v=>Math.round(100*v/totals[10])));
 }
 return result;
}
const out=createWriteStream('build/deps/extension.csv');
for(const lang of ['la','grc']){
 let idx=0;
 for await(const {tokens,rows} of data(lang+'-train')){
  tokens.forEach((t,i)=>add(t,rows[i],idx%folds));
  idx++;
 }
}
writeFileSync('link-priors.mjs','// UD PROIEL and Perseus train, CC BY-NC-SA 3.0. See docs/dependencias.md.\nexport default new Map([\n'+[...table(-1)].map(r=>JSON.stringify(r)).join(',\n')+'\n]);\n');
const tables=Array.from({length:folds},(_,k)=>table(k));
for(const lang of ['la','grc']){
 let idx=0;
 for await(const {tokens,text,rows} of data(lang+'-train')){
  const target=gold(rows),edges=pairs(tokens,text);
  const features=contextFeatures(tokens,edges,tables[idx++%folds]);
  for(const [k,{i,j,role}] of edges.entries()){
   if(!out.write([+target.has(role+':'+i+':'+j),...features[k]].join(',')+'\n'))await once(out,'drain');
  }
 }
}
out.end();
