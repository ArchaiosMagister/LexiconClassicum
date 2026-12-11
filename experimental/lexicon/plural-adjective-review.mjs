// Restricted plural adjective review. Collatinus may return masculine
// and feminine slots but no neuter nominative. A written source ending
// supports a notation-based proposal, never a manufactured native reading.
import {candidateKey} from '../../portable-identity.mjs';
const plain=s=>String(s??'').normalize('NFD').replace(/[\u0304\u0306]/gu,'').normalize('NFC');
const word=/^\p{Script=Latin}[\p{Script=Latin}\p{M}]*$/u;
const clean=(rows,id,tag)=>{
 if(!Array.isArray(rows)||!rows.length||rows.some(r=>r.sourceTagId!==id||r.sourceTag!==tag||typeof r.surface!=='string'||!word.test(r.surface)))return null;
 const names=[...new Set(rows.map(r=>plain(r.surface)))];
 return names.length===1?{surface:names[0],readings:structuredClone(rows)}:null;
};
export function proposePluralAdjective(d){
 if(d?.status!=='incomplete'||d.selected!==null||d.requiresConfirmation!==true||d.category!=='genders'||d.diagnostic!=='restricted-or-missing-gender-evidence'||d.pos!=='a'||d.model!=='deni'||d.identity!==candidateKey({source:'Collatinus',sourceId:d.sourceId}))return null;
 // Do not infer plurale tantum from a model name. The exact explicit
 // editorial endings must agree with the two original PLURAL slots.
 // With no 'pl.' label, number is witnessed by those slots, not by
 // the source grammar. The omission of singular forms is not certified.
 const declaration=plain(d.rawGrammar).trim();
 if(!/^ae,\s*a(?:,?\s+pl\.)?$/u.test(declaration))return null;
 const numberEvidence=declaration.endsWith('pl.')?'source-marker-and-native-tags':'native-plural-tags';
 const m=clean(d.slots?.adjectiveNomMasc,19,'masculine nominative plural');
 const f=clean(d.slots?.adjectiveNomFem,31,'feminine nominative plural');
 if(!m||!f||d.slots?.adjectiveNomNeut?.length!==0||m.surface!==plain(d.head)||!m.surface.endsWith('i')||m.surface.length<3||d.entry!==m.surface+', '+f.surface)return null;
 const stem=m.surface.slice(0,-1);
 if(f.surface!==stem+'ae')return null;
 const proposed=stem+'a';
 return {schema:'lexicon-citation-supplement/1',identity:d.identity,sourceId:d.sourceId,originalEntry:d.entry,rawGrammar:d.rawGrammar,kind:'explicit-source-plural-adjective-notation',entry:d.entry+', '+proposed,
  status:'review-candidate',selected:null,certified:false,requiresConfirmation:true,evidence:{masculine:m,feminine:f,neuter:{surface:proposed,notation:'a',source:'original-grammar-ending',nativeReading:false},number:'plural',numberEvidence,declaration:d.rawGrammar},
  note:'La fuente expresa las terminaciones ae, a; las lecturas nativas de masculino y femenino acreditan el número plural. La forma neutra es una expansión de esa notación, no una lectura nativa. No se afirma que falten formas singulares.'};
}
