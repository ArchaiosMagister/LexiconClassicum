import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {openNativeLatinCatalogue} from '../../scripts/native-latin-catalogue.mjs';
import {normalizeEngineCandidates,makeAnalysis,projectEffectiveParadigm,correctEditorialSchoolCitation,principalSupplementRequests,supplementPrincipalReadings,displayMorphology,latinSourceSpelling} from '../../lexicon-contract.mjs';
const ledger=JSON.parse(await readFile(new URL('../../docs/audits/principal-priority-followup-20261211.json',import.meta.url),'utf8'));
const later=JSON.parse(await readFile(new URL('../../docs/audits/principal-priority-closure-20261211.json',import.meta.url),'utf8'));
const individual=JSON.parse(await readFile(new URL('../../docs/audits/principal-individual-followup-20261211.json',import.meta.url),'utf8'));
const plain=s=>latinSourceSpelling(s).normalize('NFD').replace(/[\u0304\u0306]/gu,'').normalize('NFC').toLowerCase();
const canon=xs=>[...new Set(xs.map(plain))].sort();
function rawCandidates(tokens){
 return tokens.length===1?(tokens[0].cands??[]).map(c=>({lemma:c.lemma,sourceId:c.lid??null,gloss:c.gloss??null,morphos:c.morphos??[],readings:c.readings??[],pos:c.pos??'',categories:c.cats??[]})):[];
}
test('twelve exact principal revisions remove unsupported generated families and preserve separate documented alternatives',async()=>{
 const api=await openNativeLatinCatalogue({principalEvidence:true,queryEvidence:true});
 const rows=ledger.rows,cs=await api.schoolCitations(rows.map(w=>w.sourceId));let excluded=0,supplements=0,queries=0;
 const native=async q=>normalizeEngineCandidates('la',rawCandidates(await api.analyze(q)));
 for(let i=0;i<rows.length;i++){
  const w=rows[i],p=await api.latin(w.sourceId),proof=await api.principalEvidence(w.sourceId),before=structuredClone(p),e=projectEffectiveParadigm(p),citation=correctEditorialSchoolCitation(cs[i]);
  assert.equal(p.sourceKey,w.sourceKey,w.lemma);assert.equal(p.rawGrammar,w.grammar,w.lemma);assert.equal(cs[i].citation.entry,w.oldEntry,w.lemma);assert.equal(citation.citation.entry,w.newEntry,w.lemma);
  assert.equal(citation.certified,false);assert.equal(citation.selected,null);assert.equal(citation.editorialCorrection.id,w.id);
  if(w.requiresConfirmation)assert.equal(citation.requiresConfirmation,true);
  assert.ok(proof.slots[139].readings.every(r=>r.proofs.every(p=>p.kind==='model-generated-radical')));
  assert.equal(e.excludedReadings.length,32,w.lemma);assert.deepEqual(structuredClone(p),before);excluded+=32;
  assert.deepEqual(canon(e.readings.filter(r=>r.sourceTagId===265).map(r=>r.surface)),canon(p.readings.filter(r=>r.sourceTagId===265).map(r=>r.surface)),w.lemma);
  const old=await native(w.oldPerfect),a=makeAnalysis({language:'la',word:w.oldPerfect,candidates:old});
  assert.ok(old.some(c=>c.sourceId===w.sourceId),w.oldPerfect);assert.ok(!a.candidates.some(c=>c.sourceId===w.sourceId),w.oldPerfect);assert.ok(a.excludedCandidates.some(c=>c.sourceId===w.sourceId));queries++;
  if(w.additionalPerfect){
   const f=w.additionalPerfect,r=e.readings.find(r=>r.effectiveSlot==='perfect'&&r.surface===f);assert.ok(r,w.lemma);assert.equal(r.sourceTagId,null);assert.equal(r.certified,false);assert.equal(r.editorialCorrection.requiresConfirmation,true);
   const request=principalSupplementRequests('la',f).find(x=>x.sourceId===w.sourceId);assert.ok(request,w.lemma);
   const raw=await native(f),anchors=await native(w.lemma),all=supplementPrincipalReadings(f,raw,p,anchors),a=makeAnalysis({language:'la',word:f,candidates:all});
   assert.ok(a.candidates.some(c=>c.sourceId===w.sourceId&&c.readings.some(r=>r.surface===f&&r.editorialCorrection?.id===w.id)),f+' '+w.lemma);
   assert.deepEqual(supplementPrincipalReadings(f,raw,p,[]),raw);supplements++;queries++;
  }
 }
 // The unrelated abandoning sense must never inherit the planting erratum.
 const a=makeAnalysis({language:'la',word:'deserui',candidates:await native('deserui')});
 assert.ok(a.candidates.some(c=>c.sourceId!=='6452'&&c.lemma==='desero'&&c.readings.some(r=>!r.editorialCorrection&&!r.principalReview)));
 console.log('PRIORITY_INDIVIDUAL_QUALIFICATION '+JSON.stringify({identities:rows.length,excluded,supplements,queries,selected:0,certified:0}));
});
test('all frozen explicit-absence source conflicts are advisory only, exact original readings and tags remain available',async()=>{
 const api=await openNativeLatinCatalogue({principalEvidence:true,queryEvidence:true}),rows=ledger.pendingSourceContradictions.filter(w=>!later.upgradedFromWarning.includes(w.sourceId)&&!individual.implementation.identities.includes(w.sourceId));
 let marked=0,queryMatched=0;const unavailable=[];
 for(let i=0;i<rows.length;i+=32){
  const group=rows.slice(i,i+32),cs=await api.schoolCitations(group.map(r=>r.sourceId));
  for(let j=0;j<group.length;j++){
   const w=group[j],p=await api.latin(w.sourceId),proof=await api.principalEvidence(w.sourceId),c=cs[j],e=projectEffectiveParadigm(p),review=correctEditorialSchoolCitation(c);
   assert.equal(c.citation.entry,w.oldEntry,w.lemma);assert.equal(review.citation.entry,c.citation.entry);assert.equal(review.citation.complete,false,w.lemma);assert.equal(review.status,'incomplete');assert.equal(review.requiresConfirmation,true);assert.equal(review.certified,false);assert.equal(review.principalReview.rawGrammar,w.grammar);assert.equal(review.editorialCorrection,undefined);
   assert.ok(proof.slots[139].readings.every(r=>r.proofs.every(p=>p.kind==='model-generated-radical')));
   assert.equal(e.readings.length,p.readings.length,w.lemma);assert.equal(e.excludedReadings,undefined);assert.equal(e.editorialCorrections,0);assert.equal(e.principalReviewCount,32,w.lemma);marked+=e.principalReviewCount;
   assert.deepEqual(e.readings.map(r=>[r.surface,r.sourceTagId,r.sourceTag]),p.readings.map(r=>[latinSourceSpelling(r.surface),r.sourceTagId,r.sourceTag]),w.lemma);
   assert.ok(e.readings.filter(r=>r.principalReview).every(r=>r.requiresConfirmation&&r.principalReview.requiresConfirmation&&displayMorphology(r).includes('pendiente de cotejo')));
   assert.equal(correctEditorialSchoolCitation({...c,sourceKey:'different'}).principalReview,undefined);
   assert.equal(correctEditorialSchoolCitation({...c,rawGrammar:'different'}).principalReview,undefined);
   const raw=normalizeEngineCandidates('la',rawCandidates(await api.analyze(w.oldPerfect))),a=makeAnalysis({language:'la',word:w.oldPerfect,candidates:raw});
   const anchor=a.candidates.find(c=>c.sourceId===w.sourceId);
   if(anchor){assert.ok(anchor.readings.some(r=>r.sourceTagId===139&&r.principalReview?.sourceId===w.sourceId),w.lemma);assert.ok(anchor.requiresConfirmation);queryMatched++;}
   else{
    // Two pinned lexical heads use a dot below u. The school display and
    // normal student query omit that sign. Test this exact alias only;
    // no general normalization or new reading is inserted.
    const aliases={'43790':'attinguavi','59029':'impinguavi'};
    const q=aliases[w.sourceId];
    if(q){
     const result=makeAnalysis({language:'la',word:q,candidates:normalizeEngineCandidates('la',rawCandidates(await api.analyze(q)))});
     const matching=result.candidates.find(c=>c.sourceId===w.sourceId);
     if(matching){assert.ok(matching.readings.some(r=>r.principalReview?.sourceId===w.sourceId&&r.sourceTagId===139),q);queryMatched++;}
     else unavailable.push({id:w.sourceId,word:w.oldPerfect,ordinaryQuery:q});
     console.log('DOTTED_U_NATIVE_QUERY '+JSON.stringify({id:w.sourceId,original:w.oldPerfect,query:q,matched:!!matching,candidates:result.candidates.map(c=>({id:c.sourceId,lemma:c.lemma,readings:c.readings.map(r=>({surface:r.surface,tag:r.sourceTagId,review:!!r.principalReview}))}))}));
    }else unavailable.push({id:w.sourceId,word:w.oldPerfect});
   }
   assert.equal(a.selected,null);
  }
 }
 assert.equal(rows.length,151);assert.equal(queryMatched,151);
 console.log('PRIORITY_PENDING_QUALIFICATION '+JSON.stringify({identities:rows.length,marked,queryMatched,unavailable,excluded:0,selected:0,certified:0}));
});

test('four individually corroborated source omissions exclude only generated active perfect families',async()=>{
 const api=await openNativeLatinCatalogue({principalEvidence:true,queryEvidence:true});
 const rows=individual.rows.filter(r=>r.overlay).map(r=>r.overlay),cs=await api.schoolCitations(rows.map(w=>w.sourceId));
 assert.equal(rows.length,4);let excluded=0;
 for(let i=0;i<rows.length;i++){
  const w=rows[i],p=await api.latin(w.sourceId),before=structuredClone(p),proof=await api.principalEvidence(w.sourceId),e=projectEffectiveParadigm(p),citation=correctEditorialSchoolCitation(cs[i]);
  assert.equal(p.sourceKey,w.sourceKey);assert.equal(p.rawGrammar,w.grammar);assert.equal(cs[i].citation.entry,w.oldEntry);assert.equal(citation.citation.entry,w.newEntry);assert.equal(citation.editorialCorrection.id,w.id);
  assert.equal(citation.selected,null);assert.equal(citation.certified,false);assert.equal(citation.requiresConfirmation,true);assert.equal(citation.citation.complete,false);
  assert.ok(proof.slots[139].readings.length&&proof.slots[139].readings.every(r=>r.proofs.every(p=>p.kind==='model-generated-radical')));
  assert.equal(e.excludedReadings.length,32,w.lemma);excluded+=e.excludedReadings.length;
  assert.deepEqual(canon(e.readings.filter(r=>r.sourceTagId===265).map(r=>r.surface)),canon(p.readings.filter(r=>r.sourceTagId===265).map(r=>r.surface)));
  assert.deepEqual(structuredClone(p),before);assert.equal(correctEditorialSchoolCitation({...cs[i],sourceKey:'different'}).editorialCorrection,undefined);
  const old=normalizeEngineCandidates('la',rawCandidates(await api.analyze(w.oldPerfect))),a=makeAnalysis({language:'la',word:w.oldPerfect,candidates:old});
  assert.ok(old.some(c=>c.sourceId===w.sourceId));assert.ok(!a.candidates.some(c=>c.sourceId===w.sourceId));assert.ok(a.excludedCandidates.some(c=>c.sourceId===w.sourceId));assert.equal(a.selected,null);
 }
 console.log('INDIVIDUAL_FOLLOWUP_QUALIFICATION '+JSON.stringify({identities:rows.length,excluded,selected:0,certified:0}));
});
