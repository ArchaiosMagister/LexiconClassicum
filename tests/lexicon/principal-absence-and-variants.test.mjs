import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {openNativeLatinCatalogue} from '../../scripts/native-latin-catalogue.mjs';
import {projectEffectiveParadigm,correctEditorialSchoolCitation,normalizeEngineCandidates,makeAnalysis,supplementPrincipalReadings,principalSupplementRequests} from '../../lexicon-contract.mjs';
const ledger=JSON.parse(await readFile(new URL('../../docs/audits/principal-absence-and-variants-20261211.json',import.meta.url),'utf8'));
const witnesses=JSON.parse(await readFile(new URL('../../docs/audits/principal-notation-expanded-20261211.json',import.meta.url),'utf8'));
const plain=s=>s.normalize('NFD').replace(/\p{M}/gu,'').normalize('NFC');
const canon=xs=>[...new Set(xs.map(plain))].sort();
const anchor=(p,r)=>normalizeEngineCandidates('la',[{lemma:p.rawLemma,sourceId:p.sourceId,pos:'v',gloss:{sourceId:p.sourceId,sourceKey:p.sourceKey,model:p.model,head:p.rawLemma},readings:[{forme:r.surface,morpho:r.raw,tag:r.sourceTag,tagId:r.sourceTagId,enclitic:''}]}]);
test('exact native identities distinguish nine false compound citations from true periphrases and retain independently documented perfects',async()=>{
 const api=await openNativeLatinCatalogue({principalEvidence:true});
 const group=ledger.rows.slice(0,9),cs=await api.schoolCitations(group.map(r=>r.sourceId));
 let excluded=0,preserved=0;
 for(let i=0;i<group.length;i++){
  const w=group[i],p=await api.latin(w.sourceId),proof=await api.principalEvidence(w.sourceId),native=cs[i],f=witnesses.queue.find(r=>r.id===w.sourceId),c=correctEditorialSchoolCitation(native),e=projectEffectiveParadigm(p),before=structuredClone(p);
  assert.equal(p.sourceKey,w.key,w.head);assert.equal(p.rawGrammar,w.grammar,w.head);assert.equal(native.citation.entry,w.oldEntry,w.head);assert.equal(c.citation.entry,w.newEntry,w.head);
  assert.equal(c.citation.complete,true,w.head);assert.equal(c.certified,false);assert.equal(c.selected,null);assert.equal(c.editorialCorrection.id,w.id);
  assert.equal(c.originalCitation.entry,w.oldEntry);assert.equal(e.sourceId,w.sourceId);assert.deepEqual(structuredClone(p),before);
  for(const [name,id] of [['perfect',139],['supine',265]]){assert.equal(proof.slots[id].matchesOriginal,true);assert.deepEqual(canon(proof.slots[id].readings.map(r=>r.surface)),canon(f[name]));}
  assert.deepEqual(canon(e.readings.filter(r=>r.sourceTagId===265).map(r=>r.surface)),canon(f.supine));
  const generated=w.kind==='documented-perfect-absence',old=p.readings.find(r=>r.sourceTagId===139&&plain(r.surface)===w.oldPerfect);
  const a=makeAnalysis({language:'la',word:w.oldPerfect,candidates:anchor(p,old)});
  if(generated){assert.ok(proof.slots[139].readings.every(r=>r.proofs.every(p=>p.kind==='model-generated-radical')));assert.equal(e.excludedReadings.length,32,w.head);assert.equal(a.candidates.length,0);assert.equal(a.excludedCandidates[0].sourceId,w.sourceId);excluded+=32;}
  else{assert.ok(proof.slots[139].readings.some(r=>r.proofs.some(p=>p.kind==='explicit-lexical-radical'||p.kind==='explicit-irregular')));assert.equal(c.requiresConfirmation,true);assert.equal(e.excludedReadings,undefined);assert.equal(a.candidates.length,1);preserved++;}
  assert.equal(correctEditorialSchoolCitation({...native,sourceKey:'different'}).citation.entry,w.oldEntry);
 }
 assert.equal(excluded,224);assert.equal(preserved,2);
 console.log('ABSENT_SUM_REVIEW '+JSON.stringify({identities:9,excludedGenerated:excluded,preservedExplicit:preserved,selected:0,certified:0}));
});
test('circumlino retains only the independently attested late second person, with original wrong tag preserved as provenance',async()=>{
 const api=await openNativeLatinCatalogue({principalEvidence:true}),w=ledger.rows.find(r=>r.sourceId==='4100'),p=await api.latin(w.sourceId),[native]=await api.schoolCitations([w.sourceId]),e=projectEffectiveParadigm(p),c=correctEditorialSchoolCitation(native);
 assert.equal(p.sourceKey,w.key);assert.equal(p.rawGrammar,w.grammar);assert.equal(c.citation.entry,w.newEntry);assert.equal(c.citation.complete,false);assert.equal(c.requiresConfirmation,true);
 assert.equal(e.excludedReadings.length,32);assert.ok(!e.readings.some(r=>r.sourceTagId===139));
 const r=e.readings.find(r=>r.effectiveSlot==='attested-perfect-second-person'),old=p.readings.find(r=>r.sourceTagId===139&&plain(r.surface)==='circumlinisti');
 assert.ok(r);assert.deepEqual(r.persons,[2]);assert.deepEqual(r.numbers,['singular']);assert.equal(r.sourceTagId,null);assert.equal(r.sourceTag,null);assert.equal(r.editorialCorrection.originalSourceTagId,139);assert.equal(r.originalReading.surface,old.surface);assert.equal(r.certified,false);
 const a=makeAnalysis({language:'la',word:'circumlinisti',candidates:anchor(p,old)});assert.equal(a.candidates.length,1);assert.deepEqual(a.candidates[0].readings[0].persons,[2]);assert.equal(a.excludedCandidates[0].readings[0].sourceTagId,139);
 const wrong=p.readings.find(r=>r.sourceTagId===140);assert.equal(plain(wrong.surface),'circumlinististi');assert.equal(makeAnalysis({language:'la',word:'circumlinististi',candidates:anchor(p,wrong)}).candidates.length,0);
 assert.ok(e.readings.some(r=>r.sourceTagId===265&&plain(r.surface)==='circumlitum'));
});
test('eight additional principal part repairs retain source readings and only independently supported variants',async()=>{
 const api=await openNativeLatinCatalogue({principalEvidence:true}),rows=ledger.rows.slice(10),cs=await api.schoolCitations(rows.map(r=>r.sourceId));
 let replacements=0,supplements=0;
 for(let i=0;i<rows.length;i++){
  const w=rows[i],p=await api.latin(w.sourceId),proof=await api.principalEvidence(w.sourceId),native=cs[i],c=correctEditorialSchoolCitation(native),e=projectEffectiveParadigm(p),before=structuredClone(p);
  assert.equal(p.sourceKey,w.key,w.head);assert.equal(p.rawGrammar,w.grammar,w.head);assert.equal(native.citation.entry,w.oldEntry,w.head);assert.equal(c.citation.entry,w.newEntry,w.head);assert.equal(c.certified,false);assert.equal(c.selected,null);assert.deepEqual(structuredClone(p),before);
  if(w.kind==='perfect-stem'){assert.ok(proof.slots[139].readings.every(r=>r.proofs.every(p=>p.kind==='model-generated-radical')));assert.equal(e.readings.filter(r=>r.editorialCorrection?.id===w.id).length,32);assert.ok(e.readings.some(r=>r.sourceTagId===139&&r.surface==='elavi'));assert.ok(!principalSupplementRequests('la','elavo').some(r=>r.sourceId===w.sourceId));replacements++;}
  if(w.kind==='malformed-radical'){assert.ok(proof.slots[265].readings.some(r=>plain(r.surface)==='pinstum'));assert.deepEqual(canon(e.readings.filter(r=>r.sourceTagId===139).map(r=>r.surface)),['pinsi','pinsui']);assert.deepEqual(canon(e.readings.filter(r=>r.sourceTagId===265).map(r=>r.surface)),['pinsitum','pinsum','pistum']);assert.ok(e.readings.some(r=>r.surface==='pistum'&&r.originalReading&&plain(r.originalReading.surface)==='pinstum'));replacements++;}
  if(w.supine||w.additionalPerfect){
   const form=w.supine??w.additionalPerfect,slot=w.supine?'supine':'perfect',newRow=e.readings.find(r=>r.surface===form&&r.effectiveSlot===slot);
   assert.ok(newRow,w.head);assert.equal(newRow.sourceTagId,null);assert.equal(newRow.certified,false);assert.equal(newRow.editorialCorrection.id,w.id);
   assert.equal(e.readings.filter(r=>r.editorialCorrection?.id===w.id).length,1,w.head);
   const p121=p.readings.find(r=>r.sourceTagId===121),s=supplementPrincipalReadings(form,[],p,anchor(p,p121));assert.ok(s.some(c=>c.sourceId===w.sourceId&&c.readings.some(r=>r.surface===form)),w.head);assert.deepEqual(supplementPrincipalReadings(form,[],p,[]),[]);supplements++;
  }
 }
 assert.equal(replacements,2);assert.equal(supplements,6);
 console.log('VARIANT_REVIEW '+JSON.stringify({identities:rows.length,replacements,supplements,selected:0,certified:0}));
});
