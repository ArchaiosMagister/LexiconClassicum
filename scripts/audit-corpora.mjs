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
const target=process.argv[6]||'build/audit';
const totals=[];
await mkdir(dirname(target),{recursive:true});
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
  for(const [bank,passages] of Object.entries(banks)){
    const language=bank.split('-')[0];
    const tokens=passages.join(' ').normalize('NFC').match(language==='la'?/\p{Script=Latin}[\p{Script=Latin}\p{M}]*/gu:/\p{Script=Greek}[\p{Script=Greek}\p{M}]*[ʼ’᾽᾿']?/gu);
    const forms=[...new Set(tokens)].sort(),report=new Map();
    for(let i=0;i<forms.length;i+=200){
      const batch=forms.slice(i,i+200);
      const result=await page.evaluate(async({language,batch,shared})=>{
        if(shared){
          const api=await (await import('./client-v1.mjs')).lexiconSchool();
          const results=await api.analyzeWords(batch,{language});
          return results.map(({entries,errors})=>{
            if(errors.length)throw Error(errors.join(', '));
            const usable=entries.filter(e=>e.lemma&&e.meaning);
            const es=usable.some(e=>e.meaningLanguage==='es'&&!e.provisional);
            return {readings:entries.map(({lemma,pos,morphos,sourceId,schoolId,exact,provisional})=>({lemma,pos,morphos,sourceId,schoolId,exact,provisional})),rows:entries.map(e=>[e.lemma,e.meaning,e.provisional?'ia':e.meaningLanguage,e.sourceId,e.pos,e.source,e.exact]),direct:false,lemma:entries.some(e=>e.lemma),es,review:!es&&usable.some(e=>e.provisional),english:!es&&usable.some(e=>e.meaningLanguage==='en'),gloss:usable.length>0};
          });
        }
        const {lexicon:l}=await import('./app-lexicon.mjs');
        const {vocabulary}=await import('./vocabulary-client.mjs');
        const {latinVariants,expandGreek}=await import('./recovery.mjs');
        const queries=batch.map(w=>language==='la'?w:expandGreek(w));
        const items=await l.analyzeWords(queries,{language,resolveDictionary:true});
        const direct=items.map((a,i)=>batch[i]===queries[i]&&a.candidates.some(c=>c.lemma));
        for(const a of items){
          if(a.status==='unavailable')throw Error(a.error);
          if(language==='la'&&!a.candidates.length)for(const alt of latinVariants(a.input)){
            const x=await l.core.analyze(alt,{language});
            a.candidates.push(...x.candidates);
          }
        }
        const {rows,errors}=await vocabulary(items,language);
        if(errors.length)throw Error(errors.join(', '));
        return rows.map((rows,i)=>{
          const glosses=rows.filter(r=>r.meaning&&r.lemma);
          const es=glosses.some(r=>!r.provisional&&r.meaningLanguage!=='en');
          return {rows:rows.map(r=>[r.lemma,r.meaning,r.provisional?'ia':r.meaningLanguage||'es',items[i].candidates[r.index]?.sourceId??r.lexicalId,r.pos,r.source,items[i].candidates[r.index]?.exact]),direct:direct[i],lemma:rows.some(r=>r.lemma),es,review:!es&&glosses.some(r=>r.provisional),
            english:!es&&glosses.some(r=>r.meaningLanguage==='en'),gloss:!!glosses.length};
        });
      },{batch,language,shared:process.env.SHARED==='1'});
      batch.forEach((v,j)=>report.set(v,result[j]));
    }
    if(process.env.SHARED==='1'){
      const {contextRules,suggestUnits,identifyPeople,rankSentence}=await import('../school-engine.mjs');
      let ranked=0,probabilistic=0,complete=0,checked=0,proposed=0,units=0,people=0;
      for(const source of passages){
        const text=source.normalize('NFC');
        const pattern=language==='la'?/\p{Script=Latin}[\p{Script=Latin}\p{M}]*/gu:/\p{Script=Greek}[\p{Script=Greek}\p{M}]*[ʼ’᾽᾿']?/gu;
        let sent=0,last=0;
        const raw=Array.from(text.matchAll(pattern),({0:w,index:s},i)=>{
          const cands=report.get(w).readings.map((c,id)=>({...c,lid:id+1,language}));
          if(/[.;:?!·]/u.test(text.slice(last,s)))sent++;
          last=s+w.length;
          const sel=cands.length===1?{lid:1,morpho:cands[0].morphos.length===1?cands[0].morphos[0]:''}:null;
          return {i,w,s,e:last,sent,cands,sel,language};
        });
        const before=JSON.stringify(raw);
        const context=contextRules.contextualReadings(raw,text);
        const prior=contextRules.deterministicReadings(raw,text);
        const extra=contextRules.probabilisticReadings(raw,text,prior);
        if(JSON.stringify(prior)!==JSON.stringify(context.filter(h=>!h.evidence?.model)))throw Error('Cambio en reglas previas '+bank);
        for(const h of extra){
          if(prior.some(p=>p.start===h.start)||h.certified||!raw.some(t=>t.s===h.start&&t.cands.some(c=>c.lid===h.lid&&c.lemma===h.lemma)))throw Error('Propuesta incompatible '+bank);
        }
        if(extra.length&&contextRules.probabilisticReadings(raw.map(t=>({...t,teacherEdited:true})),text).length)throw Error('Cambio docente '+bank);
        probabilistic+=extra.length;
        complete+=extra.filter(h=>h.morpho).length;
        const order=rankSentence(raw,text,[...extra,...prior,...contextRules.editorialGreek(text)]);
        ranked+=order.length;
        if(order.length&&rankSentence(raw.map(t=>({...t,teacherEdited:true})),text).length)throw Error('Orden alterado en fichas corregidas '+bank);
        const positions=new Map(raw.map(t=>[t.s,t]));
        for(const h of order){
          const t=positions.get(h.start);
          const c=t?.cands.find(c=>c.lid===h.lid&&c.lemma===h.lemma);
          if(!c||h.certified||t.sel?.morpho||t.e!==h.end||h.morpho&&!c.morphos.includes(h.morpho))throw Error('Orden sin respaldo '+bank);
        }
        for(const h of context){
          const t=positions.get(h.start);
          if(t?.e!==h.end||!t.cands.some(c=>c.lid===h.lid&&c.lemma===h.lemma&&c.morphos.includes(h.morpho)))throw Error('Lectura ajena al análisis '+bank);
        }
        if(JSON.stringify(raw)!==before)throw Error('Se alteró el original '+bank);
        if(context.length&&contextRules.contextualReadings(raw.map(t=>({...t,teacherEdited:true})),text).length)throw Error('Propuesta sobre una corrección '+bank);
        const names=identifyPeople(text);
        const groups=language==='la'?suggestUnits(text).suggestions:[];
        for(const h of [...groups,...names]){
          if(!(h.start>=0&&h.end>h.start&&h.end<=text.length)||h.exact&&h.exact!==text.slice(h.start,h.end))throw Error('Ancla incorrecta '+bank);
        }
        checked+=raw.length;proposed+=context.length;units+=groups.length;people+=names.length;
      }
      if(checked!==tokens.length)throw Error('Segmentación incompatible '+bank);
      console.log('Contexto',bank,JSON.stringify({checked,proposed,ranked,probabilistic,complete,units,people}));
    }
    if(process.env.DETAILS==='1')await writeFile(target+'-'+bank+'.json',JSON.stringify(Object.fromEntries(report)));
    const count=k=>tokens.filter(t=>report.get(t)[k]).length;
    const gaps=forms.filter(w=>!report.get(w).es);
    const provisional=forms.filter(w=>report.get(w).rows.some(row=>row[2]==='ia'));
    const summary={bank,passages:passages.length,tokens:tokens.length,forms:forms.length,
      direct:process.env.SHARED==='1'?null:count('direct'),lemma:count('lemma'),gloss:count('gloss'),
      es:count('es'),review:count('review'),english:count('english'),gaps,provisional};
    totals.push(summary);
    console.log(JSON.stringify(summary));
    if(!tokens.length||gaps.length||provisional.length)process.exitCode=1;
  }
  await writeFile(target+'.json',JSON.stringify(totals,null,2)+'\n');
}finally{await browser.close();}
