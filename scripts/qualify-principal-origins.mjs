import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {openNativeLatinCatalogue} from './native-latin-catalogue.mjs';
import {auditNativePrincipalParts,isPrincipalDiscrepancy,preparePrincipalDictionary} from '../experimental/lexicon/native-principal-review.mjs';
if(!process.argv[2])throw Error('Explicit pinned Gaffiot path required');
const api=await openNativeLatinCatalogue({principalEvidence:true}),dictionary=await preparePrincipalDictionary(await readFile(process.argv[2]));
const stats={schema:'lexicon-principal-origin-audit/1',identities:0,verbs:0,printedProfiles:0,discrepancies:0,byModel:{},perfectOutcomes:{},supineOutcomes:{},perfectOrigins:{},supineOrigins:{},discrepancyOrigins:{},dictionary:{matched:0,corroborated:0,multipleMatches:0},selected:0,certified:0,examples:[],corroboratedExamples:[]};
const count=(o,k)=>{o[k]=(o[k]??0)+1;},rows=[];
for(let offset=0;offset!==null;){
 const page=await api.latinCatalogue({offset,limit:1000});assert.equal(page.total,81981);stats.identities+=page.rows.length;
 const verbs=page.rows.filter(r=>r.partOfSpeech==='v');
 for(let i=0;i<verbs.length;i+=100){
  const batch=verbs.slice(i,i+100),citations=await api.schoolCitations(batch.map(r=>r.sourceId));
  for(let j=0;j<batch.length;j++){
   const row=batch[j],record=await api.principalEvidence(row.sourceId);
   const d=auditNativePrincipalParts(row,citations[j],record);stats.verbs++;count(stats.byModel,d.model);
   if(d.printed)stats.printedProfiles++;
   count(stats.perfectOutcomes,d.perfect.outcome);count(stats.supineOutcomes,d.supine.outcome);
   const origin=s=>!s.readings.length?'empty':s.explicit&&s.generatedOnly?'mixed':s.explicit?'explicit':'generated-only';
   count(stats.perfectOrigins,origin(d.perfect));count(stats.supineOrigins,origin(d.supine));
   if(!isPrincipalDiscrepancy(d))continue;
   stats.discrepancies++;
   const signature=[d.perfect.outcome,d.supine.outcome,origin(d.perfect),origin(d.supine)].join('|');
   count(stats.discrepancyOrigins,signature);
   const matches=dictionary.compare(d);
   if(matches.length)stats.dictionary.matched++;
   if(matches.length>1)stats.dictionary.multipleMatches++;
   if(matches.some(m=>m.supported.length))stats.dictionary.corroborated++;
   const example={id:d.sourceId,head:d.head,model:d.model,grammar:d.rawGrammar,citation:d.originalCitation,perfect:d.perfect,supine:d.supine,signature,dictionary:matches};
   if(stats.examples.filter(x=>x.signature===signature).length<3&&stats.examples.length<70)stats.examples.push(example);
   if(matches.some(m=>m.supported.length)&&stats.corroboratedExamples.length<50)stats.corroboratedExamples.push(example);
   if(process.argv[3])rows.push({...d,dictionary:matches});
  }
 }
 offset=page.nextOffset;
}
assert.equal(stats.identities,81981);assert.ok(stats.verbs>9000);assert.equal(stats.selected,0);
if(process.argv[3])await writeFile(process.argv[3],JSON.stringify({stats,rows},null,2)+'\n',{flag:'wx'});
console.log('PRINCIPAL_ORIGIN_AUDIT '+JSON.stringify(stats));
