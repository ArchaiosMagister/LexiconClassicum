// Read-only exact-edition audit. CLI requires the original file explicitly.
// CI logs aggregate counts only; optional full output is private/local.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {openNativeLatinCatalogue} from './native-latin-catalogue.mjs';
import {diagnoseIncompleteLatin} from '../experimental/lexicon/citation-slot-diagnostics.mjs';
import {proposeNativeCitationSupplement} from '../experimental/lexicon/citation-supplements.mjs';
import {prepareGaffiotCrossCheck} from '../experimental/lexicon/gaffiot-citation-cross-check.mjs';
if(!process.argv[2])throw Error('Explicit path to original pinned Gaffiot JSON required');
const source=await prepareGaffiotCrossCheck(await readFile(process.argv[2])),api=await openNativeLatinCatalogue();
const count=(o,k)=>{o[k]=(o[k]??0)+1;};
const report={schema:'lexicon-gaffiot-cross-check-qualification/1',sourceRevision:source.revision,dictionaryEntries:source.entries,nativeIdentities:0,incomplete:0,byStatus:{},proposals:0,identitiesWithProposals:0,uniqueDictionaryIdentityWithProposal:0,ambiguousDictionaryIdentityWithProposal:0,additionalIdentitiesWithProposals:0,overlapNativeSupplement:0,byKind:{},byMethod:{},selected:0,certified:0,correctionWrites:0,sourceDataWrites:0};
const privateRows=[];
for(let offset=0;offset!==null;){
 const page=await api.latinCatalogue({offset,limit:1000});assert.equal(page.total,81981);
 for(let start=0;start<page.rows.length;start+=100){
  const rows=page.rows.slice(start,start+100),results=await api.schoolCitations(rows.map(r=>r.sourceId));
  assert.equal(results.length,rows.length);
  for(let i=0;i<rows.length;i++){
   const r=rows[i],c=results[i];assert.equal(c.sourceId,r.sourceId);report.nativeIdentities++;
   if(c.status!=='incomplete')continue;
   report.incomplete++;
   const d=diagnoseIncompleteLatin(r,c,await api.latin(r.sourceId)),native=proposeNativeCitationSupplement(d),review=source.compare(d);
   count(report.byStatus,review.status);
   if(review.proposals.length){
    report.identitiesWithProposals++;if(review.matches.length===1)report.uniqueDictionaryIdentityWithProposal++;else report.ambiguousDictionaryIdentityWithProposal++;
    if(native)report.overlapNativeSupplement++;else report.additionalIdentitiesWithProposals++;
    for(const p of review.proposals){assert.equal(p.selected,null);assert.equal(p.certified,false);report.proposals++;count(report.byKind,p.kind);count(report.byMethod,p.method);}
   }
   if(process.argv[3])privateRows.push({identity:d.identity,nativeSupplement:native,review});
  }
 }
 offset=page.nextOffset;
}
assert.equal(report.nativeIdentities,81981);assert.equal(report.incomplete,2469);
if(process.argv[3])await writeFile(process.argv[3],JSON.stringify({schema:'lexicon-private-gaffiot-review/1',report,rows:privateRows},null,2)+'\n',{flag:'wx'});
console.log('GAFFIOT_CROSS_CHECK '+JSON.stringify(report));
