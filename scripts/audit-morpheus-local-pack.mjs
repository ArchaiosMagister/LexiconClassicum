// Run locally on the full verified package; never supply it to public CI.
import assert from 'node:assert/strict';import {openAsBlob} from 'node:fs';import {readPackageHeader,blockSlice,decodeBlock,generatedParadigm,MORPHEUS_PACK_PIN} from '../morpheus-pack.mjs';
const file=await openAsBlob(process.argv[2]),h=await readPackageHeader(file),queries=new Set(),ids=new Set();let readings=0,skipped=0;
const start=performance.now(),examples={};
for(let i=0;i<h.blocks.length;i++){
 const rows=await decodeBlock(blockSlice(file,h,i),h,i);
 for(const [id,row] of rows){
  assert(!ids.has(id));ids.add(id);if(queries.has(row.query))continue;queries.add(row.query);
  readings+=row.generatedGroups.reduce((n,g)=>n+g.readings.length,0);skipped+=row.skippedRecords;
  if(['lu/w','gra/fw','lamba/nw','di/dwmi','ti/qhmi'].includes(row.query)){const p=generatedParadigm(row,id,{limit:1});examples[row.query]={sourceId:id,groups:p.groups.length,slots:Object.fromEntries(Object.entries(p.groups[0].principalParts).map(([k,v])=>[k,v.length])),total:p.groups[0].total};assert.equal(p.certified,false);}
 }
}
assert.equal(ids.size,MORPHEUS_PACK_PIN.identities);assert.equal(queries.size,MORPHEUS_PACK_PIN.queries);assert.equal(readings,MORPHEUS_PACK_PIN.readings);assert.equal(skipped,MORPHEUS_PACK_PIN.skippedRecords);assert.equal(Object.keys(examples).length,5);
console.log(JSON.stringify({identities:ids.size,queries:queries.size,readings,skipped,blocks:h.blocks.length,examples,elapsedMs:Math.round(performance.now()-start)},null,2));
