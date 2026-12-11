// Experimental citation supplements. A source declaration may support a
// REVIEW proposal, not a certified paradigm, an inferred absent form or an
// automatic lexical correction. Original school formatter remains unchanged.
import {candidateKey} from '../../portable-identity.mjs';
const plain=s=>s.normalize('NFD').replace(/[\u0304\u0306]/gu,'').normalize('NFC');
const word=/^\p{Script=Latin}[\p{Script=Latin}\p{M}]*$/u;
const genderField=/^([mfn])\.(?:\s+(?:o|y|ou|et)\s+([mfn])\.)?$/u;
export function explicitGenderField(raw){
 if(typeof raw!=='string')return null;
 const fields=raw.split(',').map(s=>s.trim());
 // Only a whole, terminal source field; n. pr. is NOT neuter, and
 // an adjective/lexical cross-reference is not an implicit gender.
 const field=fields.at(-1),m=field.match(genderField);
 if(!m)return null;
 const genders=[...new Set(m.slice(1).filter(Boolean))];
 if(fields.slice(0,-1).some(f=>genderField.test(f)))return null;
 return {field,genders};
}
function explicitSupineDash(raw){
 if(typeof raw!=='string')return null;
 const f=raw.split(',').map(v=>plain(v.trim()));
 if(f.length!==4||!['as','es','is'].includes(f[0])||!['are','ere','ire'].includes(f[1])||!word.test(f[2])||!['-','–'].includes(f[3]))return null;
 return {field:raw.split(',').at(-1).trim(),grammar:raw};
}
function singleSurface(d,slot,allowedIds){
 const rows=d.slots?.[slot];
 if(!Array.isArray(rows)||!rows.length||rows.some(r=>!r||typeof r.surface!=='string'||!word.test(r.surface)||!allowedIds.includes(r.sourceTagId)||typeof r.sourceTag!=='string'||!r.sourceTag))return null;
 const forms=[...new Set(rows.map(r=>plain(r.surface)))];
 return forms.length===1?{surface:forms[0],readings:structuredClone(rows)}:null;
}
export function proposeNativeCitationSupplement(d){
 if(d?.status!=='incomplete'||d.selected!==null||d.requiresConfirmation!==true||d.identity!==candidateKey({source:'Collatinus',sourceId:d.sourceId})||typeof d.entry!=='string')return null;
 const base={schema:'lexicon-citation-supplement/1',identity:d.identity,sourceId:d.sourceId,originalEntry:d.entry,rawGrammar:d.rawGrammar,selected:null,certified:false,requiresConfirmation:true,status:'review-candidate'};
 if(d.diagnostic==='present-perfect-without-supine-evidence'&&d.pos==='v'){
  const declaration=explicitSupineDash(d.rawGrammar),present=singleSurface(d,'presentFirstActive',[121]),perfect=singleSurface(d,'perfectFirstActive',[139]);
  if(!declaration||!present||!perfect||d.slots.supineInUm?.length!==0||d.slots.perfectParticipleNomMasc?.length!==0)return null;
  const match=d.entry.match(/^(.+), (.+) \((1ª|2ª|3ª|4ª|mx\.|irr\.)\)$/u);
  if(!match||match[1]!==present.surface||match[2]!==perfect.surface)return null;
  return {...base,kind:'explicit-source-supine-omission',entry:present.surface+', '+perfect.surface+' – ('+match[3]+')',evidence:{declaration,present,perfect},note:'La raya representa una omisión explícita en la gramática de esta fuente; no certifica que el verbo carezca de supino en toda la tradición.'};
 }
 if(d.diagnostic==='nom-gen-present-gender-not-parsed'&&d.pos==='n'&&d.category==='third'){
  const declaration=explicitGenderField(d.rawGrammar);
  if(!declaration)return null;
  const singular=d.slots.nomSingular?.length>0;
  const nominative=singleSurface(d,singular?'nomSingular':'nomPlural',singular?[1]:[7]),genitive=singleSurface(d,singular?'genSingular':'genPlural',singular?[4]:[10]);
  if(!nominative||!genitive||d.entry!==nominative.surface+', '+genitive.surface)return null;
  const label=declaration.genders.map(g=>g+'.').join(' / ');
  return {...base,kind:'explicit-source-noun-gender',entry:d.entry+' ('+label+')',evidence:{declaration,nominative,genitive,number:singular?'singular':'plural'},note:'Género explícito de la gramática nativa de esta misma identidad; conservar variantes y cotejar antes de confirmar.'};
 }
 return null;
}

// Individually reviewed exceptional native source declarations. These are
// documented alternative display candidates, not ordinary complete paradigms.
export function proposeNativeExceptionalCitation(d){
 if(d?.status!=='incomplete'||d.selected!==null||d.requiresConfirmation!==true||d.identity!==candidateKey({source:'Collatinus',sourceId:d.sourceId})||typeof d.entry!=='string')return null;
 const base={schema:'lexicon-citation-supplement/1',identity:d.identity,sourceId:d.sourceId,originalEntry:d.entry,rawGrammar:d.rawGrammar,selected:null,certified:false,requiresConfirmation:true,status:'review-candidate'};
 if(d.sourceId==='8994'&&d.pos==='n'&&d.model==='inv'&&d.diagnostic==='no-matching-nom-gen-number'&&d.rawGrammar==='n. pr. indecl.'&&plain(d.head)==='Frugi'&&d.entry==='Frugi'&&['nomSingular','nomPlural','genSingular','genPlural'].every(k=>d.slots?.[k]?.length===0)){
  return {...base,kind:'explicit-source-indeclinable-proper-name',entry:'Frugi (nombre propio indecl.)',evidence:{declaration:d.rawGrammar,nativeHead:d.head},note:'La indicación indeclinable y de nombre propio procede de la gramática original; no se atribuye género ni se inventa genitivo.'};
 }
 if(d.sourceId==='23837'&&d.pos==='n'&&d.model==='uis'&&d.diagnostic==='nom-gen-present-format-review'&&d.rawGrammar==='-, f.'&&plain(d.head)==='vis'&&d.entry==='vis (f.)'&&d.slots?.genSingular?.length===0){
  const nom=singleSurface(d,'nomSingular',[1]),plural=singleSurface(d,'nomPlural',[7]),gen=singleSurface(d,'genPlural',[10]);
  if(nom?.surface!=='vis'||plural?.surface!=='vires'||gen?.surface!=='virium')return null;
  return {...base,kind:'native-irregular-plural-citation-review',entry:'vis (f.); pl. vires, virium',evidence:{declaration:d.rawGrammar,nominative:nom,pluralNominative:plural,pluralGenitive:gen},note:'Enunciado alternativo con nominativo singular y plural documentados. No afirma que el genitivo singular sea inexistente.'};
 }
 return null;
}
