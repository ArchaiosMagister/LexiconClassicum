import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {openNativeLatinCatalogue} from '../../scripts/native-latin-catalogue.mjs';
import {LATIN_MOTOR_EXTENSION} from '../../latin-paradigms-adapter.mjs';
const frozen=JSON.parse(await readFile(new URL('../../docs/audits/principal-notation-compact-20261211.json',import.meta.url),'utf8'));
const plain=s=>s.normalize('NFD').replace(/\p{M}/gu,'').normalize('NFC');
const canon=xs=>[...new Set(xs.map(plain))].sort();
test('actual worker and audit adapter use exactly the same motor extension',async()=>{
 const worker=await readFile(new URL('../../latin-paradigms-worker.js',import.meta.url),'utf8');
 assert.equal(worker.split(JSON.stringify(LATIN_MOTOR_EXTENSION)).length,2);
});
test('51 isolated supine suffixes use original native slots; real compounds remain unchanged',async()=>{
 const api=await openNativeLatinCatalogue({principalEvidence:true});
 const rows=frozen.bareSum;
 assert.equal(rows.length,51);
 assert.equal(new Set(rows.map(r=>r.id)).size,51);
 const results=await api.schoolCitations(rows.map(r=>r.id));
 for(let i=0;i<rows.length;i++){
  const f=rows[i],c=results[i],r=await api.principalEvidence(f.id),label=f.id+' '+f.head;
  assert.equal(c.sourceId,f.id,label);assert.equal(c.rawLemma,f.rawLemma,label);
  assert.equal(c.sourceKey,f.sourceKey,label);assert.equal(c.model,f.model,label);
  assert.equal(c.rawGrammar,f.grammar,label);assert.equal(c.selected,null,label);assert.equal(c.certified,false,label);
  assert.equal(c.citation.complete,true,label);
  const proof=c.citation.notationEvidence;
  assert.equal(proof?.kind,'standalone-supine-suffix',label);
  assert.equal(proof.rawGrammar,f.grammar,label);
  assert.deepEqual({...proof.slots},{present:121,perfect:139,supine:265},label);
  for(const [name,id] of [['perfect',139],['supine',265]]){
   assert.equal(r.slots[id].matchesOriginal,true,label);
   assert.deepEqual(canon(r.slots[id].readings.map(x=>x.surface)),canon(f[name]),label);
   assert.deepEqual(canon(proof[name]),canon(f[name]),label);
  }
  assert.equal(r.slots[121].matchesOriginal,true,label);
  const parts=c.citation.entry.replace(/ \([^()]+\)$/u,'').split(', ');
  assert.equal(parts.length,3,label);assert.equal(parts[0],f.citation.split(', ')[0],label);
  assert.deepEqual(canon(parts[1].split(' / ')),canon(f.perfect),label);
  assert.deepEqual(canon(parts[2].split(' / ')),canon(f.supine),label);
  assert.equal(c.citation.entry.endsWith(f.citation.match(/ \([^()]+\)$/u)[0]),true,label);
 }
 const controls=[...frozen.summary.shapeExamples['unsupported-model'],...frozen.summary.shapeExamples['four-fields-single']];
 const controlResults=await api.schoolCitations(controls.map(r=>r.id));
 for(let i=0;i<controls.length;i++){
  assert.equal(controlResults[i].citation.entry,controls[i].entry,controls[i].head);
  assert.equal(controlResults[i].citation.notationEvidence,undefined,controls[i].head);
 }
 console.log('BARE_SUM_NATIVE '+JSON.stringify({checked:rows.length,controls:controls.length,selected:0,certified:0}));
});

test('targeted native identity and radical evidence for editorial review',async()=>{
 const api=await openNativeLatinCatalogue({principalEvidence:true});
 const ids=['4100','4256','4257','15956','72110','73622','80994'];
 const results=await api.schoolCitations(ids);
 for(let i=0;i<ids.length;i++){
  const id=ids[i],r=await api.principalEvidence(id),c=results[i],p=await api.latin(id);
  assert.equal(r.sourceId,id);assert.equal(c.sourceId,id);assert.equal(p.sourceId,id);
  assert.equal(c.selected,null);assert.equal(c.certified,false);
  for(const slot of [121,139,265])assert.equal(r.slots[slot].matchesOriginal,true);
  const old=frozen.queue.find(x=>x.id===id);
  if(old){assert.equal(r.rawGrammar,old.grammar);assert.deepEqual(canon(r.slots[139].readings.map(x=>x.surface)),canon(old.perfect));assert.deepEqual(canon(r.slots[265].readings.map(x=>x.surface)),canon(old.supine));}
  console.log('TARGET_NATIVE '+JSON.stringify({id,sourceKey:r.sourceKey,rawLemma:r.rawLemma,homograph:r.homograph,model:r.model,rawGrammar:r.rawGrammar,sourceGloss:r.sourceGloss,rawGloss:r.rawGloss,citation:c.citation.entry,slots:r.slots,total:p.total,perfectFamily:p.readings.filter(x=>/^(?:perfect|pluperfect|future perfect) (?:indicative|subjunctive|infinitive) active(?:\s|$)/u.test(x.sourceTag)).length,secondPerson:p.readings.filter(x=>x.sourceTagId===140).map(x=>x.surface)}));
 }
});
