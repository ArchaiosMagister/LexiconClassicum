// Experimental comparison of original Collatinus identities with separately
// numbered Gaffiot entries. No merge, correction or dictionary publication.
import {SOURCE,buildIndex,key,inspect,gitHash} from '../../core.mjs';
import {leadingGrammar,normalizedHead,stripQuantity,makeEnunciation} from '../../reading-tools.mjs';
import {normalizeLatinEvidence} from '../../lexicon-normalizers.mjs';
import {latinFamilyCandidates} from '../../latin-family-candidates.mjs';
import {candidateKey,dictionaryKey} from '../../portable-identity.mjs';

const check=(condition,message)=>{if(!condition)throw Error(message);};
const word=/^\p{Script=Latin}[\p{Script=Latin}\p{M}]*$/u;
const strict=s=>stripQuantity(String(s??'')).normalize('NFC').trim().toLowerCase().replaceAll('æ','ae').replaceAll('œ','oe');
const head=s=>strict(String(s??'').trim().replace(/^\d+\s+/u,'').replace(/[,;:]$/u,''));
const clean=s=>stripQuantity(String(s??'')).trim().normalize('NFC');
function uniqueSlot(d,slot,ids){
 const rows=d.slots?.[slot];if(!Array.isArray(rows)||!rows.length||rows.some(r=>typeof r.surface!=='string'||!word.test(r.surface)||!ids.includes(r.sourceTagId)||typeof r.sourceTag!=='string'||!r.sourceTag))return null;
 const names=[...new Set(rows.map(r=>clean(r.surface)))];return names.length===1?{surface:names[0],readings:structuredClone(rows)}:null;
}
function inflectionClass(inf,conj,h){
 const v=inf.normalize('NFC');
 if(conj==='1ª')return v.endsWith('āre')&&h.endsWith('o');
 if(conj==='2ª')return v.endsWith('ēre')&&h.endsWith('eo');
 if(conj==='3ª')return v.endsWith('ĕre')&&!h.endsWith('io');
 if(conj==='mx.')return v.endsWith('ĕre')&&h.endsWith('io');
 if(conj==='4ª')return v.endsWith('īre')&&h.endsWith('io');
 if(conj==='irr.')return /(?:īre|ferre)$/u.test(v);
 return false;
}
function verbEvidence(d,row,input){
 if(d.pos!=='v'||d.diagnostic!=='present-perfect-without-supine-evidence'||d.slots.supineInUm?.length!==0||d.slots.perfectParticipleNomMasc?.length!==0)return [];
 const p=uniqueSlot(d,'presentFirstActive',[121]),perf=uniqueSlot(d,'perfectFirstActive',[139]);
 const m=d.entry.match(/^([^,]+), ([^,]+) \((1ª|2ª|3ª|4ª|mx\.|irr\.)\)$/u);
 if(!p||!perf||!m||m[1]!==p.surface||m[2]!==perf.surface||head(row.latin_raw)!==strict(p.surface)||head(input.head)!==strict(p.surface)||input.genders.length||!input.des.length||input.des.length>3||input.desConnectors?.some(c=>c!==', '))return [];
 const parts=input.des.flatMap(s=>s.split(/\s*,\s*/u));
 if(parts.length!==3||!parts.every(s=>word.test(s))||!inflectionClass(parts[2],m[3],strict(p.surface)))return [];
 const forms=[],supineNotation=clean(parts[1]),perfectNotation=clean(parts[0]);
 const add=(supine,method,rule=null)=>{
  if(!word.test(supine)||!strict(supine).endsWith('um')||(!strict(supine).endsWith(strict(supineNotation))))return;
  const found=forms.find(f=>f.supine===supine),proof={method,rule};
  if(found){if(!found.corroborations.some(p=>p.method===method&&p.rule===rule))found.corroborations.push(proof);}
  else forms.push({supine,method,rule,corroborations:[proof]});
 };
 // Exact complete printed forms. Very short or stem-unrelated notation
 // must be supported by a pre-existing, bounded expansion rule instead.
 if(strict(perfectNotation)===strict(perf.surface)&&supineNotation.length>4&&strict(supineNotation).startsWith(strict(p.surface).slice(0,2)))add(supineNotation,'full-printed-form');
 const normal=normalizeLatinEvidence(input);
 if(normal.conjugation===m[3]&&normal.status==='verb-complete'&&normal.forms.perfect.some(v=>strict(v)===strict(perf.surface)))
  for(const s of normal.forms.supine)add(s,'bounded-source-suffix','regular-explicit-signature');
 for(const f of latinFamilyCandidates(input)){
  if(f.partial||f.conjugation!==m[3]||strict(f.perfect)!==strict(perf.surface)||typeof f.supine!=='string')continue;
  add(f.supine,'bounded-source-suffix',f.rule);
 }
 // A printed perfect suffix plus the native full perfect can establish
 // an unchanged prefix also present in the first principal part. Expand
 // only an explicitly printed supine suffix, never a missing supine.
 // Avoid interpreting an apparently full printed supine as a suffix.
 const sharedPrefix=perf.surface.endsWith(perfectNotation)&&perf.surface!==perfectNotation?perf.surface.slice(0,-perfectNotation.length):null;
 if(sharedPrefix&&sharedPrefix.length>=2&&perfectNotation.length>=2&&p.surface.startsWith(sharedPrefix)&&
    supineNotation.length>=3&&supineNotation.length<=8&&supineNotation.endsWith('um')&&
    !strict(supineNotation).startsWith(strict(p.surface).slice(0,2))&&!supineNotation.startsWith(sharedPrefix)){
  add(sharedPrefix+supineNotation,'source-suffix-shared-native-prefix','explicit-perfect-and-supine-suffixes');
 }
 return forms.map(f=>({kind:'dictionary-supine-review',entry:p.surface+', '+perf.surface+', '+f.supine+' ('+m[3]+')',method:f.method,rule:f.rule,corroborations:f.corroborations,sourceNotation:{perfect:parts[0],supine:parts[1],infinitive:parts[2]},nativeEvidence:{present:p,perfect:perf}}));
}
function verbVariantEvidence(d,row,input){
 if(d.pos!=='v'||d.diagnostic!=='present-perfect-without-supine-evidence'||d.slots.supineInUm?.length!==0||d.slots.perfectParticipleNomMasc?.length!==0)return [];
 const p=uniqueSlot(d,'presentFirstActive',[121]),m=d.entry.match(/^([^,]+), ([^,]+) \((1ª|2ª|3ª|4ª|mx\.|irr\.)\)$/u),rs=d.slots?.perfectFirstActive;
 if(!p||!m||m[1]!==p.surface||head(row.latin_raw)!==strict(p.surface)||head(input.head)!==strict(p.surface)||input.genders.length||!input.des.length||input.des.length>3||input.desConnectors?.some(c=>c!==', ')||!Array.isArray(rs)||!rs.length||rs.some(r=>r.sourceTagId!==139||typeof r.sourceTag!=='string'||!word.test(r.surface)))return [];
 const forms=m[2].split(' / '),native=new Set(rs.map(r=>strict(r.surface)));
 if(forms.some(f=>!word.test(f)||!native.has(strict(f)))||native.size!==new Set(forms.map(strict)).size)return [];
 const parts=input.des.flatMap(v=>v.split(/\s*,\s*/u));if(parts.length!==3||!word.test(parts[2])||!inflectionClass(parts[2],m[3],strict(p.surface)))return [];
 const dash=/^(?:-|–|—)$/u.test(parts[1].trim());
 if(!dash&&forms.length<2)return [];
 const printed=parts[0].split(/\s+(?:ou|et|o)\s+|\//u).map(v=>clean(v.trim()));
 if(!printed.length||printed.some(v=>!word.test(v)))return [];
 const matches=(f,s)=>{f=strict(f);s=strict(s);return f===s||f.endsWith(s)&&f.length-s.length>=2&&strict(p.surface).startsWith(f.slice(0,-s.length));};
 if(forms.some(f=>!printed.some(s=>matches(f,s)))||printed.some(s=>!forms.some(f=>matches(f,s))))return [];
 const base={sourceNotation:{perfect:parts[0],supine:parts[1],infinitive:parts[2]},nativeEvidence:{present:p,perfect:{surfaces:forms,readings:structuredClone(rs)}}};
 if(dash)return [{...base,kind:'dictionary-explicit-supine-omission-review',entry:p.surface+', '+forms.join(' / ')+' – ('+m[3]+')',method:'explicit-dictionary-dash-with-corroborated-perfects',note:'Raya impresa por esta identidad lexicográfica, no prueba de ausencia universal.'}];
 const sp=clean(parts[1]);if(!word.test(sp)||!strict(sp).endsWith('um'))return [];
 let candidate=null;
 if(sp.length>=5&&strict(sp).startsWith(strict(p.surface).slice(0,2)))candidate=sp;
 else if(sp.length>=3&&sp.length<=8&&!strict(sp).startsWith(strict(p.surface).slice(0,2))){
  const prefixes=forms.map(f=>[...new Set(printed.filter(s=>matches(f,s)&&strict(f)!==strict(s)).map(s=>f.slice(0,-s.length)))]);
  if(prefixes.every(a=>a.length===1)&&new Set(prefixes.flat()).size===1&&prefixes[0][0].length>=2&&!sp.startsWith(prefixes[0][0]))candidate=prefixes[0][0]+sp;
 }
 return candidate?[{...base,kind:'dictionary-supine-review',entry:p.surface+', '+forms.join(' / ')+', '+candidate+' ('+m[3]+')',method:'explicit-dictionary-variant-parts'}]:[];
}
function printedGenderFields(fields){
 if(!Array.isArray(fields)||!fields.length)return null;
 const genders=[];
 for(const raw of fields){
  const m=String(raw).trim().match(/^([mfn])\.?(?:\s+(?:et|ou)\s+([mfn])\.?)*$/u);
  if(!m)return null;
  for(const x of raw.matchAll(/\b([mfn])\b/gu))genders.push(x[1]+'.');
 }
 return [...new Set(genders)];
}
function nounEvidence(d,row,input){
 if(d.pos!=='n'||d.category!=='third'||d.diagnostic!=='nom-gen-present-gender-not-parsed')return [];
 const singular=d.slots.nomSingular?.length>0;
 const nom=uniqueSlot(d,singular?'nomSingular':'nomPlural',singular?[1]:[7]),gen=uniqueSlot(d,singular?'genSingular':'genPlural',singular?[4]:[10]);
 const genders=printedGenderFields(input.genders);
 if(!nom||!gen||d.entry!==nom.surface+', '+gen.surface||head(row.latin_raw)!==strict(nom.surface)||head(input.head)!==strict(nom.surface)||input.des.length!==1||!genders)return [];
 const genNotation=clean(input.des[0]);if(!word.test(genNotation))return [];
 const full=strict(genNotation)===strict(gen.surface);
 const teacher=makeEnunciation(row,{format:'teacher'}).teacher;
 const suffix=!full&&!!teacher&&teacher.latin.endsWith(', –'+genNotation)&&strict(genNotation).length>=2&&strict(gen.surface).endsWith(strict(genNotation));
 const suffixPrefix=!full&&strict(genNotation).length>=2&&strict(gen.surface).endsWith(strict(genNotation))?strict(gen.surface).slice(0,-strict(genNotation).length):'';
 const sharedPrefix=suffixPrefix.length>=2&&strict(nom.surface).startsWith(suffixPrefix);
 if(!full&&!suffix&&!sharedPrefix)return [];
 return [{kind:'dictionary-gender-review',entry:d.entry+' ('+genders.join(' / ')+')',method:full?'full-printed-genitive':suffix?'native-genitive-matches-source-suffix':'native-genitive-matches-shared-prefix-suffix',sourceNotation:{genitive:input.des[0],genders:input.genders},nativeEvidence:{nominative:nom,genitive:gen,number:singular?'singular':'plural'}}];
}
export async function prepareGaffiotCrossCheck(bytes){
 check(bytes instanceof ArrayBuffer||ArrayBuffer.isView(bytes),'Original Gaffiot bytes required');
 check(bytes.byteLength===SOURCE.bytes&&await gitHash(bytes)===SOURCE.sha,'Wrong Gaffiot source revision');
 const rows=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 check(inspect(rows)===72163,'Wrong Gaffiot entry count');const index=buildIndex(rows);
 return {revision:'git:'+SOURCE.sha,compare:d=>compareGaffiotCitation(d,index),entries:rows.length};
}
// index is injected for unit tests; production caller must use the verified
// source constructor above. Preserve ALL ordinals, including homographs.
export function compareGaffiotCitation(d,index){
 check(d?.status==='incomplete'&&d.selected===null&&d.requiresConfirmation===true&&d.identity===candidateKey({source:'Collatinus',sourceId:d.sourceId}),'Original incomplete Collatinus identity required');
 const query=d.slots?.presentFirstActive?.length?uniqueSlot(d,'presentFirstActive',[121])?.surface:d.slots?.nomSingular?.length?uniqueSlot(d,'nomSingular',[1])?.surface:uniqueSlot(d,'nomPlural',[7])?.surface;
 const base={schema:'lexicon-gaffiot-cross-check/1',identity:d.identity,sourceId:d.sourceId,originalEntry:d.entry,sourceRevision:'git:'+SOURCE.sha,query:query??null,selected:null,certified:false,requiresConfirmation:true};
 if(!query||!word.test(query))return {...base,status:'no-unique-native-query',matches:[],proposals:[]};
 const hits=index.search(query,[],100,{exactOnly:true}).hits;
 const matches=[],proposals=[],seen=new Set();
 for(const h of hits){
  check(Number.isInteger(h.ordinal)&&!seen.has(h.ordinal),'Duplicate or invalid dictionary ordinal');seen.add(h.ordinal);
  const row=index.entry(h.ordinal);check(row.latin_raw===h.head&&key(row.latin_raw)===key(query),'Mismatched dictionary entry');
  const dictionaryIdentity=dictionaryKey({authority:'Gaffiot 2016',ordinal:h.ordinal,language:'la'});
  const strictHead=head(row.latin_raw)===strict(query);
  matches.push({dictionaryIdentity,ordinal:h.ordinal,sourceHead:row.latin_raw,relation:strictHead?'quantity-ligature-spelling':'relaxed-spelling-only'});
  if(!strictHead)continue;
  const input={rawHead:row.latin_raw,head:normalizedHead(row),...leadingGrammar(row)};
  // A diagnostic only: classify the leading notation without exposing the article.
  const fields=input.des.flatMap(s=>s.split(/\s*,\s*/u));
  matches.at(-1).notationProfile={descriptorCount:input.des.length,fieldCount:fields.length,genderCount:input.genders.length,
   explicitDash:fields.some(s=>/^(?:-|–|—)$/u.test(s.trim())),
   explicitSupineAbsence:/(?:^|[^\p{L}])(?:sans supin|pas de supin|s\. sup\.|supin inusité)(?:$|[^\p{L}])/iu.test(row.french),
   fieldShape:fields.map(s=>{const v=s.trim();return word.test(v)?(/um$/u.test(clean(v))?'word-um':/re$/u.test(clean(v))?'word-re':'word'):/^(?:-|–|—)$/u.test(v)?'dash':v?'other':'empty';}).join('+')};
  for(const p of [...verbEvidence(d,row,input),...verbVariantEvidence(d,row,input),...nounEvidence(d,row,input)])
   proposals.push({...p,dictionaryIdentity,ordinal:h.ordinal,sourceHead:row.latin_raw,originalIdentity:d.identity,identityRelation:'spelling-and-native-form-corroboration-only',selected:null,certified:false,requiresConfirmation:true});
 }
 return {...base,status:!matches.length?'no-dictionary-match':!proposals.length?'no-supported-supplement':matches.length>1?'multiple-dictionary-identities':new Set(proposals.map(p=>p.entry)).size>1?'multiple-source-proposals':'review-candidate',matches,proposals};
}
