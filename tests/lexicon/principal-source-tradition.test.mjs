import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {openNativeLatinCatalogue} from '../../scripts/native-latin-catalogue.mjs';
import {normalizeEngineCandidates,makeAnalysis,projectEffectiveParadigm,correctEditorialSchoolCitation,principalSupplementRequests,supplementPrincipalReadings} from '../../lexicon-contract.mjs';
const ledger=JSON.parse(await readFile(new URL('../../docs/audits/principal-source-tradition-20261211.json',import.meta.url),'utf8'));
const plain=s=>s.normalize('NFD').replace(/\p{M}/gu,'').normalize('NFC');
const canon=xs=>[...new Set(xs.map(plain))].sort();
function rawCandidates(tokens){
 return tokens.length===1?(tokens[0].cands??[]).map(c=>({lemma:c.lemma,sourceId:c.lid??null,gloss:c.gloss??null,morphos:c.morphos??[],readings:c.readings??[],pos:c.pos??'',categories:c.cats??[]})):[];
}
test('source-tradition corrections remove only the verified generated family and add no undocumented paradigms',async()=>{
 const api=await openNativeLatinCatalogue({principalEvidence:true,queryEvidence:true});
 const rows=ledger.rows,cs=await api.schoolCitations(rows.map(w=>w.sourceId));let excluded=0,supplements=0,queries=0;
 const native=async q=>normalizeEngineCandidates('la',rawCandidates(await api.analyze(q)));
 for(let i=0;i<rows.length;i++){
  const w=rows[i],p=await api.latin(w.sourceId),proof=await api.principalEvidence(w.sourceId),original=structuredClone(p),e=projectEffectiveParadigm(p),citation=correctEditorialSchoolCitation(cs[i]);
  assert.equal(p.sourceKey,w.sourceKey,w.lemma);assert.equal(p.rawGrammar,w.grammar,w.lemma);assert.equal(cs[i].citation.entry,w.oldEntry,w.lemma);
  assert.equal(proof.slots[139].matchesOriginal,true);assert.equal(proof.slots[265].matchesOriginal,true);assert.ok(proof.slots[139].readings.every(r=>r.proofs.every(p=>p.kind==='model-generated-radical')));
  assert.equal(citation.citation.entry,w.newEntry,w.lemma);assert.equal(citation.certified,false);assert.equal(citation.selected,null);assert.equal(citation.editorialCorrection.id,w.id);
  if(w.requiresConfirmation){assert.equal(citation.requiresConfirmation,true);assert.equal(citation.editorialCorrection.requiresConfirmation,true);}
  assert.deepEqual(structuredClone(p),original);assert.equal(e.excludedReadings.length,32,w.lemma);assert.ok(e.excludedReadings.every(r=>r.originalReading&&r.editorialCorrection.id===w.id));excluded+=32;
  assert.deepEqual(canon(e.readings.filter(r=>r.sourceTagId===265).map(r=>r.surface)),canon(p.readings.filter(r=>r.sourceTagId===265).map(r=>r.surface)),w.lemma);
  assert.equal(correctEditorialSchoolCitation({...cs[i],sourceKey:'different'}).citation.entry,w.oldEntry);
  const old=await native(w.oldPerfect),beforeOld=structuredClone(old),a=makeAnalysis({language:'la',word:w.oldPerfect,candidates:old});
  assert.ok(old.some(c=>c.sourceId===w.sourceId),w.oldPerfect);assert.ok(!a.candidates.some(c=>c.sourceId===w.sourceId),w.oldPerfect);assert.ok(a.excludedCandidates.some(c=>c.sourceId===w.sourceId),w.oldPerfect);
  assert.deepEqual(a.candidates.filter(c=>c.sourceId!==w.sourceId),beforeOld.filter(c=>c.sourceId!==w.sourceId));queries++;
  const newParts=[...(w.additionalPerfect?[['perfect',w.additionalPerfect]]:[]),...(w.additionalSupines??(w.supine?[w.supine]:[])).map(f=>['supine',f])];
  assert.equal(e.readings.filter(r=>r.editorialCorrection?.id===w.id).length,newParts.length,w.lemma);
  const anchors=await native(w.lemma);
  for(const [slot,form] of newParts){
   const r=e.readings.find(r=>r.effectiveSlot===slot&&r.surface===form);assert.ok(r,w.lemma);assert.equal(r.sourceTagId,null);assert.equal(r.certified,false);assert.equal(r.editorialCorrection.requiresConfirmation,true);
   const request=principalSupplementRequests('la',form).find(x=>x.sourceId===w.sourceId);assert.ok(request,w.lemma);
   const raw=await native(form),snapshot=structuredClone(raw),all=supplementPrincipalReadings(form,raw,p,anchors),a=makeAnalysis({language:'la',word:form,candidates:all});
   assert.ok(a.candidates.some(c=>c.sourceId===w.sourceId&&c.readings.some(r=>r.surface===form&&r.editorialCorrection?.id===w.id)),form+' '+w.lemma);
   assert.deepEqual(raw,snapshot);assert.deepEqual(all.filter(c=>c.sourceId!==w.sourceId),raw.filter(c=>c.sourceId!==w.sourceId));assert.deepEqual(supplementPrincipalReadings(form,raw,p,[]),raw);
   supplements++;queries++;
  }
 }
 console.log('SOURCE_TRADITION_REVIEW '+JSON.stringify({identities:rows.length,excluded,supplements,queries,selected:0,certified:0}));
});
