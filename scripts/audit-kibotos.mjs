import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const url=new URL('/Kibotos/',process.argv[2]);
assert.equal(url.hostname,'127.0.0.1');
const b=await chromium.launch();
try{
const p=await b.newPage({serviceWorkers:'block'});
await p.route('**/*',r=>new URL(r.request().url()).origin===url.origin?r.continue():r.abort());
await p.goto(url.href);
const docs=await p.evaluate(async()=>{
 const {parseTEI}=await import('./src/library.mjs');
 const library=await (await fetch('data/catalog.json')).json();
 const output={};
 for(const w of library.filter(w=>/tlg0548|tlg0032.tlg006/.test(w.urn))){
 const {parts}=parseTEI(await (await fetch(w.local)).text(),w);
 output[w.urn]=parts.map(p=>p.text);
 }
 return output;
});
assert.equal(Object.keys(docs).length,3);
for(const [w,ss] of Object.entries(docs)){
 const tokens=ss.join(' ').normalize('NFC').match(/\p{Script=Greek}[\p{Script=Greek}\p{M}]*[ʼ’᾽᾿']?/gu);
 const forms=[...new Set(tokens)],gaps=[];
 for(let i=0;i<forms.length;i+=250){
  const missing=await p.evaluate(async batch=>{
   const api=await (await import('/LexiconClassicum/client-v1.mjs')).lexiconSchool();
   const rows=await api.analyzeWords(batch,{language:'grc'});
   return rows.filter(r=>r.errors.length||!r.entries.some(e=>e.lemma&&e.meaning&&e.meaningLanguage==='es'&&!e.provisional)).map(r=>r.input);
  },forms.slice(i,i+250));
  gaps.push(...missing);
 }
 console.log(JSON.stringify({w,tokens:tokens.length,forms:forms.length,gaps}));
 assert.deepEqual(gaps,[]);
}
}finally{await b.close()}
