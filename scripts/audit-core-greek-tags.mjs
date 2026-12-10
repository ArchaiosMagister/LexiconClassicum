// Check all original Eulexis morphology tags, not only sample words.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {decodeGreekTag} from '../lexicon-greek-tags.mjs';
import {parseMorphology} from '../lexicon-contract.mjs';
const require=createRequire(import.meta.url),{esMorph}=require('../vendor/eulexis/greek.js');
const dir=process.argv[2]??'.lexicon-local/eulexis';
const rows=JSON.parse(await readFile(dir+'/data/morph.json','utf8'));
const report={tags:rows.length,rawDecoded:0,translatedLossRows:0,translatedDifferences:{},unknownTokens:{},sourceTraitCounts:{}};
const fields=['genders','grammaticalCases','numbers','persons','tenses','moods','voices','degrees'];
for(const tag of rows){
 const d=decodeGreekTag(tag),translated=esMorph(tag),p=parseMorphology(translated.morpho,translated.dial);
 if(!d.unknownTagTokens.length)report.rawDecoded++;
 for(const token of d.unknownTagTokens)report.unknownTokens[token]=(report.unknownTokens[token]??0)+1;
 let mismatch=false;
 for(const f of fields){
  if(d[f].length)report.sourceTraitCounts[f]=(report.sourceTraitCounts[f]??0)+1;
  if(d[f].length!==p[f].length||d[f].some(x=>!p[f].includes(x))){mismatch=true;report.translatedDifferences[f]=(report.translatedDifferences[f]??0)+1;}
 }
 if(mismatch)report.translatedLossRows++;
}
assert.equal(rows.length,10133);
assert.equal(report.rawDecoded,rows.length);
console.log(JSON.stringify(report,null,2));
