import {rankSentence as publishedRank,orderEntries as publishedOrder} from '../baseline-order.mjs';
import {rankSentence,orderEntries} from '../rank-order.mjs';
// Run against a private, loopback-only copy of the bundled web edition.
import {execFileSync} from 'node:child_process';
import {writeFile,readFile,readdir,mkdir} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {chromium} from 'playwright';
const [url,generator,scrinium,kibotos]=process.argv.slice(2);
if(!kibotos||new URL(url).hostname!=='127.0.0.1')throw Error('node scripts/audit-corpora.mjs http://127.0.0.1:8765/ GeneradorExamenes Scrinium Kibotos');
const read=async(...path)=>JSON.parse(await readFile(resolve(...path),'utf8'));
const banks={'grc-generador':[],'la-generador':[]};
for(const year of ['2026','2027']){
  const dir=resolve(generator,'banco-'+year);
  for(const name of (await readdir(dir)).sort()){
    if(!/-(exam|review)\.json$/u.test(name))continue;
    banks[name.startsWith('greek')?'grc-generador':'la-generador'].push(...(await read(dir,name)).map(r=>r.text));
  }
}
banks['grc-kibotos']=(await read(kibotos,'data/greek-corpus.json')).map(t=>t.text);
banks['la-scrinium']=[...new Set((await read(scrinium,'data/pau/bank.json')).exchange.bank.payload.corpus.texts.map(t=>t.latin))];
Object.assign(banks,JSON.parse(execFileSync('python3',['scripts/corpus-sources.py',scrinium,kibotos],{maxBuffer:18000000})));
import {readFileSync} from 'node:fs';
import {norm,sentences} from './fit-probability.mjs';
import {contextRules} from '../school-engine.mjs';
import {caseOf} from '../probability.mjs';
const dataset=id=>sentences(readFileSync('build/ud/'+id+'.conllu','utf8'));
let losses=0;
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
  const latin=language==='la',dict=new Map(),langs={},examples={};
  const key=w=>norm(String(w??'').trim().replace(/\d+$/u,'').replace(/æ/giu,'ae').replace(/œ/giu,'oe'),language);
  const isWord=w=>latin?/^\p{Script=Latin}[\p{Script=Latin}\p{M}]*$/u.test(w):/^\p{Script=Greek}[\p{Script=Greek}\p{M}ʼ’᾽᾿']*$/u.test(w);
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
  },latin);
  async function fill(words){
    const missing=[...new Set(words)].filter(w=>!dict.has(w));
    for(let i=0;i<missing.length;i+=160){
      const batch=missing.slice(i,i+160);
      const results=await page.evaluate(async({batch,language})=>{
       const api=await (await import('./client-v1.mjs')).lexiconSchool();
       const ours=await api.analyzeWords(batch,{language,order:'source'});
       const result=[];
       for(const [j,w] of batch.entries()){
        const their=await window.ask({word:w});
        if(ours[j].errors.length)throw Error(ours[j].errors.join(','));
        result.push([ours[j].entries.map(({lemma,pos,morphos,exact,provisional,meaning,meaningLanguage},lid)=>({lemma,pos,morphos,exact,provisional,lid,language,gloss:meaning&&meaningLanguage==='es'&&!provisional})),
          their.map(e=>({lemma:language==='la'?e.gr:e.lemme,lid:e.lid,lang:e.lang,trad:e.trad?.slice(0,55),gloss:!!e.trad&&e.lang==='es',morphos:e.formes.map(x=>x.morpho),codes:e.formes.map(x=>x.m)}))]);
       }
       return result;
      },{batch,language});
      batch.forEach((w,j)=>dict.set(w,results[j]));
    }
  }
  const signature=s=>s.map(t=>key(t.word)).join(' ');
  const otherTrain=new Set(dataset(language+'Perseus-train').map(signature));
  const known=new Set(dataset(language+'PROIEL-train').map(signature));
  for(const split of ['PROIEL-test','Perseus-test','PROIEL-dev']){
   const seqs=dataset(language+split).filter(s=>!known.has(signature(s)));
   const valid=t=>isWord(t.word)&&t.lemma!=='_'&&!['PUNCT','SYM','X'].includes(t.pos);
   await fill(seqs.flat().filter(valid).map(t=>t.word));
   const metrics=()=>({found:0,any:0,first:0,rank:0,caseAny:0,caseFirst:0,caseRank:0,gloss:0,changes:0});
   const scores=[metrics(),metrics(),metrics()];const delta={plus:0,minus:0,casePlus:0,caseMinus:0};let n=0,cases=0,amb=0,union=0;
   const extra=[0,0,0,0,0];const hybrid={lemma:[0,0,0,0],joint:[0,0,0,0]};
   const trial=[0,0,0,0,0];const independent={n:0,cases:0,lemmas:[0,0,0],joint:[0,0,0]};

   for(const seq of seqs){
    const unseen=!otherTrain.has(signature(seq));
    let text='';
    const raw=seq.map((t,i)=>{
      if(i)text+=' ';
      const s=text.length;text+=t.word;
      return {i,w:t.word,s,e:text.length,sent:0,cands:valid(t)?dict.get(t.word)[0]:[]};
    });
    for(const t of raw){
      if(t.cands.length===1){
        const c=t.cands[0];
        t.sel={lid:c.lid,morpho:c.morphos.length===1?c.morphos[0]:''};
      }
    }
    const hints=contextRules.probabilisticReadings(raw,text,contextRules.deterministicReadings(raw,text));
    const det=contextRules.deterministicReadings(raw,text);
    const priority=[...hints,...det];
    const safe=new Map(rankSentence(raw,text,priority,{profile:'balanced'}).map(h=>[h.start,h]));
    const cautious=new Map(rankSentence(raw,text,priority,{profile:'cautious'}).map(h=>[h.start,h]));
    const previous=new Map(publishedRank(raw,text,priority).map(h=>[h.start,h]));
    const ranking=new Map(rankSentence(raw,text,priority).map(h=>[h.start,h]));
    const words=seq.filter(valid).map(t=>t.word);
    const indices=words.map((w,i)=>dict.get(w)[1].length>1||dict.get(w)[1][0]?.morphos.length>1?i:-1).filter(i=>i>=0);
    const chosen=latin&&indices.length?await page.evaluate(async({words,indices})=>Promise.all(indices.map(index=>window.ask({ctx:{words,index}}))),{words,indices}):[];
    let idx=-1;
    for(const [i,t] of seq.entries()){
     if(!valid(t))continue;
     idx++;n++;if(t.cas)cases++;
     const pair=dict.get(t.word),gold=key(t.lemma);
     const ours=[...det,...hints].find(h=>h.start===raw[i].s),theirs=chosen[indices.indexOf(idx)];
     if(pair.some(es=>es.some(e=>key(e.lemma)===gold)))union++;
     const got=[],casesHit=[];
     const update=ranking.get(raw[i].s);
     const baseline=publishedOrder(pair[0],t.word,language);
     const ranked=orderEntries(pair[0],t.word,language);
     if(ranked.length!==pair[0].length||ranked.some(e=>!pair[0].includes(e)))throw Error('Pérdida de candidatos');
     for(const [k,entries] of [baseline,pair[1],ranked].entries()){
      const score=scores[k],hint=k===1?theirs:k===2?(ours||update):(ours||previous.get(raw[i].s));
      const best=entries.find(e=>e.lid===hint?.lid)??entries[0];
      const first=key(entries[0]?.lemma)===gold,rank=key(best?.lemma)===gold;
      got.push(rank);
      score.found+=+entries.some(e=>!!e.lemma);
      score.gloss+=+entries.some(e=>e.gloss);
      score.any+=+entries.some(e=>key(e.lemma)===gold);
      score.first+=+first;score.rank+=+rank;
      score.changes+=+(best!==entries[0]);
      if(t.cas){
       const morph=k===1?best?.morphos[best.codes.indexOf(theirs?.morpho)]:ours?.morpho;
       const predicted=k===1?caseOf(morph):ours?.evidence?.case?.label||caseOf(morph)||(k===2?update?.case:previous.get(raw[i].s)?.case);
       score.caseAny+=+entries.some(e=>key(e.lemma)===gold&&e.morphos.some(m=>caseOf(m)===t.cas));
       score.caseFirst+=+(first&&caseOf(entries[0]?.morphos[0])===t.cas);
       casesHit.push(rank&&(predicted||caseOf(best?.morphos[0]))===t.cas);score.caseRank+=+casesHit.at(-1);
      }
     }
     const firstLost=key(baseline[0]?.lemma)===gold&&key(ranked[0]?.lemma)!==gold;
     const lost=firstLost||got[0]&&!got[2]||t.cas&&casesHit[0]&&!casesHit[2];
     if(lost){losses++;console.log('REGRESSION',language,split,n,raw[i-1]?.w,t.word,t.lemma,t.cas,update?.case,update?.caseConsensus);}
     const h=safe.get(raw[i].s),view=orderEntries(pair[0],t.word,language,{profile:'balanced'});
     const top=view.find(e=>e.lid===(ours||h)?.lid)??view[0];
     const ok=key(top?.lemma)===gold;
     const joint=ok&&(ours?.evidence?.case?.label||caseOf(ours?.morpho)||h?.case||caseOf(top?.morphos[0]))===t.cas;
     if(ok!==got[0])trial[ok?0:1]++;
     if(t.cas&&joint!==casesHit[0])trial[joint?2:3]++;
     if(key(baseline[0]?.lemma)===gold&&key(view[0]?.lemma)!==gold)trial[4]++;
     // Counterfactual only. Require agreement with Lexicon's experimental
     // profile and retain any explicit priority. Never compare IDs across engines.
     const remote=pair[1].find(e=>e.lid===theirs?.lid)??pair[1][0];
     const remoteCase=caseOf(remote?.morphos[remote.codes.indexOf(theirs?.morpho)])||caseOf(remote?.morphos[0]);
     const agree=!ours&&!!top?.lemma&&key(top.lemma)===key(remote?.lemma);
     const agreedCase=agree&&remoteCase&&(h?.case||caseOf(top?.morphos[0]))===remoteCase;
     for(const [name,base,external,combined] of [
       ['lemma',got[2],got[1],agree?ok:got[2]],
       ['joint',casesHit[2],casesHit[1],agreedCase?joint:casesHit[2]]]){
       if(name==='joint'&&!t.cas)continue;
       if(external!==base)hybrid[name][external?0:1]++;
       if(combined!==base)hybrid[name][combined?2:3]++;
     }
     const ch=cautious.get(raw[i].s),cv=orderEntries(pair[0],t.word,language,{profile:'cautious'});
     const cb=cv.find(e=>e.lid===(ours||ch)?.lid)??cv[0];
     const cl=key(cb?.lemma)===gold;
     const cj=cl&&(ours?.evidence?.case?.label||caseOf(ours?.morpho)||ch?.case||caseOf(cb?.morphos[0]))===t.cas;
     if(cl!==got[2])extra[cl?1:0]++;
     if(t.cas&&cj!==casesHit[2])extra[cj?3:2]++;
     if(key(cv[0]?.lemma)===gold&&key(ranked[0]?.lemma)!==gold)extra[4]++;
     if(unseen){
      independent.n++;
      if(t.cas)independent.cases++;
      got.forEach((v,k)=>independent.lemmas[k]+=+v);
      casesHit.forEach((v,k)=>independent.joint[k]+=+v);
     }
     if(got[0]!==got[2])delta[got[2]?'plus':'minus']++;
     if(t.cas&&casesHit[0]!==casesHit[2])delta[casesHit[2]?'casePlus':'caseMinus']++;
     if(pair.some(es=>new Set(es.map(e=>key(e.lemma))).size>1))amb++;

    }
   }
   console.log('SCORE',JSON.stringify({language,split,n,cases,amb,scores,delta,trial,extra,hybrid,independent}));
  }
  for(const [name,passages] of Object.entries(banks)){
    if(!name.startsWith(language+'-'))continue;
    const tokens=passages.join(' ').normalize('NFC').match(latin?/\p{Script=Latin}[\p{Script=Latin}\p{M}]*/gu:/\p{Script=Greek}[\p{Script=Greek}\p{M}]*[ʼ’᾽᾿']?/gu);
    await fill(tokens);
    for(const w of tokens){for(const e of dict.get(w)[1]){langs[e.lang]=(langs[e.lang]||0)+1;if(e.trad)examples[e.lang]??=[e.lemma,e.trad];}}
    const coverage=[0,1].map(k=>['lemma','gloss','morphos','trad'].map(field=>tokens.filter(w=>dict.get(w)[k].some(e=>field==='morphos'?e.morphos.some(Boolean):!!e[field])).length));
    console.log('BANK',JSON.stringify({name,n:tokens.length,coverage}));
  }
  console.log('LANG',language,JSON.stringify({langs,examples}));
 }
}finally{await browser.close()}

if(losses)throw Error('Regresiones individuales: '+losses);
