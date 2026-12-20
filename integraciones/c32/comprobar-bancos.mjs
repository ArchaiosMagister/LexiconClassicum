import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const [repo,site,yr,which]=process.argv.slice(2);
assert(repo && site && ['2026','2027'].includes(yr) && ['g','l'].includes(which),
 'Indica la carpeta fuente de Generador, la URL local del sitio empaquetado, 2026 o 2027 y g o l.');
const base=new URL(site);
assert(['localhost','127.0.0.1'].includes(base.hostname) && base.protocol==='http:' && base.href.endsWith('/'));
const year=Number(yr),url=base.href;
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
const browser=await chromium.launch();
try {
 const errors=[];
 const p=await browser.newPage({serviceWorkers:'block'});
 p.setDefaultTimeout(55000);
 p.on('pageerror',e=>errors.push(e.message));
 p.on('dialog',d=>d.dismiss());
 await p.route(u=>u.protocol.startsWith('http')&&u.origin!==base.origin,r=>r.abort());
 await p.goto(url+(year===2027?'?curso=2027-2028':''));
 await p.waitForFunction(()=>window.ExaminaMorphologyReaders&&sentenceBanksLoaded&&window.ExaminaOfflineLemmatizer?.currentData());
 await p.evaluate(()=>{
  const prior=ExaminaVocabulary.entries;
  ExaminaVocabulary.entries=rows=>{window.perWord=rows;return prior(rows)};
 });
 for(const course of which==='g'?['greek1']:['latin4','latin1'])for(const scope of ['exam','review']){
 const rows=JSON.parse(fs.readFileSync(resolve(repo,'banco-'+year,course+'-'+scope+'.json')));
 const count=await p.evaluate(({course,scope})=>{
  $('autoGloss').checked=false;
  $('course').value=course;$('course').dispatchEvent(new Event('change',{bubbles:true}));
  $('sheetType').value=scope;$('sheetType').dispatchEvent(new Event('change',{bubbles:true}));
  $('model').value=course==='greek1'?'complete':'tablas';
  $('glossHideRequired').checked=false;$('glossScope').value='all';
  window.sentX=(scope==='exam'?approvedSentenceBank:approvedReviewSentenceBank).filter(x=>x.course===course);
  if(currentCourse()!==course||sentenceDocumentType()!==scope)throw Error('wrong mode');
  return sentX.length
 },{course,scope});
 assert.equal(count,rows.length);
 for(const unit of [...new Set(rows.map(r=>r.unit))].sort((a,b)=>a-b)){
 const part=rows.filter(r=>r.unit===unit);
 for(let start=0;start<part.length;start+=14){
 const batch=part.slice(start,start+14);
 const result=await p.evaluate(async ({course,unit,batch})=>{
  const gr=course==='greek1',code=gr?'gr1':course==='latin1'?'lat1':'lat4';
  if(batch.some(x=>!sentX.some(y=>y.id===x.id&&y.text===x.text&&y.unit===unit)))throw Error('Wrong bank');
  for(const u of document.querySelectorAll('#unitChoices input'))u.checked=units[+u.value]==='UD'+unit;
  $('autoGloss').checked=true;examGlossDecisions={};lastAutomaticSentenceGloss='';
  $('paper').innerHTML=sentenceList(batch.length,batch.map(x=>x.text),gr)+'<div id="examSentenceGlossary"></div>';
  $('lang').value='es';
  refreshSentenceGlossary();
  for(let turn=0;turn<4;turn++){
   while(automaticSentenceGlossRunning)await new Promise(r=>setTimeout(r,40));
   await completeSentenceGlossInBackground();
   if(!automaticGlossPending(gr).length)break;
  }
  const expected=batch.flatMap(x=>[...x.text.normalize('NFC').matchAll(/[\p{L}\p{M}]+/gu)].map(m=>[x.id,m[0]]));
  const result={ids:batch.map(x=>x.id),errors:[],n:expected.length,adjacent:examPassiveChoicesShown.size,printed:{}};
  for(const lang of ['es','va']){
   $('lang').value=lang;refreshSentenceGlossary();
   const items=[...document.querySelectorAll('#examSentenceGlossary .gloss-item:not(.gloss-category-heading)')].map(e=>e.textContent);
   result.printed[lang]=items.length;
   for(const word of items)if(!word.includes(': ')||/pendiente|pendent\]/i.test(word))result.errors.push(['print',lang,word]);
   if(perWord.length!==expected.length)throw Error('token count '+perWord.length+' vs '+expected.length);
   for(const [i,row] of perWord.entries()){
    if(row.form!==expected[i][1])throw Error('Mismatch '+row.form+' / '+expected[i]);
    const gl=localizedGloss(row);
    if(!['documented','manual'].includes(row.status)||!row.entry||!gl.ready||!gl.value?.trim()||/^(?:tr|[0-9]+|ac|[-?…]+)$/iu.test(gl.value))result.errors.push([...expected[i],lang,row.status,row.entry,gl.value]);
   }
  }
  $('autoGloss').checked=false;
  return result
 },{batch,unit,course});
 console.log(JSON.stringify({course,scope,year,unit,...result}));
 if(result.errors.length)process.exitCode=1;
 }

 }
 }
 assert.deepEqual(errors,[]);
} finally {
 await browser.close();
}
