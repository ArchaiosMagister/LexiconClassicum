import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {prepareEulexisData} from '../eulexis-data.mjs';
import {compileGreekIndex,greekParadigm} from '../greek-paradigms.mjs';
const p=await prepareEulexisData(await readFile(process.argv[2]??'.lexicon-local/eulexis-local.json'));
const start=performance.now(),index=compileGreekIndex(p.files),stats=index.stats;
assert.equal(stats.lemmaIds,98518);assert.equal(stats.compoundIdentities,19554);assert.equal(stats.formRows,911519);assert.equal(stats.encodedReadings,1545928);assert.equal(stats.retainedReadings,1426657);assert.equal(stats.duplicateEncodings,119271);assert.equal(stats.compoundReadings,82400);assert.equal(stats.completeSix.direct,230);assert.equal(stats.completeSix.compound,0);assert.equal(stats.unknownTags,0);
let count=0,encoded=0,compounds=0,empty=0;const examples={},targets=new Set(['lu/w','gra/fw','lamba/nw','ti/qhmi','di/dwmi','a)/nqrwpos']);
for(let i=0;i<32;i++)for(const [id,e] of index.bucket(i)){
 count+=e.rows.length;encoded+=e.rows.reduce((n,r)=>n+r[4],0);if(id.includes('|'))compounds++;else if(!e.rows.length)empty++;
 if(!id.includes('|')&&targets.has(e.beta)){
  const p=greekParadigm(index.bucket(i),index.tags,id,{limit:5});examples[p.lemma]={sourceId:id,total:p.total,principalPartCounts:Object.fromEntries(Object.entries(p.principalParts).map(([k,v])=>[k,v.length])),genitives:p.genitives.length};
  assert.equal(p.selected,null);assert.equal(p.certified,false);
 }
}
assert.equal(count,stats.retainedReadings);assert.equal(encoded,stats.encodedReadings);assert.equal(compounds,stats.compoundIdentities);assert.equal(Object.keys(examples).length,6);
console.log(JSON.stringify({stats,emptyDirectIdentities:empty,examples,elapsedMs:Math.round(performance.now()-start),peakRssBytes:process.resourceUsage().maxRSS*1024},null,2));
