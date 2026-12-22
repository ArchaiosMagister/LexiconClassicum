// UD PROIEL and Perseus, see docs/orden-ud.md. Only train files are accepted.
import {sentences} from './fit-probability.mjs';
import {features,labels,wordKey} from '../rank-features.mjs';
import {createHash} from 'node:crypto';
import {writeFileSync,mkdirSync} from 'node:fs';
const sources={
  "laPROIEL": "https://raw.githubusercontent.com/UniversalDependencies/UD_Latin-PROIEL/56e6e8c8f6b1c6388dba17c807a9da19f6141b23/la_proiel-ud-",
  "laPerseus": "https://raw.githubusercontent.com/UniversalDependencies/UD_Latin-Perseus/63aba6ffd132ea5c0f453cad901bbd4547e1e70a/la_perseus-ud-",
  "grcPROIEL": "https://raw.githubusercontent.com/UniversalDependencies/UD_Ancient_Greek-PROIEL/67c85ccd0db2cf19106a20691e4475b8e1e88047/grc_proiel-ud-",
  "grcPerseus": "https://raw.githubusercontent.com/UniversalDependencies/UD_Ancient_Greek-Perseus/b4bac91d2e3ab80cf7ba8c117d35c1656b345086/grc_perseus-ud-"
};
const add=(m,k,n=1)=>m.set(k,(m.get(k)||0)+n);
function record(m,k,v){
 if(!m.has(k))m.set(k,new Map());
 add(m.get(k),v);
}
function sorted(m){return [...m].sort((a,b)=>b[1]-a[1]);}
mkdirSync('build/rank',{recursive:true});
for(const lang of ['la','grc']){
 const training=[];
 for(const corpus of ['PROIEL','Perseus']){
  const r=await fetch(sources[lang+corpus]+'train.conllu');
  if(!r.ok)throw Error(corpus+' '+r.status);
  const bytes=await r.text();
  console.log('INPUT',lang,corpus,createHash('sha256').update(bytes).digest('hex'));
  training.push(...sentences(bytes));
 }
 const forms=new Map(),lemmas=new Map(),tags=new Map(),tri=new Map(),bi=new Map(),uni=new Map();
 const data=[];
 for(const seq of training){
  const words=[],ys=[];
  let a='^',b='^';
  for(const t of seq){
   if(['PUNCT','SYM','X'].includes(t.pos))continue;
   const w=wordKey(t.word,lang),l=wordKey(t.lemma,lang);
   if(!w||!l||l==='_')continue;
   const y=labels.indexOf(t.cas),z=y<0?'x':String(y);
   record(forms,w,l);add(lemmas,l);
   record(tags,w,y<0?t.pos:z);
   words.push(w);ys.push(y);
   add(tri,a+b+z);add(bi,b+z);add(uni,z);
   a=b;b=z;
  }
  data.push([words,ys]);
 }
 const signature=new Map();
 for(const [w,m] of tags){
  const sortedTags=sorted(m);
  if(sortedTags[0][1]>=3)signature.set(w,sortedTags.filter(x=>x[1]>=sortedTags[0][1]*.18).map(x=>x[0]).sort().join('/'));
 }
 const examples=[],support=new Map();
 for(const [words,ys] of data)ys.forEach((y,i)=>{
  if(y<0)return;
  const f=features(words,i,signature);
  f.forEach(x=>add(support,x));
  examples.push({f,y});
 });
 const weights=new Map();
 for(const [k,n] of support)if(n>=5)weights.set(k,new Float64Array(12));
 for(const e of examples)e.f=e.f.map(x=>weights.get(x)).filter(Boolean);
 let seed=76241;
 for(let epoch=0;epoch<7;epoch++){
  for(let i=examples.length-1;i>0;i--){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const j=seed%(i+1);
   [examples[i],examples[j]]=[examples[j],examples[i]];
  }
  for(const {f,y} of examples){
   const scores=[0,0,0,0,0,0];
   for(const v of f)for(let k=0;k<6;k++)scores[k]+=v[k];
   const peak=Math.max(...scores);
   let sum=0;
   for(let k=0;k<6;k++)sum+=scores[k]=Math.exp(scores[k]-peak);
   for(let k=0;k<6;k++){
    const err=(k===y?1:0)-scores[k]/sum;
    for(const v of f){
     const g=err-.001*v[k];
     v[k+6]+=g*g;
     v[k]+=.14*g/Math.sqrt(.1+v[k+6]);
    }
   }
  }
 }
 const model={signature:[...signature],tri:[...tri],bi:[...bi],uni:[...uni],
  forms:[...forms].map(([w,m])=>[w,sorted(m)]).filter(([,m])=>m[0][1]>=2),
  lemmas:sorted(lemmas).filter(x=>x[1]>=2),weights:[...weights].map(([k,v])=>[k,...Array.from(v.slice(0,6),n=>Math.round(n*100))])};
 const source=JSON.stringify(model);
 console.log('MODEL',lang,examples.length,source.length);
 writeFileSync('build/rank/'+lang+'.json',source);
}
