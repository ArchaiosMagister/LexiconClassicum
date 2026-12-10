import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRequire} from 'node:module';
import {auditCompounds} from '../greek-compound-audit.mjs';
const {betaToUni}=createRequire(import.meta.url)('../vendor/eulexis/greek.js');
test('same surface and source tag is distinct from head-only and no head',()=>{
 const files=[
  {path:'data/l/0.txt',text:'0\tba/llw\t\t\t0\t\t\n1\tsumba/llw1\t\t\t0\t\t\n2\tsumba/llw2\t\t\t0\t\t\n3\tgra/fw\t\t\t0\t\t\n4\ta)pogra/fw\t\t\t0\t\t\n'},
  {path:'data/f/0.txt',text:'sune/balon\tsu/n-0.1;1.1;2.2\nsu/mballe\tsu/n-0.2;1.3\nape/graya\ta)po/-3.1;4.2\nkate/balon\tkata/-0.1\n'}
 ];
 const r=auditCompounds(files,betaToUni);
 assert.equal(r.compoundIdentities,3);assert.equal(r.sharedReadings,1);
 assert.equal(r.classification['same-form-and-tag'],1);assert.equal(r.classification['exact-head-only'],1);
 assert.equal(r.classification['no-direct-head'],1);assert.equal(r.multipleDirectHeadCandidates,1);
});
