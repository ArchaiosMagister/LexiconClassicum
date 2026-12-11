import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {openNativeLatinCatalogue} from '../../scripts/native-latin-catalogue.mjs';
import {normalizeEngineCandidates,makeAnalysis,projectEffectiveParadigm,correctEditorialSchoolCitation,principalSupplementRequests,supplementPrincipalReadings,latinSourceSpelling} from '../../lexicon-contract.mjs';
const ledger=JSON.parse(await readFile(new URL('../../docs/audits/principal-comprehensive-review-20261211.json',import.meta.url),'utf8'));
const plain=s=>latinSourceSpelling(s).normalize('NFD').replace(/[\u0304\u0306]/gu,'').normalize('NFC');
const canon=xs=>[...new Set(xs.map(plain))].sort();
function rawCandidates(tokens){return tokens.length===1?(tokens[0].cands??[]).map(c=>({lemma:c.lemma,sourceId:c.lid??null,gloss:c.gloss??null,morphos:c.morphos??[],readings:c.readings??[],pos:c.pos??'',categories:c.cats??[]})):[];}
test('all frozen discrepancy identities retain original source key, grammar and principal slots',async()=>{
 const api=await openNativeLatinCatalogue({principalEvidence:true});assert.equal(ledger.rows.length,332);assert.equal(new Set(ledger.rows.map(r=>r.sourceId)).size,332);
 let queries=0;for(let i=0;i<ledger.rows.length;i+=40){const group=ledger.rows.slice(i,i+40),cs=await api.schoolCitations(group.map(r=>r.sourceId));
  for(let j=0;j<group.length;j++){const w=group[j],c=cs[j],p=await api.principalEvidence(w.sourceId);
   assert.equal(c.sourceKey,w.sourceKey,w.head);assert.equal(c.rawGrammar,w.rawGrammar,w.head);assert.equal(c.citation.entry,w.citation,w.head);
   assert.deepEqual(canon(p.slots[139].readings.map(r=>r.surface)),canon(w.perfect),w.head);assert.deepEqual(canon(p.slots[265].readings.map(r=>r.surface)),canon(w.supine),w.head);
   assert.equal(w.certified,false);assert.equal(w.selected,null);
   if(!w.priority&&!['qualified-existing-overlay','implemented-new-overlay-pending-check'].includes(w.reviewState)){
    const effective=correctEditorialSchoolCitation(c);assert.equal(effective.citation.entry,c.citation.entry,w.head);assert.equal(effective.citation.complete,c.citation.complete,w.head);assert.equal(effective.status,c.status,w.head);assert.equal(effective.principalReview?.reviewState,w.reviewState,w.head);assert.equal(effective.requiresConfirmation,true);assert.equal(correctEditorialSchoolCitation({...c,rawGrammar:'different'}).principalReview,undefined);
   }queries++;
  }
 }console.log('COMPREHENSIVE_PRINCIPAL_REVIEW '+JSON.stringify({identities:queries,states:ledger.summary.byReviewState,selected:0,certified:0}));
});
test('three new exact lexical overlays preserve original identities and publish no synthetic families',async()=>{
 const api=await openNativeLatinCatalogue({principalEvidence:true,queryEvidence:true});const native=async q=>normalizeEngineCandidates('la',rawCandidates(await api.analyze(q)));
 for(const w of ledger.newOverlays){
  const [c]=await api.schoolCitations([w.sourceId]),p=await api.latin(w.sourceId),before=structuredClone(p),e=projectEffectiveParadigm(p),citation=correctEditorialSchoolCitation(c);
  assert.equal(citation.citation.entry,w.newEntry,w.lemma);assert.equal(citation.editorialCorrection.id,w.id);assert.equal(citation.requiresConfirmation,true);assert.equal(citation.selected,null);assert.deepEqual(structuredClone(p),before);
  if(w.oldStem){assert.equal(e.excludedReadings.length,32,w.lemma);const a=makeAnalysis({language:'la',word:w.oldPerfect,candidates:await native(w.oldPerfect)});assert.ok(!a.candidates.some(c=>c.sourceId===w.sourceId));assert.ok(a.excludedCandidates.some(c=>c.sourceId===w.sourceId));}
  else {assert.equal(e.excludedReadings,undefined);assert.ok(e.readings.some(r=>r.sourceTagId===139&&plain(r.surface)==='lascii'&&r.principalReview));assert.ok(e.readings.some(r=>r.sourceTagId===265&&plain(r.surface)==='lascitum'&&r.principalReview));}
  for(const [form,slot] of [[w.additionalPerfect,'perfect'],[w.supine,'supine']]){if(!form)continue;const r=e.readings.find(r=>r.surface===form&&r.effectiveSlot===slot);assert.ok(r,form);assert.equal(r.sourceTagId,null);assert.equal(r.editorialCorrection.requiresConfirmation,true);assert.ok(principalSupplementRequests('la',form).some(x=>x.sourceId===w.sourceId));const raw=await native(form),anchors=await native(w.lemma),a=makeAnalysis({language:'la',word:form,candidates:supplementPrincipalReadings(form,raw,p,anchors)});assert.ok(a.candidates.some(c=>c.sourceId===w.sourceId&&c.readings.some(r=>r.surface===form&&r.editorialCorrection?.id===w.id)),form);}
 }
 const original=(await native('renodavi'));const a=makeAnalysis({language:'la',word:'renodavi',candidates:original});assert.ok(a.candidates.some(c=>c.sourceId==='19030'&&c.readings.some(r=>r.principalReview?.kind==='generated-perfect-conflicting-source-tradition')));
});
