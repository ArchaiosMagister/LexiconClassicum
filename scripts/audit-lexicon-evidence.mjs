// Aggregate only: never emit dictionary entries or their raw text.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {SOURCE,inspect} from '../core.mjs';
import {leadingGrammar,normalizedHead,makeEnunciation} from '../reading-tools.mjs';
import {normalizeLatinEvidence} from '../lexicon-normalizers.mjs';
const source=process.argv[2]?await readFile(process.argv[2]):Buffer.from(await (async()=>{
  const r=await fetch(SOURCE.url,{signal:AbortSignal.timeout(120000)});
  if(!r.ok)throw Error('Gaffiot HTTP '+r.status);
  return r.arrayBuffer();
})());
assert.equal(source.length,SOURCE.bytes);
assert.equal(createHash('sha1').update('blob '+source.length+'\0').update(source).digest('hex'),SOURCE.sha);
const rows=JSON.parse(source.toString('utf8'));inspect(rows);
const counts={records:rows.length,categories:{},status:{},conjugations:{},legacyTeacher:0,completeCandidates:0,newCompleteCandidates:0,legacyMatchesCandidate:0,legacyDisagreements:0,alternativePerfects:0,partialPerfect:0,nominalWithGrammar:0,genderOnly:0};
const inc=(object,key)=>object[key]=(object[key]??0)+1;
for(const row of rows){
  const sourceHead=normalizedHead(row);
  const grammar=leadingGrammar(row);
  const r=normalizeLatinEvidence({rawHead:row.latin_raw,head:sourceHead,...grammar});
  assert.equal(r.sourceHead,sourceHead);
  assert.deepEqual(r.genders,grammar.genders);
  assert.deepEqual(r.grammar.map(g=>g.value),grammar.des);
  inc(counts.categories,r.category);inc(counts.status,r.status);
  if(r.conjugation)inc(counts.conjugations,r.conjugation);
  const legacy=makeEnunciation(row,{format:'teacher'});
  if(!legacy.fallback)counts.legacyTeacher++;
  if(r.status==='nominal-evidence')counts.nominalWithGrammar++;
  if(r.status==='gender-only')counts.genderOnly++;
  if(r.status==='verb-partial'){
    counts.partialPerfect++;
    assert.equal(r.forms.supine.length,0);
    assert.equal(r.teacherCandidates.length,0);
  }
  if(r.teacherCandidates.length){
    counts.completeCandidates++;
    if(r.forms.perfect.length>1)counts.alternativePerfects++;
    if(legacy.fallback)counts.newCompleteCandidates++;
    else if(r.teacherCandidates.some(c=>c.latin===legacy.selected.latin&&c.meta===legacy.selected.meta))counts.legacyMatchesCandidate++;
    else counts.legacyDisagreements++;
  }
}
assert.equal(Object.values(counts.categories).reduce((a,b)=>a+b,0),rows.length);
assert.equal(Object.values(counts.status).reduce((a,b)=>a+b,0),rows.length);
console.log(JSON.stringify(counts,null,2));
// A disagreement is a review item, not an automatic change.
