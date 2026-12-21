// Run against a private, loopback-only copy of the bundled web edition.
import {readFile,readdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {chromium} from 'playwright';
const [url,generator,scrinium,kibotos]=process.argv.slice(2);
if(!kibotos||new URL(url).hostname!=='127.0.0.1')throw Error('node scripts/audit-school.mjs http://127.0.0.1:8765/ GeneradorExamenes Scrinium Kibotos');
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
    const forms=[...new Set(tokens)],report=new Map();
    for(let i=0;i<forms.length;i+=200){
      const batch=forms.slice(i,i+200);
      const result=await page.evaluate(async({language,batch})=>{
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
          return {direct:direct[i],lemma:rows.some(r=>r.lemma),es,review:!es&&glosses.some(r=>r.provisional),
            english:!es&&glosses.some(r=>r.meaningLanguage==='en'),gloss:!!glosses.length};
        });
      },{batch,language});
      batch.forEach((v,j)=>report.set(v,result[j]));
    }
    const count=k=>tokens.filter(t=>report.get(t)[k]).length;
    const gaps=forms.filter(w=>!report.get(w).gloss);
    console.log(JSON.stringify({bank,passages:passages.length,tokens:tokens.length,forms:forms.length,
      direct:count('direct'),lemma:count('lemma'),gloss:count('gloss'),es:count('es'),review:count('review'),english:count('english'),gaps}));
  }
}finally{await browser.close();}
