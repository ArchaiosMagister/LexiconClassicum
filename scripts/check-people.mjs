import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch();
try{
 const page=await browser.newPage({serviceWorkers:'block'});
 page.on('pageerror',err=>console.error(err.message));
 for(const name of ['people.mjs','person-index.mjs','school-engine.mjs','bilingual-ui.mjs']){
  await page.route('**/'+name,route=>route.fulfill({path:name,contentType:'text/javascript'}));
 }
 await page.goto('https://archaiosmagister.github.io/LexiconClassicum/',{waitUntil:'domcontentloaded'});
 await page.waitForSelector('#person-results',{state:'attached',timeout:15000});
 for(const [text,expected] of [
  ["Cognita militum voluntate Ariminum cum ea legione proficiscitur ibique tribunos plebis, qui ad eum profugerant, convenit; reliquas legiones ex hibernis evocat et [eas] subsequi iubet. Eo L. Cæsar adulescens venit, cuius pater Cæsaris erat legatus.","Julio César"],['magistro fabrum','jefe de los artesanos'],['Titus Labienus','Tito Labieno'],['Titus',''],['T. Labienum','Tito Labieno'],['Tito Labienus',''],
  ['Iulius Cæsar','Julio César'],['Ipse Diviciacum Haeduum magnopere cohortatus docet quanto opere','heduo'],
  ['Apud eos fuisse regem nostra etiam memoria Diviciacum, totius Galliae potentissimum','suesiones']
 ]){
  await page.fill('#query',text);
  const card=await page.locator('#person-results').textContent();
  if(expected)assert.ok(card.includes(expected),card);else assert.equal(card,'');
 }
 const result=await page.evaluate(async()=>{
  const api=await import('./school-engine.mjs');
  const text='Titus Labienus';
  const token={s:6,e:14,w:'Labienus',cands:[{lemma:'Labienus',trad:'Labieno',language:'la'}]};
  const a=await api.complete({tokens:[token]},text);
  return a.tokens[0].cands[0].trad;
 });
 assert.match(result,/Tito Labieno/);
 for(const host of ['GeneradorExamenes','ThesaurusScriptorumLatinorum']){
   const p=await browser.newPage({serviceWorkers:'block'});
   for(const name of ['people.mjs','person-index.mjs','school-engine.mjs']){
    await p.route('**/'+name,route=>route.fulfill({path:name,contentType:'text/javascript'}));
   }
   await p.goto('https://archaiosmagister.github.io/'+host+'/',{waitUntil:'domcontentloaded'});
   const info=await p.evaluate(async host=>{
    const api=host==='GeneradorExamenes'?await window.loadLexiconBackup():await import('./modulos/examinator/lexicon-backup/puente.mjs');
    const {tokens}=await api.query('Titus Labienus venit. Titus manet.','es');
    return tokens.map(t=>[t.w,t.person?.id,t.cands.map(c=>[c.lemma,c.trad])]);
   },host);
   console.log(host,JSON.stringify(info).slice(0,600));
   assert.ok(info.some(([word,id])=>word==='Labienus'&&id==='lab'));
   assert.ok(info.filter(([word])=>word==='Titus').every(([,id])=>!id));
   await p.close();
 }
 console.log('Personas verificadas en la web y el puente escolar');
}finally{await browser.close()}
