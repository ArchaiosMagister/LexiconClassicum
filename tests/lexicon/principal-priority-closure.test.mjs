import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {openNativeLatinCatalogue} from '../../scripts/native-latin-catalogue.mjs';
import {normalizeEngineCandidates,makeAnalysis,projectEffectiveParadigm,correctEditorialSchoolCitation,principalSupplementRequests,supplementPrincipalReadings,displayMorphology,latinSourceSpelling} from '../../lexicon-contract.mjs';
const ledger=JSON.parse(await readFile(new URL('../../docs/audits/principal-priority-closure-20261211.json',import.meta.url),'utf8'));
const plain=s=>latinSourceSpelling(s).normalize('NFD').replace(/[\u0304\u0306]/gu,'').normalize('NFC');
const canon=xs=>[...new Set(xs.map(plain))].sort();
function rawCandidates(tokens){
 return tokens.length===1?(tokens[0].cands??[]).map(c=>({lemma:c.lemma,sourceId:c.lid??null,gloss:c.gloss??null,morphos:c.morphos??[],readings:c.readings??[],pos:c.pos??'',categories:c.cats??[]})):[];
}
test('remaining priority identities and five former advisories: exact correction vs retained uncertainty',async()=>{
 const api=await openNativeLatinCatalogue({principalEvidence:true,queryEvidence:true});
 const native=async q=>normalizeEngineCandidates('la',rawCandidates(await api.analyze(q)));
 let excluded=0,supplements=0,queries=0,retained=0,missing=0;
 const ids=[...ledger.rows,...ledger.advisories],cs=await api.schoolCitations(ids.map(w=>w.sourceId));
 for(let i=0;i<ids.length;i++){
  const w=ids[i],p=await api.latin(w.sourceId),proof=await api.principalEvidence(w.sourceId),before=structuredClone(p),e=projectEffectiveParadigm(p),citation=correctEditorialSchoolCitation(cs[i]);
  assert.equal(p.sourceKey,w.sourceKey);assert.equal(p.rawGrammar,w.grammar);assert.equal(cs[i].citation.entry,w.oldEntry);assert.equal(citation.certified,false);assert.equal(citation.selected,null);assert.equal(citation.requiresConfirmation,true);
  for(const slot of [121,139,265])assert.equal(proof.slots[slot].matchesOriginal,true);
  if(w.id){
   assert.equal(citation.citation.entry,w.newEntry);assert.equal(citation.editorialCorrection.id,w.id);assert.equal(e.excludedReadings.length,32,w.lemma);
   assert.deepEqual(canon(e.readings.filter(r=>r.sourceTagId===265).map(r=>r.surface)),canon(p.readings.filter(r=>r.sourceTagId===265).map(r=>r.surface)));excluded+=32;
   const old=await native(w.oldPerfect),a=makeAnalysis({language:'la',word:w.oldPerfect,candidates:old});
   assert.ok(old.some(c=>c.sourceId===w.sourceId),w.lemma);assert.ok(!a.candidates.some(c=>c.sourceId===w.sourceId),w.lemma);assert.ok(a.excludedCandidates.some(c=>c.sourceId===w.sourceId));queries++;
   if(w.additionalPerfect){
    const f=w.additionalPerfect,r=e.readings.find(r=>r.effectiveSlot==='perfect'&&r.surface===f);assert.ok(r);assert.equal(r.sourceTagId,null);assert.equal(r.editorialCorrection.requiresConfirmation,true);
    assert.ok(principalSupplementRequests('la',f).some(x=>x.sourceId===w.sourceId));const raw=await native(f),anchors=await native(w.lemma),all=supplementPrincipalReadings(f,raw,p,anchors),a=makeAnalysis({language:'la',word:f,candidates:all});
    assert.ok(a.candidates.some(c=>c.sourceId===w.sourceId&&c.readings.some(r=>r.surface===f&&r.editorialCorrection?.id===w.id)),f);supplements++;queries++;
   }
  }else{
   assert.equal(citation.citation.entry,w.oldEntry);assert.equal(citation.citation.complete,false);assert.equal(citation.principalReview.kind,w.kind);assert.equal(citation.editorialCorrection,undefined);
   assert.equal(e.excludedReadings,undefined);assert.equal(e.editorialCorrections,0);assert.deepEqual(e.readings.map(r=>[r.surface,r.sourceTagId,r.sourceTag]),p.readings.map(r=>[latinSourceSpelling(r.surface),r.sourceTagId,r.sourceTag]));
   if(w.missingSupine){assert.equal(e.principalReview.kind,w.kind);assert.equal(e.requiresConfirmation,true);assert.equal(p.readings.some(r=>r.sourceTagId===265),false);missing++;}
   for(const [slot,form,tag] of [['perfect',w.oldPerfect,139],['supine',w.oldSupine,265]]){
    if(!form)continue;
    assert.ok(e.readings.some(r=>r.sourceTagId===tag&&plain(r.surface)===form&&r.principalReview?.slot===slot),w.lemma);
    const a=makeAnalysis({language:'la',word:form,candidates:await native(form)});
    assert.ok(a.candidates.some(c=>c.sourceId===w.sourceId&&c.readings.some(r=>r.sourceTagId===tag&&r.principalReview?.slot===slot)),form);assert.equal(a.selected,null);queries++;
   }
   retained+=e.principalReviewCount??0;
  }
  assert.deepEqual(structuredClone(p),before);assert.equal(correctEditorialSchoolCitation({...cs[i],sourceKey:'different'}).principalReview,undefined);
 }
 console.log('PRIORITY_CLOSURE_QUALIFICATION '+JSON.stringify({individual:ledger.rows.length,advisories:ledger.advisories.length,upgraded:ledger.upgradedFromWarning.length,excluded,supplements,queries,retained,missing,selected:0,certified:0}));
});
