import assert from 'node:assert/strict';import {test} from 'node:test';
import {readPackageHeader,blockSlice,decodeBlock,generatedParadigm} from '../morpheus-pack.mjs';import {fixture} from './morpheus-fixture.mjs';
test('exact source identities and all variants, no automatic selection',async()=>{
 const {bytes,pin,row}=fixture(),blob=new Blob([bytes]),h=await readPackageHeader(blob,pin);
 const rows=await decodeBlock(blockSlice(blob,h,0,pin),h,0);assert.deepEqual(rows.get('59590'),row);assert.equal(rows.get('59590'),rows.get('59591'));
 const p=generatedParadigm(rows.get('59591'),'59591',{limit:1});assert.equal(p.requestedIdentity.rawLemma,'lu/w2');assert.equal(p.identityRelation,'eulexis-query-spelling-only');assert.equal(p.selected,null);assert.equal(p.certified,false);assert.equal(p.groups[0].total,2);assert.equal(p.groups[0].nextOffset,1);assert.equal(p.groups[0].principalParts.future[0].surface,'λύσω');assert.equal(p.groups[0].readings[0].beta,'lu_/w');
});
test('reject altered header, corrupt block and wrong size',async()=>{
 const {bytes,pin}=fixture(),b=Buffer.from(bytes);b[20]^=1;await assert.rejects(readPackageHeader(new Blob([b]),pin));
 const c=Buffer.from(bytes);c[c.length-10]^=1;const blob=new Blob([c]),h=await readPackageHeader(blob,pin);await assert.rejects(decodeBlock(blockSlice(blob,h,0,pin),h,0));await assert.rejects(readPackageHeader(new Blob([bytes.subarray(0,-1)]),pin));
});
