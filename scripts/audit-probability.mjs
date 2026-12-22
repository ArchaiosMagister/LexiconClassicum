import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
import {fit,sentences} from './fit-probability.mjs';
import {counts} from '../proiel-counts.mjs';
import {caseOf,norm} from '../probability.mjs';
import {contextRules} from '../school-engine.mjs';
const url=process.argv[2];
if(new URL(url).hostname!=='127.0.0.1')throw Error('Prueba solo en loopback');
const read=name=>sentences(readFileSync('build/ud/'+name+'.conllu','utf8'));
const browser=await chromium.launch();
try{
  const context=await browser.newContext();
  await context.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
  const page=await context.newPage();
  await page.goto(url);
  await page.waitForFunction(()=>document.querySelector('#dictionary-status').textContent.includes('72.163')&&!document.documentElement.dataset.lexiconStart);
  await page.evaluate(async()=>{
    const {resourcesReady}=await import('./local-resources.mjs');
    await Promise.all(['la','grc'].map(resourcesReady));
  });

 for(const language of ['la','grc']){
  const training=read(language+'PROIEL-train');
  assert.deepEqual(fit(training,language),counts.filter(r=>r[0]===language).map(r=>r.slice(1)));
  const signature=seq=>seq.map(t=>norm(t.word,language)).join(' ');
  const known=new Set(training.map(signature));
  let total=0,correct=0,baseline=0,won=0,lost=0;
  for(const corpus of ['PROIEL','Perseus','PROIEL-dev']){
   const all=read(language+corpus+(corpus.endsWith('-dev')?'':'-test'));
   const data=all.filter(seq=>!known.has(signature(seq)));
   const forms=[...new Set(data.flat().map(t=>t.word))],dict=new Map();
   for(let i=0;i<forms.length;i+=200){
    const words=forms.slice(i,i+200);
    const results=await page.evaluate(async({language,words})=>{
      const api=await (await import('./client-v1.mjs')).lexiconSchool();
      return (await api.analyzeWords(words,{language,order:'source'})).map(({entries,errors})=>{
       if(errors.length)throw Error(errors.join(', '));
       return entries.map(({lemma,morphos,exact,provisional,pos},lid)=>({lemma,morphos,exact,provisional,pos,lid,language}));
      });
    },{language,words});
    words.forEach((w,j)=>dict.set(w,results[j]));
   }
   const stats={sentences:all.length,overlap:all.length-data.length,tokens:data.flat().length,
     case:[0,0,0],lemma:[0,0,0]};
   for(const seq of data){
    let text='';
    const raw=seq.map(({word:w},i)=>{
      if(i)text+=' ';
      const s=text.length;text+=w;
      return {i,w,s,e:text.length,sent:0,cands:dict.get(w)};
    });
    const proposals=contextRules.probabilisticReadings(raw,text);
    const frozen=raw.map(t=>({...t,teacherEdited:true}));
    if(proposals.length)assert.deepEqual(contextRules.probabilisticReadings(frozen,text),[]);
    for(const h of proposals){
      const t=raw.find(t=>t.s===h.start),gold=seq[t.i];
      for(const field of ['case','lemma']){
        const score=h.evidence[field];
        if(!score)continue;
        const truth=field==='case'?gold.cas:norm(gold.lemma,language).replace(/\d+$/u,'');
        const first=field==='case'?caseOf(t.cands.find(c=>c.lid===h.lid).morphos[0]):norm(t.cands[0].lemma,language).replace(/\d+$/u,'');
        if(first!==truth&&score.label===truth)won++;
        if(score.label!==truth){
          if(first===truth)lost++;
          console.log('MISS',JSON.stringify({language,corpus,field,word:t.w,prev:h.evidence.previous,first,model:score.label,truth}));
        }
        const a=stats[field];
        a[0]++;a[1]+=Number(first===truth);a[2]+=Number(score.label===truth);
      }
    }
   }
   console.log('EVAL',language,corpus,JSON.stringify(stats));
   for(const [n,b,c] of [stats.case,stats.lemma]){
    total+=n;correct+=c;baseline+=b;
    if(c<b)process.exitCode=1;
   }
  }
  console.log('EVAL',language,'total',total,baseline,correct,'gained',won,'lost',lost);
  if(lost||!total||correct<=baseline||correct/total<0.90)process.exitCode=1;
 }
}finally{await browser.close()}
