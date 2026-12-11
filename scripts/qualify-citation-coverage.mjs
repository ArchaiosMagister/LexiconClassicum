// Read-only audit of the actual pinned morphology engines. No user or host
// vocabulary, no correction writes, no generated release or published asset.
import assert from 'node:assert/strict';
import {openNativeLatinCatalogue} from './native-latin-catalogue.mjs';
import {recoverPackage} from './recover-eulexis-from-generador.mjs';
import {prepareEulexisData} from '../eulexis-data.mjs';
import {compileGreekIndex} from '../greek-paradigms.mjs';
import {auditLatinCitation,prepareGreekCitationCoverage} from '../experimental/lexicon/citation-coverage-audit.mjs';
import {diagnoseIncompleteLatin,prepareGreekSlotDiagnostics} from '../experimental/lexicon/citation-slot-diagnostics.mjs';
import {writeFile} from 'node:fs/promises';
import {proposeNativeCitationSupplement,proposeNativeExceptionalCitation,proposePrintedNativeVerbCitation} from '../experimental/lexicon/citation-supplements.mjs';
import {proposePluralAdjective} from '../experimental/lexicon/plural-adjective-review.mjs';
const count=(o,k)=>{o[k]=(o[k]??0)+1;};
const sample=(o,k,value)=>{o[k]??=[];if(o[k].length<4)o[k].push(value);};
const latin={identities:0,status:{},reasons:{},byPOS:{},incompleteByModel:{},examples:{}};
const api=await openNativeLatinCatalogue(),detailedLatin={examined:0,byDiagnostic:{},examples:{},supplements:{count:0,firstTierCount:0,extendedCount:0,byKind:{},examples:{}}};
const queue=[],pluralAdjectives={examined:0,proposed:0,byGrammar:{},examples:[],selected:0};
for(let offset=0;offset!==null;){
 const page=await api.latinCatalogue({offset,limit:1000});assert.equal(page.total,81981);
 for(let start=0;start<page.rows.length;start+=100){
  const rows=page.rows.slice(start,start+100),results=await api.schoolCitations(rows.map(r=>r.sourceId));
  assert.equal(results.length,rows.length);
  for(let i=0;i<rows.length;i++){
   const a=auditLatinCitation(rows[i],results[i]);latin.identities++;
   count(latin.status,a.status);count(latin.reasons,a.reason);
   const p=a.pos||'unknown';latin.byPOS[p]??={};count(latin.byPOS[p],a.status);
   if(a.status!=='candidate'){
    if(a.status==='incomplete'){
     count(latin.incompleteByModel,a.model||'unknown');
     const row=rows[i],native=await api.latin(row.sourceId),d=diagnoseIncompleteLatin(row,results[i],native);
     detailedLatin.examined++;count(detailedLatin.byDiagnostic,d.diagnostic);
     sample(detailedLatin.examples,d.diagnostic,{sourceId:d.sourceId,head:d.head,rawGrammar:d.rawGrammar,model:d.model,entry:d.entry,slots:Object.fromEntries(Object.entries(d.slots).map(([k,v])=>[k,v.length]))});
     const firstTier=proposeNativeCitationSupplement(d),supplement=firstTier??proposeNativeExceptionalCitation(d)??proposePrintedNativeVerbCitation(d);
     if(firstTier)detailedLatin.supplements.firstTierCount++;else if(supplement)detailedLatin.supplements.extendedCount++;
     if(supplement){assert.equal(supplement.selected,null);assert.equal(supplement.certified,false);assert.equal(supplement.requiresConfirmation,true);}
     if(supplement){detailedLatin.supplements.count++;count(detailedLatin.supplements.byKind,supplement.kind);sample(detailedLatin.supplements.examples,supplement.kind,{sourceId:d.sourceId,original:d.entry,proposal:supplement.entry,rawGrammar:d.rawGrammar});}
     const plural=proposePluralAdjective(d);
     if(d.model==='deni'&&d.category==='genders'){
      pluralAdjectives.examined++;count(pluralAdjectives.byGrammar,d.rawGrammar);
      if(plural){pluralAdjectives.proposed++;assert.equal(plural.selected,null);assert.equal(plural.certified,false);if(pluralAdjectives.examples.length<8)pluralAdjectives.examples.push({sourceId:d.sourceId,original:d.entry,proposal:plural.entry,rawGrammar:d.rawGrammar});}
     }
     if(process.argv[3])queue.push({...d,supplement,pluralAdjectiveSupplement:plural});
    }
    sample(latin.examples,a.reason,{sourceId:a.sourceId,head:a.head,model:a.model,pos:a.pos,entry:a.entry,short:a.short});
   }
  }
 }
 offset=page.nextOffset;
}
assert.equal(latin.identities,81981);assert.equal(detailedLatin.examined,latin.status.incomplete);console.log('CITATION_LATIN '+JSON.stringify(latin));
console.log('CITATION_LATIN_DIAGNOSTICS '+JSON.stringify(detailedLatin));
console.log('CITATION_PLURAL_ADJECTIVES '+JSON.stringify(pluralAdjectives));
if(!process.argv[2])throw Error('Provide pinned read-only morphology fixture');
const recovered=await recoverPackage(process.argv[2]),prepared=await prepareEulexisData(recovered.bytes),idx=compileGreekIndex(prepared.files);
const inspect=prepareGreekCitationCoverage(idx.tags),diagnose=prepareGreekSlotDiagnostics(idx.tags);
const detailedGreek={direct:{slots:{},singularNomGenGap:0,pluralNomGenGap:0,dualNomGenGap:0,verbalWithoutPrincipalPartsWithOtherEvidence:0},compound:{slots:{},singularNomGenGap:0,pluralNomGenGap:0,dualNomGenGap:0,verbalWithoutPrincipalPartsWithOtherEvidence:0}};
const group=()=>({identities:0,noReadings:0,verbalIdentities:0,verbalSlotCounts:{},missingSlots:{},nominalIdentities:0,nominalWithSameNumberGap:0,nominalNoGenitive:0,examples:{}});
const greek={packageSha256:prepared.revision,direct:group(),compound:group()};
for(let i=0;i<32;i++)for(const [id,entry] of idx.bucket(i)){
 const a=inspect(id,entry),g=a.compound?greek.compound:greek.direct,diag=diagnose(entry),detail=a.compound?detailedGreek.compound:detailedGreek.direct;g.identities++;
 if(diag.singularNomGenGap)detail.singularNomGenGap++;
 if(diag.pluralNomGenGap)detail.pluralNomGenGap++;
 if(diag.dualNomGenGap)detail.dualNomGenGap++;
 if(a.verbal){
  for(const s of diag.slots){detail.slots[s.slot]??={};count(detail.slots[s.slot],s.status);}
  if(!a.slots.length&&diag.slots.some(s=>s.status==='other-tense-voice-evidence'))detail.verbalWithoutPrincipalPartsWithOtherEvidence++;
 }
 if(process.argv[3]&&!a.compound&&(a.verbal&&a.missingSlots.length||diag.singularNomGenGap))queue.push({...a,...diag});
 if(!a.readingCount)g.noReadings++;
 if(a.verbal){
  g.verbalIdentities++;count(g.verbalSlotCounts,String(a.slots.length));
  for(const s of a.missingSlots)count(g.missingSlots,s);
  if(a.missingSlots.length)sample(g.examples,'verbal-'+a.slots.length,{sourceId:id,rawLemma:a.rawLemma,slots:a.slots,missingSlots:a.missingSlots});
 }
 if(a.nominativeNumbers.length){
  g.nominalIdentities++;if(!a.genitiveNumbers.length)g.nominalNoGenitive++;
  if(a.nominativeWithoutMatchingGenitive.length){g.nominalWithSameNumberGap++;sample(g.examples,'nominal-number-gap',{sourceId:id,rawLemma:a.rawLemma,nominative:a.nominativeNumbers,genitive:a.genitiveNumbers});}
 }
}
assert.equal(greek.direct.identities,98518);assert.equal(greek.direct.identities+greek.compound.identities,idx.stats.identities);
console.log('CITATION_GREEK '+JSON.stringify(greek));
console.log('CITATION_GREEK_DIAGNOSTICS '+JSON.stringify(detailedGreek));
if(process.argv[3])await writeFile(process.argv[3],JSON.stringify({schema:'lexicon-citation-private-review/1',rows:queue},null,2)+'\n',{flag:'wx'});
console.log('CITATION_AUDIT '+JSON.stringify({selected:0,certified:0,correctionWrites:0,sourceDataWrites:0}));
