import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {decodeGreekTag} from '../lexicon-greek-tags.mjs';
test('the only vendor engine change is raw morphology tag retention',async()=>{
 const original=await readFile(new URL('../vendor/eulexis/greek.js',import.meta.url),'utf8');
 const modified=await readFile(new URL('../vendor/eulexis/greek-tagged.js',import.meta.url),'utf8');
 const needle="g.formes.push({ forme: fu, exact, morpho: mm.morpho, dial: mm.dial });";
 assert.equal(original.split(needle).length,2);
 assert.equal(modified,"/* Lexicon Core adaptation: preserve raw Eulexis morphology tag and ID. GPL v3; upstream attribution below. */\n"+original.replace(needle,"g.formes.push({ forme: fu, exact, morpho: mm.morpho, dial: mm.dial, tagId: m, tag: this.morphs[m] || '' });"));
});
test('raw tag decoder retains irregular labels, multi-case readings and unknown tokens',()=>{
 const x=decodeGreekTag('masc/fem nom/voc 1st sg (epic) irreg_comp hypothetical');
 assert.deepEqual(x.genders,['masculine','feminine']);assert.deepEqual(x.grammaticalCases,['nominative','vocative']);
 assert.deepEqual(x.persons,[1]);assert.deepEqual(x.degrees,['comparative']);assert.deepEqual(x.tagFlags,['irreg_comp']);
 assert.deepEqual(x.unknownTagTokens,['hypothetical']);
});
