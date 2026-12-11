import test from 'node:test';
import assert from 'node:assert/strict';
import {openNativeLatinCatalogue} from '../../scripts/native-latin-catalogue.mjs';
import {normalizeEngineCandidates,makeAnalysis} from '../../lexicon-contract.mjs';

test('targeted native diagnostics: disputed genitives, embedded participles, and principal part witnesses',async()=>{
 const api=await openNativeLatinCatalogue({principalEvidence:true,queryEvidence:true});
 const words=['regis','patris','ducis','legis','domo','domum','villa','morte','exiguis','profecta','initiis','conditam','condendam','urbem','poeticis','magis','decora','fabulis','amissum','cum','Quintilio','Varo','exercitum','suspecto','senatus','populique','publico','me','praesidio','in','ad','ex','de'];
 for(const word of words){
  const tokens=await api.analyze(word),raw=tokens.length===1?(tokens[0].cands??[]).map(c=>({lemma:c.lemma,sourceId:c.lid??null,gloss:c.gloss??null,morphos:c.morphos??[],readings:c.readings??[],pos:c.pos??'',categories:c.cats??[]})):[];
  const a=makeAnalysis({language:'la',word,candidates:normalizeEngineCandidates('la',raw)});
  assert.equal(a.selected,null);
  console.log('CONTEXT_TARGET_NATIVE '+JSON.stringify({word,candidates:a.candidates.map(c=>({id:c.sourceId,lemma:c.lemma,pos:c.posRaw,model:c.gloss?.model,readings:c.readings.map(r=>({surface:r.surface,tag:r.sourceTag,tagId:r.sourceTagId,cases:r.grammaticalCases,genders:r.genders,numbers:r.numbers,moods:r.moods,persons:r.persons,tenses:r.tenses,voices:r.voices,enclitic:r.enclitic}))}))}));
 }
 const ids=['2107','1415','19288','582','2056','4945','6337','6358','6522','6964','65585','4933','16355','4135','4139','11270'];
 const cs=await api.schoolCitations(ids);
 for(let i=0;i<ids.length;i++){
  const p=await api.principalEvidence(ids[i]),c=cs[i];
  assert.equal(p.sourceId,ids[i]);for(const id of [121,139,265])assert.equal(p.slots[id].matchesOriginal,true);
  console.log('PRINCIPAL_TARGET_2 '+JSON.stringify({...p,citation:c.citation.entry}));
 }
});
