import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGreekPhraseology,foldGreek} from '../../experimental/phraseology/greek-phraseology.mjs';
const read=p=>JSON.parse(readFileSync(new URL('../../'+p,import.meta.url),'utf8'));
const data=read('experimental/phraseology/greek-phrases.json'),audit=read('docs/audits/greek-correlations-20261211.json'),g=createGreekPhraseology(data);
test('supplement preserves source identities, exact referenced patterns and previous entries',()=>{
 assert.equal(data.entries.length,audit.totals.current);assert.equal(audit.newIds.length,10);
 for(const id of audit.newIds){const e=g.entry(id);assert.ok(e&&e.mode==='suggest');
  for(const p of e.patterns){for(const x of p.evidence){
   assert.ok(x.ref&&x.paragraph>0&&data.sources.some(s=>s.id===x.source));
   if(p.parts.length===1){assert.equal(foldGreek(x.surface),foldGreek(p.parts[0]));assert.ok(g.lookup(x.surface).matches.some(m=>m.entry.id===id));}
   else{const match=g.detect(x.example).suggestions.find(m=>m.id===id&&m.members.map(y=>foldGreek(y.exact)).join(' ')===x.surfaceParts.map(foldGreek).join(' '));
    assert.ok(match,id+' '+x.ref);assert.equal(match.members.length,2);}
  }}
 }
});
test('both school correlations retain intervening words and cannot cross punctuation or paragraphs',async()=>{
 for(const [text,id] of [['οἱ μὲν μείζους οἱ δὲ ἐλάττους','grc:phrase:men-de'],['οὔτε στρατηγοῦ οὔτε ἰδιώτου','grc:phrase:oute-oute']]){
  const d=await g.openDocument({documentId:'fixture',revision:'1',text}),h=d.detect().suggestions.find(s=>s.id===id);
  assert.ok(h);assert.equal(d.plan({mode:'all'}).groups.length,0);d.accept(h.occurrenceId);
  assert.equal(d.plan({mode:'all'}).groups.length,1);assert.ok(d.plan({mode:'all'}).individuals.length>=1);
 }
 for(const s of ['μέν, δέ','μέν· δέ','μέν\n\nδέ','οὔτε· οὔτε','οὔτε\n\nοὔτε'])assert.ok(g.detect(s).suggestions.every(h=>!audit.newIds.includes(h.id)),s);
 assert.ok(g.lookup('μέν … δέ').matches.some(m=>m.entry.id==='grc:phrase:men-de'));
 assert.ok(g.lookup('οὔτε … οὔτε').matches.some(m=>m.entry.id==='grc:phrase:oute-oute'));
});
