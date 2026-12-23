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

// Fit support thresholds by holding out each training corpus in turn.
// Each surface contributes once per fold, including all its occurrences.
export function calibrate(folds){
 const rows=[];
 for(const [a,b] of [folds,[folds[1],folds[0]]]){
  for(const [w,{label,n}] of a){
   const test=b.get(w);
   if(label&&test)rows.push({n,ok:label===test.label});
  }
 }
 return [5,10,15,20,25,30,50,100].map(min=>{
  const sample=rows.filter(r=>r.n>=min);
  return [min,sample.length,sample.filter(r=>!r.ok).length];
 });
}
for(const lang of ['la','grc']){
 const folds=[];
 for(const corpus of ['PROIEL','Perseus']){
  const r=await fetch(sources[lang+corpus]+'train.conllu');
  if(!r.ok)throw Error(corpus+' '+r.status);
  const bytes=await r.text();
  console.log('INPUT',lang,corpus,createHash('sha256').update(bytes).digest('hex'));
  const tables=[new Map(),new Map()];
  for(const sentence of sentences(bytes))for(const t of sentence){
   if(['PUNCT','SYM','X'].includes(t.pos)||t.lemma==='_')continue;
   const w=wordKey(t.word,lang);
   for(const [i,label] of [wordKey(t.lemma,lang),t.cas].entries()){
    if(!label)continue;
    const prev=tables[i].get(w);
    tables[i].set(w,{label:!prev||prev.label===label?label:null,n:(prev?.n||0)+1});
   }
  }
  folds.push(tables);
 }
 for(let i=0;i<2;i++)console.log('FIT',lang,i,JSON.stringify(calibrate(folds.map(f=>f[i]))));
 // Store only compact evidence for unambiguous forms in both train sets.
 const evidence=[];
 for(const [w,x] of folds[0][0]){
  const y=folds[1][0].get(w);
  if(!x.label||x.label!==y?.label||Math.min(x.n,y.n)<3||x.n+y.n<12)continue;
  const l=folds[0][1].get(w),r=folds[1][1].get(w);
  const c=l?.label&&l.label===r?.label&&l.n===x.n&&r.n===y.n?l.label:'';
  if(!c&&x.n+y.n>=30)continue;
  evidence.push([w,x.label,c]);
 }
 evidence.sort(([a],[b])=>a<b?-1:a>b?1:0);
 console.log('SIZE',lang,evidence.length);
 const packed=(await import('../rank-consensus.mjs')).default;
 if(JSON.stringify(evidence)!==JSON.stringify(packed[lang]))throw Error('Evidencia no reproducible '+lang);
}
