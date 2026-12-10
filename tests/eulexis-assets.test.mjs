import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {stripLemmaRows,gitBlobSHA} from '../scripts/prepare-eulexis.mjs';
test('exact source-code hash and resource inventory',async()=>{
  const base=new URL('../vendor/eulexis/',import.meta.url);
  const manifest=JSON.parse(await readFile(new URL('source-manifest.json',base),'utf8'));
  assert.equal(manifest.files.length,163);
  assert.equal(manifest.files.filter(f=>f.path.startsWith('data/f/')).length,128);
  assert.equal(manifest.files.filter(f=>f.mode==='lemma-id-beta-only').length,32);
  assert.equal(new Set(manifest.files.map(f=>f.path)).size,163);
  const bytes=await readFile(new URL('greek.js',base));
  const engine=manifest.files.find(f=>f.path==='greek.js');
  assert.equal(bytes.length,engine.size);assert.equal(gitBlobSHA(bytes),engine.gitSha);
});
test('lemma data excludes all lexical glosses, notes, supplements and frequencies',()=>{
  const a=stripLemmaRows('0\tlu/w\tia\tgloss\tj\tnote\tparadigm\nw\tlo/gos\tfr\tother\t8\tconstruction\tgenitive\n',0);
  assert.deepEqual(a,{count:2,text:'0\tlu/w\t\t\t0\t\t\nw\tlo/gos\t\t\t0\t\t\n'});
});
test('invalid shard IDs, empty lemmas and duplicate IDs are rejected',()=>{
  for(const input of ['1\tlu/w\tgloss\n','0\t\n','0\tlu/w\n0\tlo/gos\n'])assert.throws(()=>stripLemmaRows(input,0));
});
