import consensus from '../rank-consensus.mjs';
import {wordKey} from '../rank-features.mjs';
import {caseOf} from '../probability.mjs';
import {chromium} from 'playwright';
import {readFileSync,writeFileSync} from 'node:fs';
import {sentences,norm} from './fit-probability.mjs';
const url='http://127.0.0.1:8965/LexiconClassicum/';
const train=process.argv.includes('--train'),table={};
const browser=await chromium.launch();
try{
 const page=await browser.newPage();
 await page.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
 await page.goto(url);
 await page.evaluate(async()=>{const {resourcesReady}=await import('./local-resources.mjs');await Promise.all(['la','grc'].map(resourcesReady))});
 for(const lang of ['la','grc']){
  const load=(name,split)=>sentences(readFileSync('build/ud/'+lang+name+'-'+split+'.conllu','utf8'));
  const names=['PROIEL','Perseus'];
  const signature=s=>s.map(t=>norm(t.word,lang).replace(/æ/g,'ae').replace(/œ/g,'oe')).join(' ');
  const known=new Set(names.flatMap(n=>load(n,'train').map(signature)));
  const dict=new Map();
  await page.evaluate(async latin=>{
   window.worker?.terminate();
   const w=window.worker=new Worker(latin?'/lector-latino/lexworker.js':'/lector-griego/grworker.js');
   const calls=new Map();let seq=0;
   await new Promise((ok,fail)=>{
    w.onerror=e=>fail(Error(e.message));
    w.onmessage=({data:d})=>{
     if(d.type==='ready')return ok();
     if(d.type==='error')return fail(Error(d.message));
     const [resolve,reject]=calls.get(d.id);calls.delete(d.id);
     d.error?reject(Error(d.error)):resolve(d.result);
    };
   });
   window.ask=body=>new Promise((resolve,reject)=>{calls.set(++seq,[resolve,reject]);w.postMessage({id:seq,...body})});
  },lang==='la');
  if(train){
   const key=w=>wordKey(w,lang);
   const samples=new Map(consensus[lang].map(([w])=>[w,[]]));
   for(const name of names){
    const count=new Map();
    for(const seq of load(name,'train')){
     const words=seq.map(t=>t.word).filter(w=>/^\p{L}[\p{L}\p{M}ʼ’᾽᾿']*$/u.test(w));
     words.forEach((word,index)=>{
      const w=key(word),n=count.get(w)||0;
      if(n>=3||!samples.has(w))return;
      samples.get(w).push({words,index,word});
      count.set(w,n+1);
     });
    }
   }
   table[lang]=[];
   for(const [w,lemma,cas] of consensus[lang]){
    if(!cas)continue;
    const contexts=samples.get(w);
    if(contexts.length!==6)continue;
    const readings=await page.evaluate(async({contexts,lang})=>Promise.all(contexts.map(async({word,words,index})=>{
     const entries=await window.ask({word});
     const ambiguous=entries.length>1||entries[0]?.formes.length>1;
     const vote=lang==='la'&&ambiguous?await window.ask({ctx:{words,index}}):null;
     const entry=vote?entries.find(e=>e.lid===vote.lid):entries[0];
     if(!entry||lang==='la'&&ambiguous&&!vote)return null;
     const form=vote?entry.formes.find(f=>f.m===vote.morpho):entry.formes[0];
     return [lang==='la'?entry.gr:entry.lemme,form?.morpho];
    })),{contexts,lang});
    if(cas&&readings.every(r=>r?.[0]&&key(r[0])===lemma&&caseOf(r[1])===cas))
     table[lang].push([w,lemma,cas]);
   }
   console.log(lang,table[lang].length,table[lang].filter(r=>r[2]).length);
   continue;
  }
  const holdout=process.argv.includes('--holdout');
  if(holdout&&lang==='la'){
   for(const name of [...names,'ITTB','LLCT','Dev'])
    for(const s of load(name,'test'))known.add(signature(s));
  }
  const tests=holdout?(lang==='la'?['ITTBDev','LLCTDev']:[]):process.argv.includes('--latin-dev')?(lang==='la'?['Dev']:[]):
   process.argv.includes('--extra')?(lang==='la'?['ITTB','LLCT']:['Dev']):names;
  for(const name of tests){
   const data=load(name,'test').filter(s=>!known.has(signature(s)));
   if(holdout)for(const seq of data)known.add(signature(seq));
   const valid=t=>(lang==='la'?/^\p{Script=Latin}[\p{Script=Latin}\p{M}]*$/u:/^\p{Script=Greek}[\p{Script=Greek}\p{M}ʼ’᾽᾿']*$/u).test(t.word)&&t.lemma!=='_'&&!['X','PUNCT','SYM'].includes(t.pos);
   const forms=[...new Set(data.flat().filter(valid).map(t=>t.word))].filter(w=>!dict.has(w));
   console.log(lang,name,data.length,forms.length);
   for(let i=0;i<forms.length;i+=160){
    const batch=forms.slice(i,i+160);
    const rows=await page.evaluate(async({batch,lang})=>{
     const api=await (await import('./client-v1.mjs')).lexiconSchool();
     const ours=await api.analyzeWords(batch,{language:lang,order:'source'});
     return Promise.all(batch.map(async(word,j)=>{
      if(ours[j].errors.length)throw Error(ours[j].errors.join(','));
      return [ours[j].entries.map(({lemma,pos,morphos,exact,provisional},lid)=>({lemma,pos,morphos,exact,provisional,lid,language:lang})),await window.ask({word})];
     }));
    },{batch,lang});
    batch.forEach((w,j)=>dict.set(w,rows[j]));
   }
   const start=performance.now();
   for(const seq of data){
    const words=seq.filter(valid).map(t=>t.word);
    let index=0;
    for(const t of seq.filter(valid)){
     [t.cands,t.external]=dict.get(t.word);
     t.index=index++;
    }
    const indices=seq.filter(t=>lang==='la'&&(t.external?.length>1||t.external?.[0]?.formes.length>1)).map(t=>t.index);
    if(indices.length){
     const votes=await page.evaluate(({indices,words})=>Promise.all(indices.map(index=>window.ask({ctx:{words,index}}))),{indices,words});
     for(const t of seq)if(indices.includes(t.index))t.vote=votes[indices.indexOf(t.index)];
    }
   }
   console.log('context ms',performance.now()-start);
   writeFileSync('build/ud/'+lang+name+'.json',JSON.stringify(data));
  }
 }
 if(train)writeFileSync('rank-reader.mjs','// UD train + Genuensis. See docs/orden-ud.md.\nexport default '+JSON.stringify(table)+';\n');
}finally{await browser.close()}
