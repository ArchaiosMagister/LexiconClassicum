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
function printedFields(row){
 const fields=row.rawGrammar.split(',').map(s=>uq(s));
 const conj=conjugationFor[row.model],expected={'1ª':['as','are'],'2ª':['es','ere'],'3ª':['is','ere'],'mx.':['is','ere'],'4ª':['is','ire']}[conj];
 if(!expected||fields.length!==4||fields[0]!==expected[0]||fields[1]!==expected[1])return null;
 const slot=s=>/^[-–—]$/u.test(s)?{kind:'dash',notation:s}:word.test(s)?{kind:'form-or-suffix',notation:s}:null;
 const perfect=slot(fields[2]),supine=slot(fields[3]);
 if(!perfect||!supine||perfect.kind==='form-or-suffix'&&!plain(perfect.notation).endsWith('i')||supine.kind==='form-or-suffix'&&!plain(supine.notation).endsWith('um'))return null;
 return {conjugation:conj,perfect,supine};
}
function slotReview(slot,printed,kind){
 require(slot.matchesOriginal&&slot.readings.every(r=>typeof r.surface==='string'&&r.proofs.length&&r.proofs.every(p=>['explicit-irregular','explicit-lexical-radical','model-generated-radical'].includes(p.kind))),'Unverified slot derivations');
 const explicit=slot.readings.filter(r=>r.proofs.some(p=>p.kind!=='model-generated-radical'));
 const generatedOnly=slot.readings.filter(r=>r.proofs.every(p=>p.kind==='model-generated-radical'));
 const matches=printed?.kind==='form-or-suffix'?slot.readings.filter(r=>plain(r.surface).endsWith(plain(printed.notation))):[];
 const outcome=!printed?'unclassified-notation':printed.kind==='dash'?(slot.readings.length?'generated-despite-dash':'dash-and-empty'):
  !slot.readings.length?'printed-but-empty':matches.length===0?'printed-not-matched':matches.length===slot.readings.length?'printed-matched':'printed-partial-match';
 return {kind,printed:printed??null,outcome,readings:slot.readings,explicit:explicit.length,generatedOnly:generatedOnly.length,matched:matches.map(r=>r.surface)};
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
  const supported=expanded.filter(x=>x.perfect.some(p=>plain(p).endsWith(plain(d.printed.perfect.notation)))&&x.supine.some(p=>plain(p).endsWith(plain(d.printed.supine.notation))));
  results.push({dictionaryIdentity:dictionaryKey({authority:'Gaffiot 2016',ordinal:hit.ordinal,language:'la'}),ordinal:hit.ordinal,sourceHead:row.latin_raw,descriptorShape:input.des.map(s=>s.split(',').length).join('+'),supported});
 }
 return results;
}
export async function preparePrincipalDictionary(bytes){
 require(bytes.byteLength===SOURCE.bytes&&await gitHash(bytes)===SOURCE.sha,'Wrong pinned Gaffiot edition');
 const rows=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));require(inspect(rows)===72163,'Wrong dictionary count');const index=buildIndex(rows);
 return {compare:d=>comparePrincipalDictionary(d,index)};
}
