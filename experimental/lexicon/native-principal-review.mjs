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
const conjugationFor={amo:'1ª',do:'1ª',moneo:'2ª',lego:'3ª',dico:'3ª',capio:'mx.',facio:'mx.',audio:'4ª'};
// Record exactly what is printed. A three-field citation with an explicit
// -i/-um form can establish that slot, but absence of the other is unknown.
// A single dash in a three-field citation has no safe slot assignment.
function printedSlot(s,kind){
 if(/^[-–—]$/u.test(s))return {kind:'dash',notation:s};
 const split=(value,inside=false)=>value.split(inside?/\s+(?:o|ou|et|y)\s+|\s*\/\s*|\s*,\s*/u:/\s+(?:o|ou|et|y)\s+|\s*\/\s*/u).map(v=>v.trim());
 // Admit typed same-slot alternatives; prose commentary and nested
 // parentheses remain excluded.
 const parenthetical=s.match(/^(\S+)\s+\(([^()]+)\)$/u);
 // A single attached optional segment (i(u)i, (to)tondi) has exactly
 // two literal expansions. No stemming or model-based reconstruction.
 const optional=!parenthetical?s.match(/^([\p{Script=Latin}]*)\(([\p{Script=Latin}]+)\)([\p{Script=Latin}]+)$/u):null;
 const rawValues=parenthetical?[parenthetical[1],...split(parenthetical[2],true)]:optional?[optional[1]+optional[3],optional[1]+optional[2]+optional[3]]:split(s);
 const values=rawValues.map(v=>v.replace(/^[-–](?=\p{Script=Latin})/u,''));
 if(!values.length||values.length>4||values.some(v=>!word.test(v)||!plain(v).endsWith(kind==='perfect'?'i':'um')))return null;
 const style=optional?'optional-segment':parenthetical?'parenthesized-alternatives':rawValues.some((v,i)=>v!==values[i])?'explicit-suffix-marker':null;
 return values.length===1?{kind:'form-or-suffix',notation:values[0],...(style?{originalNotation:s,notationStyle:style}:{})}:{kind:'explicit-alternatives',notation:s,alternatives:values,...(style?{notationStyle:style}:{})};
}
// Separate only top-level commas. Malformed or nested parentheses are
// intentionally not parsed; no reconstruction of source strings.
function notationFields(grammar){
 let depth=0,start=0;const fields=[];
 for(let i=0;i<grammar.length;i++){
  const c=grammar[i];
  if(c==='('){if(depth)return null;depth=1;}
  else if(c===')'){if(!depth)return null;depth=0;}
  else if(c===','&&!depth){fields.push(grammar.slice(start,i).trim().normalize('NFC'));start=i+1;}
 }
 if(depth)return null;
 fields.push(grammar.slice(start).trim().normalize('NFC'));return fields;
}
export function classifyPrintedFields(row){
 const rawFields=notationFields(row.rawGrammar),fields=rawFields?.map(uq),conj=conjugationFor[row.model];
 const expected={'1ª':['as','are'],'2ª':['es','ere'],'3ª':['is','ere'],'mx.':['is','ere'],'4ª':['is','ire']}[conj];
 const result=(kind,perfect=null,supine=null,extra={})=>({kind,conjugation:conj??null,perfect,supine,...extra});
 if(!row.rawGrammar.trim())return result('empty-grammar');
 if(!expected)return result('unsupported-model');
 if(!rawFields)return result('unbalanced-notation');
 // Exact trailing valency abbreviation, never a defectivity assertion.
 let valency=null;
 if(['intr.','tr.'].includes(fields.at(-1))){valency=fields.pop();rawFields.pop();}
 const profileExtra=valency?{valency}:{};
 const validInf=raw=>{
  if(uq(raw)!==expected[1])return false;
  const marked={'1ª':'āre','2ª':'ēre','3ª':'ĕre','mx.':'ĕre','4ª':'īre'}[conj];
  return raw===expected[1]||raw===marked;
 };
 const slot=(s,kind)=>kind==='perfect'&&s==='no perf.'?{kind:'explicit-absence',notation:s}:printedSlot(s,kind);
 const klass={'1ª':'1','2ª':'2','3ª':'3','mx.':'3','4ª':'4'}[conj];
 // A full spelling variant before the ordinary prefix is recorded, never
 // substituted for the native head. Abbreviated aliases (all-) stay queued.
 const alias=fields[0]?.match(/^\(([\p{Script=Latin}]+)\)\s+(.+)$/u);
 if(alias&&alias[2]===expected[0]&&validInf(rawFields[1]??'')){
  fields[0]=alias[2];rawFields[0]=alias[2];profileExtra.headVariant=alias[1];
 }
 const activePrefix=fields[0]===expected[0]&&validInf(rawFields[1]??'');
 if(activePrefix){
  if(fields.length===5&&fields.at(-1)===klass){profileExtra.marker='numbered-class';fields.pop();rawFields.pop();}
  else if(fields.length===5&&validInf(rawFields.at(-1))){profileExtra.marker='trailing-infinitive';fields.pop();rawFields.pop();}
  if(fields.length===2)return result('present-infinitive-only',null,null,profileExtra);
  if(fields.length===3){
   if(/^[-–—]$/u.test(fields[2]))return result('unassigned-dash',null,null,profileExtra);
   const p=slot(fields[2],'perfect'),s=slot(fields[2],'supine');
   if(p)return result('explicit-perfect-only',p,null,profileExtra);
   if(s)return result('explicit-supine-only',null,s,profileExtra);
   return result('unrecognized-third-field',null,null,profileExtra);
  }
  if(fields.length!==4)return result('unrecognized-field-count',null,null,profileExtra);
  const p=slot(fields[2],'perfect'),s=slot(fields[3],'supine');
  if(!p||!s)return result('unrecognized-part-fields',null,null,profileExtra);
  return result(p.kind==='explicit-alternatives'||s.kind==='explicit-alternatives'?'four-fields-alternatives':'four-fields-single',p,s,profileExtra);
 }
 // Independent compact format: either explicit final class/infinitive
 // or an exact active model with a typed pair of principal-part suffixes.
 // Intransitive/transitive labels do not imply a missing supine.
 if(fields.length===1&&validInf(rawFields[0]))return result('infinitive-only',null,null,profileExtra);
 let compact=fields.slice(),form=rawFields.slice(),marker=null;
 if(compact.length>1&&compact.at(-1)===klass){marker='numbered-class';compact.pop();form.pop();}
 else if(compact.length>1&&validInf(form.at(-1))){marker='trailing-infinitive';compact.pop();form.pop();}
 else if(compact.length>1&&validInf(form[0])){marker='leading-infinitive';compact.shift();form.shift();}
 else if(compact.some((s,i)=>/^[1-4]$/u.test(s)||['are','ere','ire'].includes(s)))return result('unrecognized-prefix',null,null,profileExtra);
 const extras={...profileExtra,...(marker?{marker}:{})};
 if(compact.length===1&&validInf(form[0]))return result('infinitive-only',null,null,extras);
 if(compact.length===2){
  const p=slot(compact[0],'perfect'),s=slot(compact[1],'supine');
  if(p&&s)return result('compact-perfect-supine',p,s,extras);
 }
 if(compact.length===1){
  const p=slot(compact[0],'perfect'),s=slot(compact[0],'supine');
  if(p&&p.kind!=='dash')return result('compact-perfect-only',p,null,extras);
  if(s&&s.kind!=='dash')return result('compact-supine-only',null,s,extras);
 }
 return result('unrecognized-prefix',null,null,profileExtra);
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
 const outcome=!printed?'unclassified-notation':printed.kind==='explicit-absence'?(slot.readings.length?'generated-despite-explicit-absence':'explicit-absence-and-empty'):printed.kind==='dash'?(slot.readings.length?'generated-despite-dash':'dash-and-empty'):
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
 return [d.perfect,d.supine].some(s=>['generated-despite-dash','generated-despite-explicit-absence','printed-but-empty','printed-not-matched','printed-partial-match'].includes(s.outcome));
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
  const matchesPrinted=(forms,printed)=>!printed||['dash','explicit-absence'].includes(printed.kind)?false:(printed.alternatives??[printed.notation]).every(v=>forms.some(f=>plain(f).endsWith(plain(v))));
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
