// A minimal host PWA consumes only the packaged core, never application code.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium,webkit} from 'playwright';
import {key} from '../core.mjs';
const name=process.argv[2]??'chromium',type={chromium,webkit}[name];
if(!type)throw Error('Unknown browser');
const root=resolve(process.argv[3]??'build/lexicon-core'),manifest=JSON.parse(await readFile(root+'/core-assets.json','utf8')),allowed=new Set([...manifest.files.map(f=>f.path),'core-assets.json']);
const shell=manifest.shell.map(p=>'./lexicon-core/'+p);
const worker='const SHELL='+JSON.stringify(shell)+
';const CACHE="test-core:"+self.registration.scope;self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL))));self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));self.addEventListener("fetch",e=>{if(e.request.method==="GET"&&SHELL.some(p=>new URL(p,self.registration.scope).href===e.request.url))e.respondWith(caches.open(CACHE).then(c=>c.match(e.request).then(r=>r||fetch(e.request))))});';
const html=manifest.entry==='lexicon-classicum.mjs'?`<!doctype html><meta charset="utf-8"><input type="file" id="file"><script>window.GreekCore=function HostGreekCore(){};window.GreekUtil={host:true};window.hostGreekCore=window.GreekCore;window.hostGreekUtil=window.GreekUtil;</script><script type="module">import {createLexiconClassicum} from './lexicon-core/lexicon-classicum.mjs';window.createCore=()=>{window.lexicon?.close();window.lexicon=createLexiconClassicum();return window.lexicon.core;};window.core=window.createCore();window.ready=true;</script>`:'<!doctype html><meta charset="utf-8"><input type="file" id="file"><script type="module">import {createLexiconCore} from "./lexicon-core/lexicon-core.mjs";window.createCore=createLexiconCore;window.core=createLexiconCore();window.ready=true;</script>';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json','.txt':'text/plain; charset=utf-8','.md':'text/plain; charset=utf-8'};
let unavailable=false;let denied=0;
const server=createServer(async(req,res)=>{
 if(unavailable){denied++;res.writeHead(503);res.end();return;}
 try{
  const path=new URL(req.url,'http://localhost').pathname.match(/^\/(pilot|other)\/(.*)$/u)?.[2];
  if(path===''){res.writeHead(200,{'Content-Type':mime['.html']});res.end(html);return;}
  if(path==='sw.js'){res.writeHead(200,{'Content-Type':mime['.js']});res.end(worker);return;}
  const file=path?.startsWith('lexicon-core/')?path.slice('lexicon-core/'.length):null;
  if(!file||!allowed.has(file)){res.writeHead(404);res.end();return;}
  res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream','Cache-Control':'no-store'});res.end(await readFile(root+'/'+file));
 }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/';
let browser;
try{
 browser=await type.launch({headless:true});const context=await browser.newContext(),page=await context.newPage(),errors=[],outside=[];
 page.on('pageerror',e=>errors.push(String(e)));context.on('request',r=>{if(!r.url().startsWith(url)&&!r.url().startsWith('blob:'))outside.push(r.url());});
 await context.route('**/*',route=>route.request().url().startsWith(url)?route.continue():route.abort());
 await page.goto(url+'pilot/');await page.waitForFunction(()=>window.ready);
 await page.evaluate(async()=>{await navigator.serviceWorker.register('./sw.js');await navigator.serviceWorker.ready;if(!navigator.serviceWorker.controller)await new Promise(r=>navigator.serviceWorker.addEventListener('controllerchange',r,{once:true}));});
 const before=await page.evaluate(()=>Promise.all([core.status('la'),core.status('grc')]));
 assert.ok(before.every(s=>!s.morphology.installed&&!s.lexicon.installed));
 assert.equal((await page.evaluate(()=>core.installMorphology('la'))).installed,true);
 await page.locator('#file').setInputFiles(resolve('.lexicon-local/eulexis-local.json'));
 assert.equal((await page.evaluate(()=>core.installMorphology('grc',{file:document.querySelector('#file').files[0]}))).lemmas,98518);
 const lat=[['amem','amo','present','subjunctive'],['monerem','moneo','imperfect','subjunctive'],['afficerentur','adficio','imperfect','subjunctive'],['mittam','mitto','present','subjunctive'],['sunt','sum','present','indicative'],['tulerunt','fero','perfect','indicative'],['ceperam','capio','pluperfect','indicative'],['amaverunt','amo','perfect','indicative'],['fueramus','sum','pluperfect','indicative'],['profectus','proficiscor','perfect','participle']];
 const grc=[['ἐπέβαλον','ἐπιβάλλω','aorist','indicative'],['ἀπέλαβον','ἀπολαμβάνω','aorist','indicative'],['κατέστη','καθίστημι','aorist','indicative'],['συνέβαλον','συμβάλλω','aorist','indicative'],['ἐξῆλθον','ἐξέρχομαι','aorist','indicative'],['προσῆλθον','προσέρχομαι','aorist','indicative'],['ἀφίκετο','ἀφικνέομαι','aorist','indicative'],['συγγράφει','συγγράφω','present','indicative'],['διήνεγκεν','διαφέρω','aorist','indicative'],['μετέσχον','μετέχω','aorist','indicative'],['λέγοι','λέγω','present','optative'],['ἐλύθησαν','λύω','aorist','indicative']];
 const report={browser:name,cases:{}};
 for(const [language,fixtures] of [['la',lat],['grc',grc]]){
  const words=fixtures.map(r=>r[0]);const results=await page.evaluate(({language,words})=>core.analyzeMany([...words,words[0]],{language}),{language,words});
  assert.equal(results.length,words.length+1);assert.deepEqual(results[0],results.at(-1));
  let lemmaMatches=0,traitMatches=0;
  for(let i=0;i<fixtures.length;i++){
   const [word,lemma,tense,mood]=fixtures[i],r=results[i];assert.equal(r.input,word);assert.equal(r.selected,null);
   const candidates=r.candidates.filter(c=>language==='la'?key(c.lemma)===key(lemma):c.lemma?.normalize('NFC')===lemma.normalize('NFC'));
   if(candidates.length)lemmaMatches++;
   const traits=candidates.some(c=>c.readings.some(a=>a.tenses.includes(tense)&&a.moods.includes(mood)));
   if(traits)traitMatches++;
   if(!candidates.length||!traits)console.log(JSON.stringify({diagnostic:word,expected:[lemma,tense,mood],candidates:r.candidates.map(c=>({lemma:c.lemma,rawLemma:c.rawLemma,readings:c.readings.map(x=>x.raw)}))}));
   assert.ok(candidates.length,word+' expected lemma absent');
   assert.ok(traits,word+' expected tense/mood absent');
   assert.ok(candidates.every(c=>c.sourceId!==null),word+' missing source identity');
  }
  assert.ok(results.every(r=>r.candidates.every(c=>c.readings.every(a=>typeof a.sourceTag==='string'&&Number.isInteger(a.sourceTagId)))));
  report.cases[language]={tested:fixtures.length,lemmaMatches,traitMatches};
 }
 const ambiguity=await page.evaluate(()=>core.analyze('ἐπέβαλον',{language:'grc'}));
 assert.ok(ambiguity.ambiguous&&ambiguity.candidates.some(c=>c.readings.some(r=>r.persons.includes(1)&&r.numbers.includes('singular'))&&c.readings.some(r=>r.persons.includes(3)&&r.numbers.includes('plural'))));
 const passive=await page.evaluate(()=>core.analyze('afficerentur'));
 assert.ok(passive.candidates.some(c=>c.readings.some(r=>r.voices.includes('passive')&&r.persons.includes(3)&&r.numbers.includes('plural'))));
 const variants=await page.evaluate(()=>core.analyzeMany(['afficio','adficio','afficerentur']));
 const primary=variants[2].candidates.find(c=>key(c.lemma)==='adficio');assert.ok(primary);
 assert.ok(variants[0].candidates.some(c=>c.sourceId===primary.sourceId),'Assimilated afficio must retain adficio source identity');
 assert.ok(variants[1].candidates.some(c=>c.sourceId===primary.sourceId),'Unassimilated adficio must retain source identity');
 if(manifest.entry==='lexicon-classicum.mjs'){
   const result=await page.evaluate(()=>lexicon.analyzeWords(['amem','!', 'amem','tulerunt']));
   assert.deepEqual(result.map(r=>r.status),['ok','invalid-input','ok','ok']);
   assert.deepEqual(result[0],result[2]);
   const p=await page.evaluate(async()=>{const r=await lexicon.search('amem');const c=r.analysis.candidates.find(x=>x.lemma==='amo');return lexicon.forCandidate(c);});
   assert.equal(p.original.status,'ok');assert.equal(p.original.certified,false);
   const school=await page.evaluate(async()=>{const r=await core.analyze('amem');return lexicon.schoolCitation(r.candidates.find(c=>c.lemma==='amo'));});
   assert.equal(school.status,'candidate');assert.equal(school.citation.entry,'amo, amavi, amatum (1ª)');assert.equal(school.certified,false);
   const translations=await page.evaluate(async()=> {
     const [a,b]=await lexicon.analyzeWords(['amem','accido']);
     return [a.candidates.find(c=>c.lemma==='amo').gloss,b.candidates.filter(c=>c.lemma==='accido').map(c=>c.gloss)];
   });
   assert.equal(translations[0].resolved.language,'es');assert.match(translations[0].short,/amar/u);
   assert(translations[1].some(g=>g.raw.languageCode==='ia'&&g.resolved.language===null));
   assert(translations[1].some(g=>g.homograph==='2'&&g.resolved.language==='es'));
   assert.equal((await page.evaluate(()=>core.dictionaryStatus('la'))).installed,false);
   const independent=await page.evaluate(()=>GreekCore===hostGreekCore&&GreekUtil===hostGreekUtil);
   assert.equal(independent,true);
   const empty=await page.evaluate(()=>lexicon.suggest(['am']));assert.equal(empty.status,'not-installed');assert.deepEqual(empty.hits,[]);
 }
 if(manifest.entry==='lexicon-classicum.mjs'){
   const evidence=await page.evaluate(async()=>{
     const r=await core.analyze('ἔλυσα',{language:'grc'});
     const c=r.candidates.find(x=>x.lemma==='λύω');
     return {key:lexicon.identity.candidateKey(c),citation:await lexicon.greekCitation(c)};
   });
   assert.equal(evidence.citation.sourceId,'59590');assert.equal(evidence.citation.lemma,'λύω');
   assert.equal(evidence.citation.native.allSixPresent,true);assert.equal(evidence.citation.certified,false);
   assert.equal(evidence.citation.morpheus,null);assert.equal(evidence.citation.bailly,null);
   assert.equal(evidence.citation.identity,evidence.key);
 }
 const optional=await page.evaluate(()=>core.analyze('amem',{resolveDictionary:true}));assert.ok(optional.candidates.every(c=>c.dictionaryStatus==='not-installed'));
 const other=await context.newPage();await other.goto(url+'other/');await other.waitForFunction(()=>window.ready);
 const isolated=await other.evaluate(()=>Promise.all([core.status('la'),core.status('grc')]));assert.ok(isolated.every(s=>!s.morphology.installed&&!s.lexicon.installed));await other.close();
 await page.locator('#file').setInputFiles(resolve('.lexicon-local/gaffiot.json'));
 const installed=await page.evaluate(()=>core.installDictionary('la',{file:document.querySelector('#file').files[0]}));assert.equal(installed.count,72163);
 const resolved=await page.evaluate(()=>core.analyze('amem',{resolveDictionary:true}));
 const candidate=resolved.candidates.find(c=>c.dictionaryMatches.some(d=>d.head==='amo'));assert.ok(candidate);
 const ordinal=candidate.dictionaryMatches.find(d=>d.head==='amo').ordinal;
 const entry=await page.evaluate(n=>core.entry(n,{meanings:true}),ordinal);assert.equal(entry.teacher.latin,'amo, amavi, amatum');assert.equal(entry.authority,'Gaffiot 2016');assert.ok(entry.meanings.length);
 if(manifest.entry==='lexicon-classicum.mjs'){
   const found=await page.evaluate(async ordinal=>{
     const direct=await lexicon.search('amo');
     const flexed=await lexicon.search('amem');
     const suggested=await lexicon.suggest(['amo'],{limit:20});
     const find=r=>r.hits.find(h=>h.ordinal===ordinal);
     return {direct:find(direct),flexed:find(flexed),suggested:find(suggested),status:suggested.status,
       sameHost:GreekCore===hostGreekCore&&GreekUtil===hostGreekUtil};
   },ordinal);
   assert.equal(found.status,'ok');assert.equal(found.direct.source,'Gaffiot 2016');
   assert.equal(found.direct.identity,found.flexed.identity);assert.equal(found.direct.identity,found.suggested.identity);
   assert.equal(found.sameHost,true);
   const gloss=await page.evaluate(async ordinal=>{
     const records=(await lexicon.glosses(ordinal)).slice(0,1);
     return lexicon.translateGlosses(records,{targetLanguage:'es',nativeApi:{async create(){return {async translate(){return 'propuesta de traducción'},destroy(){}}}}});
   },ordinal);
   assert.equal(gloss.items.length,1);assert.equal(gloss.items[0].status,'candidate');
   assert.equal(gloss.items[0].verified,false);assert.equal(gloss.items[0].ordinal,ordinal);
 }

 await page.evaluate(()=>{core.close();window.core=createCore();});unavailable=true;
 if(name==='chromium')await context.setOffline(true);
 const off=await page.evaluate(()=>Promise.all([core.analyze('amem',{resolveDictionary:true}),core.analyze('ἐπέβαλον',{language:'grc'})]));
 assert.ok(off[0].candidates.some(c=>c.dictionaryMatches.length));assert.ok(off[1].candidates.some(c=>c.lemma==='ἐπιβάλλω'));
 assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
 console.log(JSON.stringify({...report,offlineRestart:true,independentSameOriginApps:true,optionalDictionary:true,realGaffiot:true,ambiguity:true,passiveSubjunctive:true,blockedExternalRequests:outside.length,originDenials:denied}));
 await context.close();
}finally{await browser?.close();await new Promise(r=>server.close(r));}
