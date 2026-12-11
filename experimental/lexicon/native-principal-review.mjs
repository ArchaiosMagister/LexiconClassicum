// Read-only audit of printed principal parts versus actual native radical origins.
import {candidateKey,dictionaryKey} from '../../portable-identity.mjs';
import {SOURCE,buildIndex,gitHash,inspect} from '../../core.mjs';
import {leadingGrammar,normalizedHead,stripQuantity} from '../../reading-tools.mjs';
import {normalizeLatinEvidence} from '../../lexicon-normalizers.mjs';
import {latinFamilyCandidates} from '../../latin-family-candidates.mjs';
const require=(ok,msg)=>{if(!ok)throw Error(msg);};
const uq=s=>stripQuantity(String(s??'')).normalize('NFC').trim();
const plain=s=>uq(s).toLowerCase().replaceAll('æ','ae').replaceAll('œ','oe').replaceAll('j','i').replaceAll('v','u');
const word=/^\p{Script=Latin}[\p{Script=Latin}\p{M}]*$/u;
const strictHead=s=>uq(s).replace(/^\d+\s+/u,'').replace(/[,;:]$/u,'');
const conjugationFor={amo:'1ª',do:'1ª',moneo:'2ª',lego:'3ª',capio:'mx.',audio:'4ª'};
// Record exactly what is printed. A three-field citation with an explicit
// -i/-um form can establish that slot, but absence of the other is unknown.
// A single dash in a three-field citation has no safe slot assignment.
function printedSlot(s,kind){
 if(/^[-–—]$/u.test(s))return {kind:'dash',notation:s};
 const values=s.split(/\s+(?:o|ou|et|y)\s+|\s*\/\s*/u).map(v=>v.trim());
 if(!values.length||values.length>4||values.some(v=>!word.test(v)||!plain(v).endsWith(kind==='perfect'?'i':'um')))return null;
 return values.length===1?{kind:'form-or-suffix',notation:s}:{kind:'explicit-alternatives',notation:s,alternatives:values};
}
export function classifyPrintedFields(row){
 const fields=row.rawGrammar.split(',').map(s=>uq(s)),conj=conjugationFor[row.model];
 const expected={'1ª':['as','are'],'2ª':['es','ere'],'3ª':['is','ere'],'mx.':['is','ere'],'4ª':['is','ire']}[conj];
 const result=(kind,perfect=null,supine=null)=>({kind,conjugation:conj??null,perfect,supine});
 if(!row.rawGrammar.trim())return result('empty-grammar');
 if(!expected)return result('unsupported-model');
 if(fields[0]!==expected[0]||fields[1]!==expected[1])return result('unrecognized-prefix');
 if(fields.length===2)return result('present-infinitive-only');
 if(fields.length===3){
  if(/^[-–—]$/u.test(fields[2]))return result('unassigned-dash');
  const p=printedSlot(fields[2],'perfect'),s=printedSlot(fields[2],'supine');
  if(p)return result('explicit-perfect-only',p);
  if(s)return result('explicit-supine-only',null,s);
  return result('unrecognized-third-field');
 }
 if(fields.length!==4)return result('unrecognized-field-count');
 const p=printedSlot(fields[2],'perfect'),s=printedSlot(fields[3],'supine');
 if(!p||!s)return result('unrecognized-part-fields');
 return result(p.kind==='explicit-alternatives'||s.kind==='explicit-alternatives'?'four-fields-alternatives':'four-fields-single',p,s);
}
function printedFields(row){
 const profile=classifyPrintedFields(row);
 return profile.perfect||profile.supine?profile:null;
}
function slotReview(slot,printed,kind){
 require(slot.matchesOriginal&&slot.readings.every(r=>typeof r.surface==='string'&&r.proofs.length&&r.proofs.every(p=>['explicit-irregular','explicit-lexical-radical','model-generated-radical'].includes(p.kind))),'Unverified slot derivations');
 const explicit=slot.readings.filter(r=>r.proofs.some(p=>p.kind!=='model-generated-radical'));
 const generatedOnly=slot.readings.filter(r=>r.proofs.every(p=>p.kind==='model-generated-radical'));
 const variants=printed?.kind==='form-or-suffix'?[printed.notation]:printed?.kind==='explicit-alternatives'?printed.alternatives:[];
 const matches=variants.length?slot.readings.filter(r=>variants.some(v=>plain(r.surface).endsWith(plain(v)))):[];
 const unmatchedPrinted=variants.filter(v=>!matches.some(r=>plain(r.surface).endsWith(plain(v))));
 const outcome=!printed?'unclassified-notation':printed.kind==='dash'?(slot.readings.length?'generated-despite-dash':'dash-and-empty'):
  !slot.readings.length?'printed-but-empty':matches.length===0?'printed-not-matched':matches.length===slot.readings.length&&!unmatchedPrinted.length?'printed-matched':'printed-partial-match';
 return {kind,printed:printed??null,outcome,readings:slot.readings,explicit:explicit.length,generatedOnly:generatedOnly.length,matched:matches.map(r=>r.surface),unmatchedPrinted};
}
export function auditNativePrincipalParts(row,citation,record){
 require(row?.partOfSpeech==='v'&&citation?.sourceId===row.sourceId&&record?.sourceId===row.sourceId&&record.rawLemma===row.rawLemma&&record.rawGrammar===row.rawGrammar&&record.model===row.model&&record.sourceKey===row.sourceKey,'Mismatched native identity');
 require(citation.selected===null&&citation.certified===false&&record.slots?.[121]?.matchesOriginal,'Native evidence required');
 const printed=printedFields(row);
 const perfect=slotReview(record.slots[139],printed?.perfect,'perfect'),supine=slotReview(record.slots[265],printed?.supine,'supine');
 const present=record.slots[121].readings.map(r=>r.surface),head=uq(row.rawLemma);
 const singleHead=word.test(head)&&present.some(r=>plain(r)===plain(head));
 return {schema:'lexicon-native-principal-review/1',identity:candidateKey({source:'Collatinus',sourceId:row.sourceId}),sourceId:row.sourceId,head,rawLemma:row.rawLemma,sourceKey:row.sourceKey,rawGrammar:row.rawGrammar,model:row.model,homograph:row.homograph,originalCitation:citation.citation?.entry??null,citationStatus:citation.status,present,printed,perfect,supine,singleHead,selected:null,certified:false,requiresConfirmation:true};
}
export function isPrincipalDiscrepancy(d){
 return [d.perfect,d.supine].some(s=>['generated-despite-dash','printed-but-empty','printed-not-matched','printed-partial-match'].includes(s.outcome));
}
// Exact native head only. Different dictionary ordinals remain separate.
// A source notation match is not a certification of a generated form.
export function comparePrincipalDictionary(d,index){
 if(!d.singleHead||!d.printed)return [];
 const results=[];
 for(const hit of index.search(d.head,[],100,{exactOnly:true}).hits){
  const row=index.entry(hit.ordinal),head=strictHead(row.latin_raw);
  if(plain(head)!==plain(d.head)||plain(strictHead(normalizedHead(row)))!==plain(d.head))continue;
  const input={rawHead:row.latin_raw,head:normalizedHead(row),...leadingGrammar(row)};
  if(input.genders.length)continue;
  const a=normalizeLatinEvidence(input),b=latinFamilyCandidates(input);
  const expanded=[...a.teacherCandidates.map(x=>({entry:x.latin+' '+x.meta,perfect:a.forms.perfect,supine:a.forms.supine,rule:'explicit-regular-signature'})),...b.filter(x=>!x.partial&&x.teacher&&x.supine).map(x=>({entry:x.teacher.latin+' '+x.teacher.meta,perfect:[x.perfect],supine:[x.supine],rule:x.rule}))];
  const matchesPrinted=(forms,printed)=>!printed||printed.kind==='dash'?false:(printed.alternatives??[printed.notation]).every(v=>forms.some(f=>plain(f).endsWith(plain(v))));
  // Full signature corroboration only: a missing/dash slot never supports a
  // fabricated complete citation. Partial signatures stay in the review queue.
  const supported=expanded.filter(x=>matchesPrinted(x.perfect,d.printed.perfect)&&matchesPrinted(x.supine,d.printed.supine));
  results.push({dictionaryIdentity:dictionaryKey({authority:'Gaffiot 2016',ordinal:hit.ordinal,language:'la'}),ordinal:hit.ordinal,sourceHead:row.latin_raw,descriptorShape:input.des.map(s=>s.split(',').length).join('+'),supported});
 }
 return results;
}
export async function preparePrincipalDictionary(bytes){
 require(bytes.byteLength===SOURCE.bytes&&await gitHash(bytes)===SOURCE.sha,'Wrong pinned Gaffiot edition');
 const rows=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));require(inspect(rows)===72163,'Wrong dictionary count');const index=buildIndex(rows);
 return {compare:d=>comparePrincipalDictionary(d,index)};
}
