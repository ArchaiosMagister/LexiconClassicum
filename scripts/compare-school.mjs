// Public passages only. All queries run inside fresh browser profiles on the runner.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const root='https://archaiosmagister.github.io/';
const json=async url=>{
 const r=await fetch(url);if(!r.ok)throw Error(r.status+' '+url);return r.json();
};
const data='https://raw.githubusercontent.com/ArchaiosMagister/GeneradorExamenes/6e4e900df5e45d9ad4d9913702024f998d594ca3/data/';
const samples={la:[],grc:[]};
for(const name of ['latin1','latin4','greek1']){
 const sentences=await json(data+name+'-sentences.json');
 samples[name==='greek1'?'grc':'la'].push(...sentences.filter(s=>s.approved!==false).map(s=>s.text));
}
const corpus=await json(root+'Kibotos/data/greek-corpus.json');
samples.grc.push(...corpus.map(r=>r.text));
const tokens=(text,lang)=>text.normalize('NFC').match(lang==='la'?/\p{Script=Latin}[\p{Script=Latin}\p{M}]*/gu:/[\p{Script=Greek}\p{M}]+(?:[’ʼ᾽'][\p{Script=Greek}\p{M}]*)?/gu)??[];
const gold={la:{puellae:'puella',militum:'miles',castra:'castra',nostri:'noster',tulerunt:'fero',fuerunt:'sum',Caesarisque:'Caesar',Vercassivellauno:'Vercassivellaunus',constituit:'constituo',transiri:'transeo',norat:'nosco',Adiatunnus:'Adiatunnus',pedum:'pes',naves:'navis',Curio:'Curio',urbium:'urbs'},grc:{μεγαλαι:'μέγας',μεγάλαις:'μέγας',εἶπον:'λέγω',ἦλθον:'ἔρχομαι',παίδων:'παῖς',κατακαίνειν:'κατακαίνω',κατακαινειν:'κατακαίνω',Ἑκατώνυμος:'Ἑκατώνυμος',Κάλπης:'Κάλπη',ἔλαβον:'λαμβάνω',λόγους:'λόγος',Καρδουχων:'Καρδοῦχος',ἀλλʼ:'ἀλλά',Δίʼ:'Ζεύς',δόξης:'δόξα'}};
const key=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replaceAll('j','i').replaceAll('ϐ','β');
const browser=await chromium.launch();
const all={};
try{
for(const host of ['LexiconClassicum','GeneradorExamenes','ThesaurusScriptorumLatinorum','Kibotos']){
 const p=await browser.newPage({serviceWorkers:'block'});
 if(host!=='LexiconClassicum')await p.route('**/engine-v1.json',r=>r.abort());
 if(host==='LexiconClassicum'){
  for(const name of ['school-engine.mjs','vocabulary.mjs','recovery.mjs','people.mjs','person-index.mjs'])
   await p.route('**/'+name,route=>route.fulfill({path:name,contentType:'text/javascript'}));
 }
 await p.goto(root+host+'/',{waitUntil:'domcontentloaded',timeout:85000});
 await p.evaluate(async host=>{
   if(host==='LexiconClassicum'){
    const api=await (await import('./client-v1.mjs')).lexiconSchool();
    window.shared=api;window.query=async(words,language)=>(await api.analyzeWords(words,{language})).map(r=>{
      if(r.errors.length)throw Error(r.errors.join(','));
      return r.entries.map(e=>[e.lemma,e.meaningLanguage==='es'&&!e.provisional?e.meaning:'',e.morphos.length]);
    });
   }else if(host==='Kibotos'){
    const {consult}=await import('./src/eulexis.mjs');
    const zip=await fetch('/LexiconClassicum/build/reference/eulexis-local.json.gz');
    const file=await new Response(zip.body.pipeThrough(new DecompressionStream('gzip'))).blob();
    await consult('import',{file});
    window.query=async words=>(await consult('analyzeMany',{queries:words})).map(r=>r.result.map(c=>[c.lemma,'',c.readings.length]));
   }else{
    const api=host==='GeneradorExamenes'?await window.loadLexiconBackup():await import('./modulos/examinator/lexicon-backup/puente.mjs');
    window.query=async words=>{
      const text=words.join('. '),{tokens}=await api.query(text,'es');
      window.batch={text,tokens};return words.map(w=>(tokens.find(t=>t.w===w)?.cands||[]).map(c=>[c.lemma,/revisar/.test(c.source)?'':c.trad,c.morphos?.length]));
    };
   }
 },host);
 for(const lang of host==='Kibotos'?['grc']:['la','grc']){
  const test=gold[lang],set=samples[lang].flatMap(s=>tokens(s,lang));
  const forms=[...new Set([...(lang==='la'?['discere','irrigabat','Corsica','explicavi']:['πεπαιδεύκασιν','πεφύλαχεν','πεφυλάχασιν']),...Object.keys(test),...set])],map=new Map();
  const start=Date.now();
  for(let i=0;i<forms.length;i+=60){
   const words=forms.slice(i,i+60);
   const rows=await p.evaluate(([ws,l])=>window.query(ws,l),[words,lang]);
   if(i===0&&['GeneradorExamenes','ThesaurusScriptorumLatinorum'].includes(host)){
    const batch=await p.evaluate(()=>window.batch);
    const check=await shared.evaluate(async b=>{
     const result=await window.shared.complete(b,b.text);
     return {sources:[...new Set(b.tokens.flatMap(t=>t.cands.map(c=>c.source?.split(' · ')[0])))],
      shared:result.tokens.filter(t=>t.cands.some(c=>c.localSource)).length,
      same:result.tokens.every((t,i)=>!b.tokens[i].sel||t.sel?.lid===b.tokens[i].sel.lid)};
    },batch);
    console.log('BRIDGE',host,lang,JSON.stringify(check));assert.ok(check.same);assert.ok(check.shared>0);
   }
   words.forEach((w,j)=>map.set(w,rows[j]));
  }
  const elapsed=Date.now()-start;
  const repeat=Date.now();
  await p.evaluate(([ws,l])=>window.query(ws,l),[forms.slice(0,60),lang]);
  const warm=Date.now()-repeat;
  all[host+lang]=map;
  const hits=(w,h)=>map.get(w)?.some(([l])=>l&&key(l)===key(h));
  const ok=r=>r[0]&&r[1]?.trim()&&!/^(adj|pron|tr|intr|ac|1|\[traducción pendiente\])$/iu.test(r[1]);
  const missed=Object.entries(test).filter(([w,h])=>!hits(w,h)).map(([w])=>w);
  const unknown=[...new Set(set)].filter(w=>!map.get(w).some(ok));
  const senses=lang==='la'?{discere:/aprender/,irrigabat:/regar/,Corsica:/Córcega/,explicavi:/explicar/,militum:/soldado/,urbium:/ciudad/}:
   {πεπαιδεύκασιν:/educar/,πεφύλαχεν:/vigilar|guardar/,πεφυλάχασιν:/vigilar|guardar/,εἶπον:/decir|dije/,ἔλαβον:/tomar|coger/,παίδων:/niño|hijo/};
  const senseMisses=Object.keys(senses).filter(w=>!map.get(w)?.some(r=>senses[w].test(r[1])));
  console.log('SENSES',host,lang,JSON.stringify(senseMisses));
  if(host==='LexiconClassicum')console.log('NO_MORPH',lang,[...new Set(set)].filter(w=>!map.get(w).some(r=>r[2])));
  const aligned=[];
  if(lang==='grc')for(const s of corpus){
   const ws=tokens(s.text,lang);
   assert.equal(ws.length,s.analysis.length);
   ws.forEach((w,i)=>{const h=s.analysis[i].m[0]?.[0];if(h)aligned.push(!!hits(w,h))});
  }
  const result={host,lang,forms:forms.length,count:set.length,lemma:set.filter(w=>map.get(w).some(r=>r[0])).length,
   gloss:set.filter(w=>map.get(w).some(ok)).length,morph:set.filter(w=>map.get(w).some(r=>r[2])).length,
   checked:Object.keys(test).length,missed,matched:aligned.filter(Boolean).length,compared:aligned.length,elapsed,warm};
  console.log('METRIC',JSON.stringify(result));
  if(host==='LexiconClassicum')console.log('GAPS',lang,unknown.length,unknown.slice(0,150).join(' '));
  if(host!=='LexiconClassicum'){
   const extra=forms.filter(w=>map.get(w).some(ok)&&!all['LexiconClassicum'+lang].get(w).some(ok));
   console.log('LOCAL_ONLY',host,lang,extra.length,extra.slice(0,30).join(' '));
  }
 }
 if(host==='LexiconClassicum')globalThis.shared=p;
 else await p.close();
}
}finally{await browser.close()}
