import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {openNativeLatinCatalogue} from '../../scripts/native-latin-catalogue.mjs';
import {normalizeEngineCandidates,makeAnalysis} from '../../lexicon-contract.mjs';

const frozen=JSON.parse(await readFile(new URL('../../docs/audits/principal-priority-native-input-20261211.json',import.meta.url),'utf8'));
test('frozen remaining priority identities and participial competing readings, exact pinned engine',async()=>{
 const api=await openNativeLatinCatalogue({principalEvidence:true,queryEvidence:true});
 for(const word of ["magnis","versatus","periculis","parvis","profectus","rebus","magnam","progressus","urbem","magna","pericula","condendamve","senatus","populi","populique","publico","me","praesidio"]){
 const tokens=await api.analyze(word),raw=tokens.length===1?(tokens[0].cands??[]).map(c=>({lemma:c.lemma,sourceId:c.lid??null,gloss:c.gloss??null,morphos:c.morphos??[],readings:c.readings??[],pos:c.pos??'',categories:c.cats??[]})):[];
 const a=makeAnalysis({language:'la',word,candidates:normalizeEngineCandidates('la',raw)});
 console.log('PARTICIPLE_COMPETITION '+JSON.stringify({word,candidates:a.candidates.map(c=>({id:c.sourceId,lemma:c.lemma,pos:c.posRaw,model:c.gloss?.model,readings:c.readings.map(r=>({surface:r.surface,tag:r.sourceTag,tagId:r.sourceTagId,cases:r.grammaticalCases,genders:r.genders,numbers:r.numbers,moods:r.moods,persons:r.persons,tenses:r.tenses,voices:r.voices,enclitic:r.enclitic}))}))}));
 assert.equal(a.selected,null);
 }
 for(let i=0;i<frozen.ids.length;i+=32){
 const ids=frozen.ids.slice(i,i+32),cs=await api.schoolCitations(ids);
 for(let j=0;j<ids.length;j++){
 const p=await api.principalEvidence(ids[j]);assert.equal(p.sourceId,ids[j]);for(const slot of [121,139,265])assert.equal(p.slots[slot].matchesOriginal,true);
 console.log('PRIORITY_NATIVE_REVIEW '+JSON.stringify({...p,citation:cs[j].citation.entry}));
 }
 }
 assert.equal(frozen.ids.length,181);
});
