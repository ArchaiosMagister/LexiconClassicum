import {test} from 'node:test';
import assert from 'node:assert/strict';
import {candidateKey} from '../../portable-identity.mjs';
import {buildLegacyGreekIndex,describeDirectLegacyGreek,openPinnedLegacyGreekIndex} from '../../experimental/corrections/eulexis-legacy-identities.mjs';
import {betaToUni} from '../../experimental/corrections/eulexis-beta.mjs';
import {stripHostGreekRows} from '../../scripts/recover-eulexis-from-generador.mjs';
import '../../vendor/eulexis/greek.js';
const key=(id,lemma,base=lemma,prefixes=[])=>JSON.stringify(['Eulexis',String(id),lemma,base,prefixes]);
const fixture=[{path:'data/l/1.txt',text:'1\tlo/gos1\t\t\t0\t\t\nx\tlo/gos2\t\t\t0\t\t\n'}];
test('legacy Greek identities retain homograph IDs, do not match spelling alone or decompositions',()=>{
 const x=buildLegacyGreekIndex(fixture),head=betaToUni('lo/gos1');
 assert.equal(x.stats.lemmas,2);assert.equal(x.stats.ambiguousDisplayedHeads,1);
 for(const id of [1,33]){
  const h=x.lookupLegacy(key(id,head));assert.equal(h.status,'verified');
  assert.equal(h.target.targetId,candidateKey({source:'Eulexis',sourceId:id}));
  assert.deepEqual(h.evidence.homographIds,['1','33']);
 }
 assert.equal(x.lookupLegacy(key(2,head)).status,'unknown-source-id');
 assert.equal(x.lookupLegacy(key(1,'λογος')).status,'source-head-mismatch');
 assert.equal(x.lookupLegacy(key('1|pro',head)).status,'not-direct');
 assert.equal(x.lookupLegacy(key(1,'προ + '+head,head,['προ'])).status,'not-direct');
 assert.equal(describeDirectLegacyGreek(key(1,head,head,null)),null);
});
test('isolated Betacode renderer agrees with original Eulexis implementation',()=>{
 for(const b of ['lo/gos1','a)nqrwpos','*)/anqrwpos','*zeu/s','a)/n','w(=|','e)sti/','a)gaqo/s2','lu/w','a)na-','u(+','s','s2'])
  assert.equal(betaToUni(b),globalThis.GreekUtil.betaToUni(b));
});
test('host transformation strips supplements and preserves exact ID and beta',()=>{
 const raw='1\tlo/gos1\t\t\tz\t\tλόγου\nx\tlo/gos2\t\t\t12\t\tλόγον\n';
 const s=stripHostGreekRows(raw,1);
 assert.equal(s.count,2);assert.equal(s.text,fixture[0].text);
 assert.throws(()=>stripHostGreekRows(raw,2));
 assert.throws(()=>stripHostGreekRows(raw.replace('\t\t\tz','\tes\ttranslation\tz'),1));
 assert.throws(()=>stripHostGreekRows(raw+raw,1));
 assert.throws(()=>buildLegacyGreekIndex([{...fixture[0],text:fixture[0].text+fixture[0].text}]));
});
test('an arbitrary or truncated package cannot qualify a migration identity',async()=>{
 await assert.rejects(openPinnedLegacyGreekIndex(new Uint8Array([0,1,2])));
 await assert.rejects(openPinnedLegacyGreekIndex(null));
});
