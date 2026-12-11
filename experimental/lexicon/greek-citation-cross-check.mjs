// Read-only experimental Greek cross-source evidence. Never combine identities
// or treat a matching spelling as a verified principal part.
import {candidateKey,dictionaryKey} from '../../portable-identity.mjs';
import {CITATION_SLOTS} from '../../portable-greek-citation.mjs';
import {EULEXIS_PACK_PIN} from '../../eulexis-pack-pin.mjs';
import {BAILLY_PIN,prepareBailly,articleLocation} from '../../bailly-install.mjs';
import {buildBaillyLookup,splitBaillyHead,parseBaillyArticle} from '../../bailly-editorial.mjs';
import {nominalCandidates,abbreviatedFutureCandidates,recoverNominalEvidence} from '../../bailly-candidates.mjs';
import {MORPHEUS_PACK_PIN,readPackageHeader,blockSlice,decodeBlock,generatedParadigm} from '../../morpheus-pack.mjs';
const check=(v,m)=>{if(!v)throw Error(m);};
const word=/^\p{Script=Greek}[\p{Script=Greek}\p{M}]*$/u;
export function greekEvidenceKey(s){
 if(typeof s!=='string')return '';
 // Grave/acute and final sigma are contextual variants. Preserve breathings,
 // quantity, iota subscript, diaeresis, capitalization and homograph metadata.
 return s.normalize('NFD').replace(/\u0300/gu,'\u0301').replaceAll('ϐ','β').replaceAll('ϲ','σ').replaceAll('ς','σ').normalize('NFC');
}
const validForm=s=>typeof s==='string'&&word.test(s.normalize('NFC'));
const surfaces=rows=>new Set(rows.filter(r=>validForm(r.surface)).map(r=>greekEvidenceKey(r.surface)));
const nonempty=x=>typeof x==='string'&&x.length>0;
const copy=structuredClone;
function slotForExplicitLabel(f){
 const t=f.tense,v=f.voice;
 if(t==='future'&&['active','middle'].includes(v))return 'future';
 if(t==='aorist'&&['active','middle'].includes(v))return 'aorist';
 if(t==='aorist'&&v==='passive')return 'aoristPassive';
 if(t==='perfect'&&v==='active')return 'perfectActive';
 if(t==='perfect'&&['middle','passive','medio-passive'].includes(v))return 'perfectMiddlePassive';
 return null;
}
function labelCompatible(f,slot){
 const explicit=slotForExplicitLabel(f);
 if(explicit)return explicit===slot;
 // An absent voice label remains absent. Exact matching independent native
 // or generated evidence can corroborate a compatible tense, not supply
 // a missing editorial voice or certify identity.
 if(f.voice!==null&&f.voice!==undefined)return false;
 return f.tense==='future'?slot==='future':f.tense==='aorist'?['aorist','aoristPassive'].includes(slot):f.tense==='perfect'?['perfectActive','perfectMiddlePassive'].includes(slot):false;
}
function sourceSpan(raw,span){return Array.isArray(span)&&span.length===2&&Number.isInteger(span[0])&&Number.isInteger(span[1])&&span[0]>=0&&span[1]>span[0]&&span[1]<=raw.length;}
function checkNative(original){
 check(original?.source==='Eulexis'&&original.sourceRevision===EULEXIS_PACK_PIN.sha256&&original.lemmaStatus==='engine-attested'&&original.selected===null&&original.certified===false&&['ok','no-readings'].includes(original.status)&&validForm(original.lemma)&&typeof original.rawLemma==='string','Verified direct Eulexis paradigm required');
 const identity=candidateKey({source:'Eulexis',sourceId:original.sourceId,lemmaStatus:'engine-attested'});
 check(CITATION_SLOTS.every(s=>Array.isArray(original.principalParts?.[s]))&&Array.isArray(original.genitives),'Invalid native citation slots');
 return identity;
}
// Pure comparison; runtime loaders below verify original package pins.
// No private source article is copied into a public report.
export function compareGreekSources(original,{generated=null,articles=null}={}){
 const identity=checkNative(original),head=original.lemma,headKey=greekEvidenceKey(head),native=Object.fromEntries(CITATION_SLOTS.map(s=>[s,surfaces(original.principalParts[s])]));
 const slots=CITATION_SLOTS.map(slot=>({slot,native:copy(original.principalParts[slot]),nativeRenderableCount:native[slot].size,morpheus:[],bailly:[],status:native[slot].size?'native-recorded':original.principalParts[slot].length?'native-non-single-word':'no-native-principal-part'}));
 const genitives={native:copy(original.genitives),bailly:[]};
 const generatedGroups=[],dictionaryMatches=[],unresolvedDictionaryForms=[];
 let generationStatus='not-provided';
 if(generated!==null){
  check(generated.source==='Morpheus-Alpheios'&&generated.sourceRevision===MORPHEUS_PACK_PIN.sourceRevision&&String(generated.sourceId)===String(original.sourceId)&&generated.identityRelation==='eulexis-query-spelling-only'&&generated.selected===null&&generated.certified===false&&['ok','no-generated-forms','not-found'].includes(generated.status),'Mismatched Morpheus evidence');
  generationStatus=generated.status;
  if(generated.status!=='not-found')check(generated.requestedIdentity?.sourceId===original.sourceId&&Array.isArray(generated.groups),'Missing original Morpheus query reference');
  for(const [index,g] of (generated.groups??[]).entries()){
   check(nonempty(g.rawLemma)&&nonempty(g.lemma)&&CITATION_SLOTS.every(s=>Array.isArray(g.principalParts?.[s])),'Invalid generated group');
   const exact=g.strictSpelling===true&&greekEvidenceKey(g.lemma)===headKey;
   const group={groupIndex:index,rawLemma:g.rawLemma,lemma:g.lemma,relation:exact?'strict-spelling-only':'other-generation-group',selected:null,certified:false,principalParts:copy(g.principalParts)};
   generatedGroups.push(group);
   if(!exact)continue;
   for(const s of slots)for(const r of g.principalParts[s.slot]){
    if(!validForm(r.surface)||r.evidence!=='engine-generated'||r.certified!==false)continue;
    s.morpheus.push({groupIndex:index,rawLemma:g.rawLemma,reading:copy(r),relation:native[s.slot].has(greekEvidenceKey(r.surface))?'same-native-form':'generated-alternative',selected:null,certified:false});
   }
  }
 }
 if(articles!==null){
  check(Array.isArray(articles),'Expected separate dictionary articles');
  const seen=new Set();
  for(const article of articles){
   check(Number.isInteger(article.ordinal)&&!seen.has(article.ordinal)&&nonempty(article.head)&&article.fields?.[0]?.type==='h'&&typeof article.fields[0].text==='string','Invalid dictionary article');
   seen.add(article.ordinal);
   const id=dictionaryKey({authority:'Bailly 2020 4.8',ordinal:article.ordinal,language:'grc'}),raw=article.fields[0].text,parsed=parseBaillyArticle(article),h=splitBaillyHead(article.head);
   const exact=greekEvidenceKey(h.base)===headKey;
   dictionaryMatches.push({identity:id,ordinal:article.ordinal,sourceHead:article.head,homograph:h.number,relation:exact?'strict-spelling-only':'other-spelling-or-alias',selected:null});
   if(!exact)continue;
   const reference={dictionaryIdentity:id,ordinal:article.ordinal,sourceHead:article.head,selected:null,certified:false};
   for(const f of parsed.forms){
    if(!validForm(f.value)||!sourceSpan(raw,[f.start,f.end])||raw.slice(f.start,f.end)!==f.value)continue;
    const k=greekEvidenceKey(f.value),labeled=slotForExplicitLabel(f);
    const matches=slots.filter(s=>labelCompatible(f,s.slot)&&(native[s.slot].has(k)||s.morpheus.some(m=>greekEvidenceKey(m.reading.surface)===k)));
    const evidence={...reference,kind:'printed-form',form:copy(f),span:[f.start,f.end],explicitVoice:f.voice??null};
    if(!labeled&&!matches.length){unresolvedDictionaryForms.push({...evidence,reason:'unresolved-tense-voice-or-person'});continue;}
    for(const s of slots.filter(s=>s.slot===labeled||matches.includes(s)))s.bailly.push({...evidence,relation:native[s.slot].has(k)?'same-native-form':matches.includes(s)?'same-generated-form':'explicit-header-notation-only'});
   }
   for(const f of abbreviatedFutureCandidates(article,parsed)){
    if(!validForm(f.value)||!sourceSpan(raw,f.span))continue;
    const s=slots.find(s=>s.slot==='future'),k=greekEvidenceKey(f.value);
    const corroborated=native.future.has(k)||s.morpheus.some(m=>greekEvidenceKey(m.reading.surface)===k);
    const evidence={...reference,kind:'abbreviated-source-candidate',form:copy(f),span:f.span,explicitVoice:f.voiceContext??null};
    if(f.voiceContext==='passive'||!corroborated){unresolvedDictionaryForms.push({...evidence,reason:'unconfirmed-abbreviation'});continue;}
    s.bailly.push({...evidence,relation:native.future.has(k)?'same-native-form':'same-generated-form'});
   }
   const recovered=recoverNominalEvidence(article,parsed);
   const nativeGen=surfaces(original.genitives);
   for(const f of [...recovered.direct,...nominalCandidates(article,parsed)]){
    if(!validForm(f.value)||!sourceSpan(raw,f.span)||f.head&&greekEvidenceKey(f.head)!==headKey)continue;
    const k=greekEvidenceKey(f.value),kind=f.status==='source-explicit-notation'?'printed-genitive':'abbreviated-source-candidate';
    genitives.bailly.push({...reference,kind,form:copy(f),relation:nativeGen.has(k)?'same-native-form':'separate-dictionary-evidence'});
   }
  }
 }
 for(const s of slots){
  if(s.nativeRenderableCount)continue;
  // Do not call an explicit dictionary tense label a complete first-person
  // form: person and mood are not necessarily stated in the header.
  if(s.morpheus.length)s.status='generated-review-available';
  else if(s.bailly.length)s.status='dictionary-notation-review-available';
 }
 return {schema:'lexicon-greek-cross-check/1',identity,sourceId:original.sourceId,rawLemma:original.rawLemma,lemma:head,homograph:original.homograph??null,slots,genitives,generatedGroups,dictionaryMatches,unresolvedDictionaryForms,generationStatus,dictionaryStatus:articles===null?'not-provided':articles.length?'matches':'not-found',selected:null,certified:false,requiresConfirmation:true};
}
export async function openPrivateBaillyComparison(bytes){
 const p=await prepareBailly(bytes),index=buildBaillyLookup(p.headers,p.synonyms),blocks=new Map(p.blocks);
 return {revision:BAILLY_PIN.sha256,entries:p.headers.length,lookup(head){
  // Exact and near matches remain separate. Only strict matching article
  // heads support the comparison; synonyms alone never prove identity.
  return index.search(head).entries.map(h=>{
   const loc=articleLocation(h.ordinal,p.headers.length),r=blocks.get(loc.key)?.[loc.index];
   check(r?.ordinal===h.ordinal&&r.head===h.head,'Invalid original Bailly location');return r;
  });
 }};
}
export async function openPrivateMorpheusComparison(file){
 const h=await readPackageHeader(file);
 // A block is always verified before it is read; callers may process all
 // blocks in order for a full audit. No mutation or shared persistent cache.
 return {revision:MORPHEUS_PACK_PIN.headerSha256,identities:h.identities,blockCount:h.blocks.length,blockFor(id){return Object.hasOwn(h.index,id)?h.index[id]:null;},async readBlock(i){
  const decoded=await decodeBlock(blockSlice(file,h,i),h,i);
  return new Map([...decoded].map(([id,row])=>[id,()=>generatedParadigm(row,id,{limit:1})]));
 }};
}
