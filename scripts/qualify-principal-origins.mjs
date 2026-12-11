import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {openNativeLatinCatalogue} from './native-latin-catalogue.mjs';
import {auditNativePrincipalParts,isPrincipalDiscrepancy,preparePrincipalDictionary,classifyPrintedFields} from '../experimental/lexicon/native-principal-review.mjs';
if(!process.argv[2])throw Error('Explicit pinned Gaffiot path required');
const api=await openNativeLatinCatalogue({principalEvidence:true}),dictionary=await preparePrincipalDictionary(await readFile(process.argv[2]));
const stats={schema:'lexicon-principal-origin-audit/1',identities:0,verbs:0,printedProfiles:0,discrepancies:0,byModel:{},perfectOutcomes:{},supineOutcomes:{},perfectOrigins:{},supineOrigins:{},discrepancyOrigins:{},dictionary:{matched:0,corroborated:0,multipleMatches:0},selected:0,certified:0,examples:[],corroboratedExamples:[]};
const count=(o,k)=>{o[k]=(o[k]??0)+1;},rows=[];
stats.notationClasses={};stats.shapeClasses={};stats.shapeExamples={};stats.priorityQueue=[];stats.discrepancyQueue=[];stats.legacyDiscrepancies=0;stats.discrepanciesByNotation={};stats.malformedRows=[];stats.bareSumFormatQueue=[];stats.unclassifiedNoParts=0;
for(let offset=0;offset!==null;){
 const page=await api.latinCatalogue({offset,limit:1000});assert.equal(page.total,81981);stats.identities+=page.rows.length;
 const verbs=page.rows.filter(r=>r.partOfSpeech==='v');
 for(let i=0;i<verbs.length;i+=100){
  const batch=verbs.slice(i,i+100),citations=await api.schoolCitations(batch.map(r=>r.sourceId));
  for(let j=0;j<batch.length;j++){
   const row=batch[j],record=await api.principalEvidence(row.sourceId);
   const d=auditNativePrincipalParts(row,citations[j],record);stats.verbs++;count(stats.byModel,d.model);
   const profile=classifyPrintedFields(row);count(stats.notationClasses,profile.kind);
   if(d.printed)stats.printedProfiles++;
   if(!d.printed&&['present-infinitive-only','infinitive-only'].includes(profile.kind))stats.unclassifiedNoParts++;
   if(profile.supine?.notation==='sum'&&profile.perfect?.kind==='form-or-suffix'&&d.originalCitation?.includes(' sum (')&&d.perfect.outcome==='printed-matched'&&d.supine.outcome==='printed-matched'){
    stats.bareSumFormatQueue.push({id:d.sourceId,head:d.head,sourceKey:d.sourceKey,rawLemma:d.rawLemma,model:d.model,grammar:d.rawGrammar,citation:d.originalCitation,perfect:d.perfect.readings.map(r=>r.surface),supine:d.supine.readings.map(r=>r.surface)});
   }
   const fields=row.rawGrammar.split(',').map(s=>s.trim());
   const shape=[profile.kind,fields.length,...fields.slice(0,2).map(s=>s.normalize('NFD').replace(/\p{M}/gu,'').match(/^[a-z]{1,5}$/iu)?s:'*')].join('|');
   count(stats.shapeClasses,shape);
   if(!stats.shapeExamples[profile.kind])stats.shapeExamples[profile.kind]=[];
   const sample=stats.shapeExamples[profile.kind];if(sample.length<20)sample.push({id:d.sourceId,head:d.head,grammar:d.rawGrammar,model:d.model,entry:d.originalCitation});
   for(const kind of ['perfect','supine'])for(const r of d[kind].readings)if(!/^\p{Script=Latin}[\p{Script=Latin}\p{M}]*$/u.test(r.surface.replaceAll('ў','y').replaceAll('Ў','Y'))&&stats.malformedRows.length<120)stats.malformedRows.push({id:d.sourceId,head:d.head,grammar:d.rawGrammar,model:d.model,kind,reading:r});

   count(stats.perfectOutcomes,d.perfect.outcome);count(stats.supineOutcomes,d.supine.outcome);
   const origin=s=>!s.readings.length?'empty':s.explicit&&s.generatedOnly?'mixed':s.explicit?'explicit':'generated-only';
   count(stats.perfectOrigins,origin(d.perfect));count(stats.supineOrigins,origin(d.supine));
   if(d.sourceId==='4257')console.log('PRINCIPAL_TRANSITIVE_HOMOGRAPH '+JSON.stringify({id:d.sourceId,sourceKey:d.sourceKey,rawLemma:d.rawLemma,homograph:d.homograph,model:d.model,rawGrammar:d.rawGrammar,present:d.present,perfect:d.perfect,supine:d.supine,citation:d.originalCitation}));
   if(!isPrincipalDiscrepancy(d))continue;
   stats.discrepancies++;count(stats.discrepanciesByNotation,profile.kind);if(profile.kind==='four-fields-single')stats.legacyDiscrepancies++;
   const signature=[d.perfect.outcome,d.supine.outcome,origin(d.perfect),origin(d.supine)].join('|');
   count(stats.discrepancyOrigins,signature);
   const matches=dictionary.compare(d);
   if(matches.length)stats.dictionary.matched++;
   if(matches.length>1)stats.dictionary.multipleMatches++;
   if(matches.some(m=>m.supported.length))stats.dictionary.corroborated++;
   const example={id:d.sourceId,head:d.head,model:d.model,grammar:d.rawGrammar,citation:d.originalCitation,perfect:d.perfect,supine:d.supine,signature,dictionary:matches};
   if(stats.examples.filter(x=>x.signature===signature).length<3&&stats.examples.length<70)stats.examples.push(example);
   if(matches.some(m=>m.supported.length)&&stats.corroboratedExamples.length<50)stats.corroboratedExamples.push(example);
   // Compact per-identity queue: no dictionary article text. Full native
   // evidence is regenerated on demand from the pinned source.
   const compact={id:d.sourceId,head:d.head,sourceKey:d.sourceKey,rawLemma:d.rawLemma,homograph:d.homograph,model:d.model,grammar:d.rawGrammar,citation:d.originalCitation,notation:profile.kind,signature,
    perfect:d.perfect.readings.map(r=>r.surface),supine:d.supine.readings.map(r=>r.surface),
    dictionary:matches.map(m=>({ordinal:m.ordinal,sourceHead:m.sourceHead,supported:m.supported.map(s=>s.entry)}))};
   // Narrow actual slot witnesses for the separately documented editorial
   // candidates. The whole inventory stays in the original vendor data.
   if(['4256','4257','15956','72110','73622','80994'].includes(d.sourceId)){
    console.log('PRINCIPAL_TARGET_WITNESS '+JSON.stringify({id:d.sourceId,sourceKey:d.sourceKey,rawLemma:d.rawLemma,homograph:d.homograph,model:d.model,rawGrammar:d.rawGrammar,present:d.present,perfect:d.perfect,supine:d.supine,citation:d.originalCitation}));
   }
   stats.discrepancyQueue.push(compact);
   if((d.perfect.generatedOnly&&['printed-not-matched','generated-despite-dash','generated-despite-explicit-absence','printed-partial-match'].includes(d.perfect.outcome))||
    (d.supine.generatedOnly&&['printed-not-matched','generated-despite-dash','generated-despite-explicit-absence','printed-partial-match'].includes(d.supine.outcome))||
    [d.perfect,d.supine].some(s=>s.outcome==='printed-but-empty'||s.readings.some(r=>! /^\p{Script=Latin}[\p{Script=Latin}\p{M}]*$/u.test(r.surface))))stats.priorityQueue.push(compact);
   if(process.argv[3])rows.push({...d,dictionary:matches});
  }
 }
 offset=page.nextOffset;
}
assert.equal(stats.identities,81981);assert.ok(stats.verbs>9000);assert.equal(stats.selected,0);
if(process.argv[3])await writeFile(process.argv[3],JSON.stringify({stats,rows},null,2)+'\n',{flag:'wx'});
const {discrepancyQueue,priorityQueue,shapeClasses,bareSumFormatQueue,...summary}=stats;
console.log('PRINCIPAL_NOTATION_SUMMARY '+JSON.stringify({...summary,shapeClasses:Object.entries(shapeClasses).sort((a,b)=>b[1]-a[1]).slice(0,60),queueSize:discrepancyQueue.length,prioritySize:priorityQueue.length,bareSumFormatSize:bareSumFormatQueue.length}));
for(const r of bareSumFormatQueue)console.log('PRINCIPAL_BARE_SUM_ROW '+JSON.stringify(r));
for(const r of discrepancyQueue)console.log('PRINCIPAL_REVIEW_ROW '+JSON.stringify(r));
for(const r of priorityQueue)console.log('PRINCIPAL_PRIORITY_ROW '+JSON.stringify(r));
