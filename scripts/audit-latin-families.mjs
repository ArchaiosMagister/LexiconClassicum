// Full public pinned Gaffiot, aggregate metrics only.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {SOURCE,inspect} from '../core.mjs';
import {leadingGrammar,normalizedHead,makeEnunciation} from '../reading-tools.mjs';
import {normalizeLatinEvidence} from '../lexicon-normalizers.mjs';
import {latinFamilyCandidates} from '../latin-family-candidates.mjs';
const bytes=process.argv[2]?await readFile(process.argv[2]):Buffer.from(await (async()=>{const r=await fetch(SOURCE.url,{signal:AbortSignal.timeout(120000)});if(!r.ok)throw Error('Gaffiot HTTP '+r.status);return r.arrayBuffer();})());
assert.equal(bytes.length,SOURCE.bytes);assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),SOURCE.sha);
const rows=JSON.parse(bytes.toString('utf8'));inspect(rows);
const counts={records:rows.length,candidateEntries:0,completeEntries:0,partialOnly:0,newComplete:0,legacyMatches:0,legacyDisagreements:0,basicMatches:0,basicDisagreements:0,byConjugation:{},byFamily:{}};
const inc=(m,k)=>m[k]=(m[k]??0)+1;
for(const row of rows){
 const input={rawHead:row.latin_raw,head:normalizedHead(row),...leadingGrammar(row)};
 const candidates=latinFamilyCandidates(input);if(!candidates.length)continue;
 counts.candidateEntries++;for(const c of candidates){inc(counts.byFamily,c.rule);assert.equal(c.status,'candidate-needs-check');}
 const complete=candidates.filter(c=>c.teacher);
 if(!complete.length){counts.partialOnly++;continue;}
 counts.completeEntries++;for(const c of complete)inc(counts.byConjugation,c.conjugation);
 const legacy=makeEnunciation(row,{format:'teacher'}),basic=normalizeLatinEvidence(input);
 if(!legacy.fallback){if(complete.some(c=>c.teacher.latin===legacy.selected.latin&&c.teacher.meta===legacy.selected.meta))counts.legacyMatches++;else counts.legacyDisagreements++;}
 if(basic.teacherCandidates.length){if(complete.some(c=>basic.teacherCandidates.some(b=>c.teacher.latin===b.latin&&c.teacher.meta===b.meta)))counts.basicMatches++;else counts.basicDisagreements++;}
 if(legacy.fallback&&!basic.teacherCandidates.length)counts.newComplete++;
}
assert.equal(counts.candidateEntries,counts.completeEntries+counts.partialOnly);
console.log(JSON.stringify(counts,null,2));
