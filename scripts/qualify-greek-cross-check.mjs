// Read-only local qualification. Use pinned private files only when explicitly
// supplied. The CI path is native + pinned curricular baseline, never a claim
// of Bailly or Morpheus coverage without those files.
import assert from 'node:assert/strict';
import {parseArgs} from 'node:util';
import {readFile,open} from 'node:fs/promises';
import {join} from 'node:path';
import {recoverPackage} from './recover-eulexis-from-generador.mjs';
import {prepareEulexisData} from '../eulexis-data.mjs';
import {compileGreekIndex,greekParadigm} from '../greek-paradigms.mjs';
import {buildLegacyGreekIndex} from '../experimental/corrections/eulexis-legacy-identities.mjs';
import {openPinnedRequiredBaseline,spellingKey,openRequiredExport} from '../experimental/lexicon/curriculum-bridge.mjs';
import {REQUIRED_REVIEW_RULES} from '../experimental/lexicon/required-special-cases.mjs';
import {prepareGreekCitationCoverage} from '../experimental/lexicon/citation-coverage-audit.mjs';
import {compareGreekSources,openPrivateBaillyComparison,openPrivateMorpheusComparison,greekEvidenceKey} from '../experimental/lexicon/greek-citation-cross-check.mjs';
const {values:v}=parseArgs({options:{host:{type:'string'},eulexis:{type:'string'},required:{type:'string'},bailly:{type:'string'},morpheus:{type:'string'},scope:{type:'string',default:'required'},output:{type:'string'}}});
assert(['required','all'].includes(v.scope),'Use required or all scope');
assert(v.host||v.eulexis,'Explicit pinned host checkout or local Eulexis file required');
assert(v.scope==='all'||v.host||v.required,'Explicit curriculum baseline or teacher export required');
const recovered=v.eulexis?await readFile(v.eulexis):(await recoverPackage(v.host)).bytes;
const prepared=await prepareEulexisData(recovered),idx=compileGreekIndex(prepared.files),heads=buildLegacyGreekIndex(prepared.files).entries();
assert.equal(heads.length,98518);
const inspect=prepareGreekCitationCoverage(idx.tags),count=(o,k)=>{o[k]=(o[k]??0)+1;},mapAdd=(m,k,x)=>{const a=m.get(k)??[];a.push(x);m.set(k,a);};
const greekWord=/^\p{Script=Greek}[\p{Script=Greek}\p{M}]*$/u;
const strict=new Map(),relaxed=new Map(),byId=new Map();
for(const h of heads){
 byId.set(h.id,h);
 if(!greekWord.test(h.head))continue;
 mapAdd(strict,spellingKey(h.head,'grc'),h);
 mapAdd(relaxed,spellingKey(h.head,'grc',{relaxed:true}),h);
}
const get=id=>idx.bucket(Number(id)%32).get(id);
const evidence=id=>inspect(id,get(id));
const wanted=new Set(),requiredRows=[],curriculum={status:'not-requested',rows:0,byMatch:{},byUnit:{},verbalCandidateRows:0,verbalRowsWithAnyPresent:0,verbalRowsAllCandidatesWithPresent:0,verbalRowsWithAnySixSlots:0,verbalRowsAllCandidatesWithSixSlots:0,nominalCandidateRows:0,nominalRowsWithAnyMatchingGenitive:0,nominalRowsAllCandidatesWithMatchingGenitive:0,explicitIdentitiesNotAudited:0,exceptions:[]};
if(v.scope==='required'){
 const snap=v.required?await openRequiredExport(await readFile(v.required,'utf8')):await openPinnedRequiredBaseline(await readFile(join(v.host,'required-latin-units.js')));
 curriculum.status='read-only-candidates';curriculum.snapshotHash=snap.hash;
 for(const row of snap.rows.filter(r=>r.course==='greek1')){
  curriculum.rows++;const k=spellingKey(row.entry,'grc'),u=curriculum.byUnit[row.unit]??={rows:0,byMatch:{},verbalCandidateRows:0,verbalRowsWithAnyPresent:0};u.rows++;
  let matches=[],relation='not-found';
  // This audit never reinterprets explicit identity-bearing teacher entries.
  // Such rows need the existing exact registry and confirmation workflow.
  if(row.lexicalIdentity||row.canonicalIdentity){relation='explicit-identity-needs-registry';curriculum.explicitIdentitiesNotAudited++;}
  else{
   const exact=strict.get(k)??[];
   const near=relaxed.get(spellingKey(row.entry,'grc',{relaxed:true}))??[];
   if(exact.length){matches=exact;relation=exact.length===1?'strict-single':'strict-multiple';}
   else if(near.length){matches=near;relation=near.length===1?'relaxed-single':'relaxed-multiple';}
   else if(!greekWord.test(k))relation='non-single-head';
   // Independently reviewed special relations remain candidate-only.
   const special=REQUIRED_REVIEW_RULES.find(r=>r.language==='grc'&&spellingKey(r.head,'grc')===k);
   if(special&&(!exact.length)){
    const targets=special.targets.filter(t=>byId.get(t.id)?.head.normalize('NFC')===t.head.normalize('NFC')).map(t=>byId.get(t.id));
    if(targets.length===special.targets.length){matches=targets;relation='reviewed-special-relation';}
   }
  }
  count(curriculum.byMatch,relation);count(u.byMatch,relation);
  const candidates=matches.map(h=>{wanted.add(h.id);return evidence(h.id);});
  const verbs=candidates.filter(c=>c.verbal),nominals=candidates.filter(c=>c.nominativeNumbers.includes('singular')||c.nominativeNumbers.includes('plural'));
  if(verbs.length){
   curriculum.verbalCandidateRows++;u.verbalCandidateRows++;
   if(verbs.some(c=>c.slots.includes('present'))){curriculum.verbalRowsWithAnyPresent++;u.verbalRowsWithAnyPresent++;}
   if(verbs.every(c=>c.slots.includes('present')))curriculum.verbalRowsAllCandidatesWithPresent++;
   if(verbs.some(c=>c.slots.length===6))curriculum.verbalRowsWithAnySixSlots++;
   if(verbs.every(c=>c.slots.length===6))curriculum.verbalRowsAllCandidatesWithSixSlots++;
  }
  if(nominals.length){
   curriculum.nominalCandidateRows++;
   const has=c=>['singular','plural'].some(n=>c.nominativeNumbers.includes(n)&&c.genitiveNumbers.includes(n));
   if(nominals.some(has))curriculum.nominalRowsWithAnyMatchingGenitive++;
   if(nominals.every(has))curriculum.nominalRowsAllCandidatesWithMatchingGenitive++;
  }
  const issues=[];
  if(!candidates.length)issues.push(relation);
  if(verbs.length&&!verbs.some(c=>c.slots.includes('present')))issues.push('no-native-present');
  if(nominals.length&&!nominals.every(c=>['singular','plural'].some(n=>c.nominativeNumbers.includes(n)&&c.genitiveNumbers.includes(n))))issues.push('some-nominal-candidate-number-gap');
  // Public CI reports only stable row hashes, source IDs and issue codes.
  // The actual teacher text is confined to optional private output.
  if(issues.length)curriculum.exceptions.push({rowId:row.rowId,unit:row.unit,issues,sourceIds:candidates.map(c=>c.sourceId),nativeHeads:matches.map(h=>h.head)});
  requiredRows.push({rowId:row.rowId,entry:row.entry,unit:row.unit,relation,candidates,selected:null,requiresConfirmation:true});
 }
 if(!v.required)assert.equal(curriculum.rows,172);
}else for(const h of heads){
 if(!greekWord.test(h.head))continue;const a=evidence(h.id);
 if(a.verbal||a.nominativeNumbers.length)wanted.add(h.id);
}
const bailly=v.bailly?await openPrivateBaillyComparison(await readFile(v.bailly)):null;
const morpheus=v.morpheus?await openPrivateMorpheusComparison(new Blob([await readFile(v.morpheus)])):null;
const summary={schema:'lexicon-greek-cross-check-qualification/1',scope:v.scope,nativeRevision:prepared.revision,nativeDirectIdentities:heads.length,requestedIdentities:wanted.size,curriculum,
 sources:{Bailly:bailly?{status:'verified-local',revision:bailly.revision,entries:bailly.entries}:{status:'not-provided'},Morpheus:morpheus?{status:'verified-local-header',revision:morpheus.revision,identities:morpheus.identities}:{status:'not-provided'}},
 examined:0,verbalIdentities:0,nonverbalIdentities:0,slotStatus:{},nativeRawSlotCounts:{},nativeSix:0,nativeSixRenderable:0,morpheusAdditionalSlotIdentities:0,baillyNotationAdditionalSlotIdentities:0,withBothSourcesReview:0,nominalGenitiveEvidence:{},dictionaryMatchStatus:{},generationStatus:{},strictGroupCounts:{},selected:0,certified:0,correctionWrites:0,sourceDataWrites:0};
let output=null;
if(v.output)output=await open(v.output,'wx',0o600);
const write=async x=>{if(output)await output.writeFile(JSON.stringify(x)+'\n');};
try{
 await write({schema:'lexicon-private-greek-cross-check-jsonl/1',kind:'header',scope:v.scope,sources:summary.sources});
 for(const r of requiredRows)await write({kind:'curricular-candidates',...r});
 const groups=new Map();
 for(const id of wanted)mapAdd(groups,morpheus?.blockFor(id)??-1,id);
 // Read each requested compressed block exactly once. Full scope also checks
 // all authenticated blocks even if no selected identity occurs in a block.
 if(v.scope==='all'&&morpheus)for(let i=0;i<morpheus.blockCount;i++)if(!groups.has(i))groups.set(i,[]);
 for(const [block,ids] of [...groups].sort(([a],[b])=>a-b)){
  const decoded=block>=0?await morpheus.readBlock(block):null;
  for(const id of ids){
   const a=evidence(id),original=greekParadigm(idx.bucket(Number(id)%32),idx.tags,id,{limit:1});
   assert.equal(original.lemma,byId.get(id).head);
   // Direct native catalogue may contain multiword or unusual heads. Such
   // candidates are recorded as outside this single-head audit.
   if(!greekWord.test(original.lemma)){count(summary.dictionaryMatchStatus,'non-single-head');summary.examined++;continue;}
   const review=compareGreekSources(original,{generated:decoded?.get(id)?.()??null,articles:bailly?bailly.lookup(original.lemma):null});
   if(morpheus&&!decoded?.has(id))review.generationStatus='not-indexed-in-package';
   assert.equal(review.selected,null);assert.equal(review.certified,false);
   summary.examined++;count(summary.dictionaryMatchStatus,review.dictionaryStatus);count(summary.generationStatus,review.generationStatus);
   count(summary.strictGroupCounts,String(review.generatedGroups.filter(g=>g.relation==='strict-spelling-only').length));
   if(a.verbal){
    summary.verbalIdentities++;if(a.slots.length===6)summary.nativeSix++;
    if(review.slots.every(s=>s.nativeRenderableCount>0))summary.nativeSixRenderable++;
    for(const slot of a.slots)count(summary.nativeRawSlotCounts,slot);
    let gen=false,dict=false;
    for(const s of review.slots){
     const n=summary.slotStatus[s.slot]??={};count(n,s.status);
     if(!s.nativeRenderableCount&&s.morpheus.length)gen=true;
     if(!s.nativeRenderableCount&&s.bailly.length)dict=true;
    }
    if(gen)summary.morpheusAdditionalSlotIdentities++;
    if(dict)summary.baillyNotationAdditionalSlotIdentities++;
    if(gen&&dict)summary.withBothSourcesReview++;
   }else summary.nonverbalIdentities++;
   if(a.nominativeNumbers.length){
    const same=a.nominativeNumbers.filter(n=>['singular','plural'].includes(n)&&a.genitiveNumbers.includes(n));
    const gaps=a.nominativeNumbers.filter(n=>['singular','plural'].includes(n)&&!a.genitiveNumbers.includes(n));
    if(same.length)count(summary.nominalGenitiveEvidence,'nativeSingularOrPlural');
    if(gaps.length){
     count(summary.nominalGenitiveEvidence,'nativeSingularOrPluralGap');
     if(review.genitives.bailly.some(x=>x.form.genderNumber?.some(c=>gaps.includes(c.endsWith('.sg')?'singular':c.endsWith('.pl')?'plural':''))))count(summary.nominalGenitiveEvidence,'gapWithSeparateNumberCompatibleDictionaryEvidence');
    }
   }
   await write({kind:'identity-review',review});
  }
 }
 assert.equal(summary.examined,wanted.size);
 if(morpheus)summary.sources.Morpheus.status=v.scope==='all'?'verified-all-blocks':'verified-requested-blocks';
 await write({kind:'completed-summary',summary});
 console.log('GREEK_CROSS_CHECK '+JSON.stringify(summary));
}finally{await output?.close();}
