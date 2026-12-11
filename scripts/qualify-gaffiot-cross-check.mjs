// Read-only exact-edition audit. CLI requires the original file explicitly.
// CI logs aggregate counts only; optional full output is private/local.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {openNativeLatinCatalogue} from './native-latin-catalogue.mjs';
import {diagnoseIncompleteLatin} from '../experimental/lexicon/citation-slot-diagnostics.mjs';
import {proposeNativeCitationSupplement,proposeNativeExceptionalCitation,proposePrintedNativeVerbCitation} from '../experimental/lexicon/citation-supplements.mjs';
import {proposePluralAdjective} from '../experimental/lexicon/plural-adjective-review.mjs';
import {prepareGaffiotCrossCheck} from '../experimental/lexicon/gaffiot-citation-cross-check.mjs';
import {correctEditorialSchoolCitation} from '../lexicon-contract.mjs';
if(!process.argv[2])throw Error('Explicit path to original pinned Gaffiot JSON required');
const source=await prepareGaffiotCrossCheck(await readFile(process.argv[2])),api=await openNativeLatinCatalogue();
const count=(o,k)=>{o[k]=(o[k]??0)+1;};
const report={schema:'lexicon-gaffiot-cross-check-qualification/1',sourceRevision:source.revision,dictionaryEntries:source.entries,nativeIdentities:0,incomplete:0,byStatus:{},proposals:0,identitiesWithProposals:0,uniqueDictionaryIdentityWithProposal:0,ambiguousDictionaryIdentityWithProposal:0,additionalIdentitiesWithProposals:0,overlapNativeSupplement:0,byKind:{},byMethod:{},selected:0,certified:0,correctionWrites:0,sourceDataWrites:0};
const notationDiagnostics={nativeShapes:{},nativeMarkers:{},dictionaryShapes:{},dictionaryMarkers:{},nativeExamples:[],printedReviewInputs:[]};
const editorial={changed:0,correctedIncomplete:0,alreadyComplete:0,stillIncomplete:0,overlapReview:0,examples:[]};
const privateRows=[],dispositions={},combined={proposedIdentities:0,remainingWithoutProposal:0,bySourceSet:{},remainingByDiagnostic:{},remainingByModel:{},remainingByPOS:{},exceptionalByKind:{},exceptionalExamples:[],printedByKind:{},printedExamples:[]};
for(let offset=0;offset!==null;){
 const page=await api.latinCatalogue({offset,limit:1000});assert.equal(page.total,81981);
 for(let start=0;start<page.rows.length;start+=100){
  const rows=page.rows.slice(start,start+100),results=await api.schoolCitations(rows.map(r=>r.sourceId));
  assert.equal(results.length,rows.length);
  for(let i=0;i<rows.length;i++){
   const r=rows[i],c=results[i];assert.equal(c.sourceId,r.sourceId);report.nativeIdentities++;
   const effective=correctEditorialSchoolCitation(c);
   if(effective.editorialCorrection){editorial.changed++;if(c.status==='incomplete'&&effective.citation.complete)editorial.correctedIncomplete++;else if(c.status==='incomplete')editorial.stillIncomplete++;else editorial.alreadyComplete++;editorial.examples.push({sourceId:r.sourceId,original:c.citation.entry,effective:effective.citation.entry,correction:effective.editorialCorrection.id});}
   if(c.status!=='incomplete')continue;
   report.incomplete++;
   const d=diagnoseIncompleteLatin(r,c,await api.latin(r.sourceId)),native=proposeNativeCitationSupplement(d),plural=proposePluralAdjective(d),exceptional=proposeNativeExceptionalCitation(d),review=source.compare(d);
   const printed=proposePrintedNativeVerbCitation(d);
   const sourceSet=[native?'native':null,plural?'plural':null,exceptional?'exceptional':null,printed?'printed-native':null,review.proposals.length?'Gaffiot':null].filter(Boolean);
   count(combined.bySourceSet,sourceSet.join('+')||'none');
   for(const p of [native,plural,exceptional,printed].filter(Boolean)){assert.equal(p.identity,d.identity);assert.equal(p.selected,null);assert.equal(p.certified,false);}
   if(exceptional){count(combined.exceptionalByKind,exceptional.kind);combined.exceptionalExamples.push({sourceId:d.sourceId,original:d.entry,proposal:exceptional.entry,rawGrammar:d.rawGrammar});}
   if(printed){count(combined.printedByKind,printed.kind);combined.printedExamples.push({sourceId:d.sourceId,original:d.entry,proposal:printed.entry,rawGrammar:d.rawGrammar});}
   if(sourceSet.length){combined.proposedIdentities++;if(effective.editorialCorrection&&effective.citation.complete)editorial.overlapReview++;}
   else{combined.remainingWithoutProposal++;count(combined.remainingByDiagnostic,d.diagnostic);count(combined.remainingByModel,d.model||'unknown');count(combined.remainingByPOS,d.pos||'unknown');
    if(d.diagnostic==='present-perfect-without-supine-evidence'){
     const fields=d.rawGrammar.split(',').map(s=>s.trim());
     const shape=fields.map(v=>/^[–—-]$/u.test(v)?'dash':/^[\p{Script=Latin}\p{M}]+$/u.test(v)?'word':!v?'empty':'other').join('+');
     count(notationDiagnostics.nativeShapes,shape||'empty');
     const marker=/(?:sans supin|pas de supin|s\. sup\.|supin inusité)/iu.test(d.rawGrammar)?'explicit-text':fields.some(v=>/^[–—-]$/u.test(v))?'dash':'none';
     count(notationDiagnostics.nativeMarkers,marker);
     if(fields.length>=3&&fields.length<=5&&(marker!=='none'||fields.some((s,i)=>i>=2&&s.normalize('NFD').replace(/\p{M}/gu,'').endsWith('um')))&&notationDiagnostics.printedReviewInputs.length<80)notationDiagnostics.printedReviewInputs.push({sourceId:d.sourceId,head:d.head,entry:d.entry,rawGrammar:d.rawGrammar,category:d.category,slots:{present:d.slots.presentFirstActive,perfect:d.slots.perfectFirstActive,participle:d.slots.perfectParticipleNomMasc}});
     if(notationDiagnostics.nativeExamples.filter(e=>e.shape===shape).length<3&&notationDiagnostics.nativeExamples.length<60)notationDiagnostics.nativeExamples.push({sourceId:d.sourceId,head:d.head,rawGrammar:d.rawGrammar,shape});
     for(const m of review.matches){const p=m.notationProfile;if(!p)continue;count(notationDiagnostics.dictionaryShapes,p.descriptorCount+'|'+p.fieldShape);count(notationDiagnostics.dictionaryMarkers,p.explicitSupineAbsence?'explicit-text':p.explicitDash?'dash':'none');}
    }
   }
   count(report.byStatus,review.status);
   if(review.proposals.length){
    report.identitiesWithProposals++;if(review.matches.length===1)report.uniqueDictionaryIdentityWithProposal++;else report.ambiguousDictionaryIdentityWithProposal++;
    if(native)report.overlapNativeSupplement++;else report.additionalIdentitiesWithProposals++;
    for(const p of review.proposals){assert.equal(p.selected,null);assert.equal(p.certified,false);report.proposals++;count(report.byKind,p.kind);count(report.byMethod,p.method);}
   }
   const disposition=sourceSet.length?'documented-review-proposal':effective.editorialCorrection&&effective.citation.complete?'editorial-completion-candidate':review.status==='no-dictionary-match'?'no-independent-dictionary-match':review.status==='no-unique-native-query'?'ambiguous-or-missing-native-query':'insufficient-independent-principal-or-gender-evidence';
   count(dispositions,disposition);
   if(process.argv[3])privateRows.push({identity:d.identity,sourceId:d.sourceId,head:d.head,sourceKey:r.sourceKey,rawGrammar:d.rawGrammar,model:d.model,originalEntry:d.entry,diagnostic:d.diagnostic,disposition,selected:null,certified:false,requiresConfirmation:true,slots:d.slots,nativeSupplement:native,pluralSupplement:plural,exceptionalSupplement:exceptional,printedSupplement:printed,review});
  }
 }
 offset=page.nextOffset;
}
assert.equal(report.nativeIdentities,81981);assert.equal(report.incomplete,2469);
assert.equal(combined.proposedIdentities+combined.remainingWithoutProposal,report.incomplete);
report.dispositions=dispositions;assert.equal(Object.values(dispositions).reduce((a,b)=>a+b,0),report.incomplete);report.combined=combined;report.notationDiagnostics=notationDiagnostics;report.editorial=editorial;report.remainingWithoutProposalOrEditorialCompletion=combined.remainingWithoutProposal-editorial.correctedIncomplete+editorial.overlapReview;
if(process.argv[3])await writeFile(process.argv[3],JSON.stringify({schema:'lexicon-private-gaffiot-review/1',report,rows:privateRows},null,2)+'\n',{flag:'wx'});
console.log('GAFFIOT_CROSS_CHECK '+JSON.stringify(report));
