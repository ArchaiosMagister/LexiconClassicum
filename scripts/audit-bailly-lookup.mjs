import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {buildBaillyLookup,splitBaillyHead} from '../bailly-editorial.mjs';
const d=JSON.parse(await readFile(process.argv[2],'utf8')),index=buildBaillyLookup(d.entries,d.synonyms);
const stats={entries:0,exactOrBaseFailures:0,variantHeads:0,standardRecovered:0,standardCollisions:0};
for(const e of d.entries){
  stats.entries++;
  const h=splitBaillyHead(e.head);
  if(!index.search(h.raw).entries.some(x=>x.ordinal===e.ordinal)||!index.search(h.base).entries.some(x=>x.ordinal===e.ordinal))stats.exactOrBaseFailures++;
  if(/[ϐϲ]/u.test(h.raw)){
    stats.variantHeads++;
    const q=h.raw.replaceAll('ϐ','β').replaceAll('ϲ','σ');
    if(index.search(q).entries.some(x=>x.ordinal===e.ordinal))stats.standardRecovered++;
    else stats.standardCollisions++;
  }
}
assert.equal(stats.exactOrBaseFailures,0);assert.equal(stats.variantHeads,stats.standardRecovered+stats.standardCollisions);
console.log(JSON.stringify(stats,null,2));
