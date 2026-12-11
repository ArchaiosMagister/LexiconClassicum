// Deliberate exceptions for exact school citation heads, not a global
// accent-folding rule or canonical alias. No source identity is confirmed.
import {candidateKey} from '../../portable-identity.mjs';
import {spellingKey} from './curriculum-bridge.mjs';
import {prepareEulexisData} from '../../eulexis-data.mjs';
import {betaToUni} from '../corrections/eulexis-beta.mjs';
import {decodeGreekTag} from '../../lexicon-greek-tags.mjs';
const lsj=(n)=>'https://atlas.perseus.tufts.edu/dictionaries/entry/urn%3Acite2%3Ascaife-viewer%3Adictionaries.v1%3Alsj-n'+n+'/';
const LIDDELL='https://atlas.perseus.tufts.edu/dictionaries/entry/urn%3Acite2%3Ascaife-viewer%3Adictionary-entries.atlas_v1%3Amiddle-liddell.perseus-eng2-n28502/';
const native=(source,id,head)=>({source,id,head});
export const REQUIRED_REVIEW_RULES=Object.freeze([
 {language:'la',head:'lavor',relation:'inflected-passive-citation',targets:[native('Collatinus','12294','lăvo'),native('Collatinus','12295','lăvo')],
  note:'La ficha emplea presente y perfecto pasivos. El registro 12294 (modelo amo) contiene lavor y lavatus, mientras que 12295 (modelo lego) sólo contiene lavor entre las formas consultadas. No prueba un lema deponente autónomo; comprobar la intención docente. No sustituir el enunciado.',
  source:'Lewis & Short, s.v. lavo, con uso medio de la pasiva y variantes de conjugación.',url:'https://logeion.org/lavo',surfaces:['lavor','lavatus']},
 {language:'grc',head:'πρῶτον',relation:'adverbial-neuter',targets:[native('Eulexis','79572','πρῶτος')],
  note:'Acusativo neutro singular con uso adverbial. Mantener el adverbio en el repertorio escolar; no convertir la ficha en una entrada de adjetivo.',
  source:'Middle Liddell, s.v. πρότερος, apartado del superlativo πρῶτος.',url:LIDDELL,surfaces:['πρῶτον']},
 {language:'grc',head:'ἐκ/ἐξ',relation:'prepositional-variants',targets:[native('Eulexis','35494','ἐκ'),native('Eulexis','34004','ἐξ')],
  note:'Dos variantes de la preposición que rige genitivo. Ambas formas están registradas bajo 35494; el lema separado 34004 no devuelve ninguna de estas dos formas directas. Conservar ambas identidades originales; excluir el numeral ἕξ.',
  source:'LSJ, s.v. ἐκ.',url:lsj(31575),surfaces:['ἐκ','ἐξ']},
 {language:'grc',head:'θάλαττα',relation:'attic-variant',targets:[native('Eulexis','80440','θάλασσα')],
  note:'Variante ática en -ττ-; no aplicar una sustitución general σσ/ττ ni alterar la grafía escolar.',
  source:'LSJ, s.v. θάλασσα; Jenofonte, An. 1.1.7, κατὰ θάλατταν.',url:lsj(47735),surfaces:['θάλαττα','θάλατταν']},
 {language:'grc',head:'νεανίας',relation:'related-head-needs-review',targets:[native('Eulexis','64244','νεανίης')],
  note:'El motor tiene exactamente νεανίης, no νεανίας. LSJ documenta νεανίας y la variante épico-jónica νεηνίης; el registro 64244 contiene νεανίας como nominativo singular y acusativo plural, y νεανίου como genitivo singular. No se encontró una forma directa νεανίης en ese registro; no deducir una equivalencia dialectal automática.',
  source:'LSJ, s.v. νεανίας.',url:lsj(69947),surfaces:['νεανίας','νεανίου','νεανίης']},
 {language:'grc',head:'ἀποθνῄσκω',relation:'orthographic-variant',targets:[native('Eulexis','21233','ἀποθνήσκω')],
  note:'El motor omite la iota subscrita en este lema. Cotejo dirigido a esta entrada, no eliminación global de iotas.',
  source:'LSJ, s.v. ἀποθνῄσκω.',url:lsj(12641),surfaces:['ἀποθνῄσκω','ἀποθνήσκω']},
 {language:'grc',head:'σῴζω',relation:'orthographic-variant',targets:[native('Eulexis','89286','σώζω')],
  note:'El motor registra σώζω; conservar la grafía escolar σῴζω. Cotejo dirigido, no normalización general.',
  source:'Middle Liddell, s.v. σῴζω.',url:'https://atlas.perseus.tufts.edu/dictionaries/entry/urn%3Acite2%3Ascaife-viewer%3Adictionary-entries.atlas_v1%3Amiddle-liddell.perseus-eng2-n32010/',surfaces:['σῴζω','σώζω']}
].map(r=>Object.freeze({...r,targets:Object.freeze(r.targets.map(Object.freeze)),surfaces:Object.freeze(r.surfaces)})));
const copy=v=>structuredClone(v),assert=(ok,msg)=>{if(!ok)throw Error(msg);};
const norm=s=>s.normalize('NFC');
export function reviewRequiredAlternatives(comparison,index){
 assert(comparison?.schema==='lexicon-required-comparison/1'&&Array.isArray(comparison.rows)&&index?.identity,'Comparison and exact identity registry required');
 return comparison.rows.filter(r=>r.status==='not-found'&&!r.row.lexicalIdentity&&!r.row.canonicalIdentity).map(item=>{
  const language=item.row.course==='greek1'?'grc':'la';
  const rule=REQUIRED_REVIEW_RULES.find(r=>r.language===language&&spellingKey(item.row.entry,language)===spellingKey(r.head,language));
  if(!rule)return {rowId:item.row.rowId,entry:item.row.entry,status:'unreviewed',selected:null,candidates:[]};
  const candidates=[],missing=[];
  for(const t of rule.targets){
   const targetId=candidateKey({source:t.source,sourceId:t.id,lemmaStatus:'engine-attested'});
   const found=index.identity({language,kind:'lemma',targetId});
   // The exact source head and ID both have to survive the native registry.
   if(!found||norm(found.headword)!==norm(t.head)){missing.push(copy(t));continue;}
   candidates.push({...found,relation:rule.relation,evidence:'explicit-reviewed-source-relation',requiresConfirmation:true});
  }
  return {rowId:item.row.rowId,entry:item.row.entry,status:missing.length?'source-evidence-unavailable':'review-candidates',selected:null,
   relation:rule.relation,note:rule.note,reference:{source:rule.source,url:rule.url},candidates,missing,requiresConfirmation:true};
 });
}
// Audit exact Eulexis form records of the specified direct identities using
// the private verified pack. This does not infer a form from a head spelling.
export async function auditRequiredGreekForms(bytes){
 const buffer=bytes instanceof ArrayBuffer?bytes:bytes instanceof Uint8Array?bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength):null;
 assert(buffer,'Local pinned Eulexis pack required');
 const {files}=await prepareEulexisData(buffer),data=new Map(files.map(f=>[f.path,f.text]));
 const tags=JSON.parse(data.get('data/morph.json')),wanted=new Map(),reports=[];
 for(const rule of REQUIRED_REVIEW_RULES.filter(r=>r.language==='grc')){
  const report={head:rule.head,relation:rule.relation,targets:rule.targets.map(t=>({...t,forms:rule.surfaces.map(surface=>({surface,readings:[]}))}))};reports.push(report);
  for(const t of report.targets){const key=Number(t.id).toString(36);assert(!wanted.has(key),'Repeated target');wanted.set(key,t);}
 }
 for(let shard=0;shard<128;shard++){
  const raw=data.get('data/f/'+shard+'.txt');assert(typeof raw==='string','Missing form shard');let line=0;
  for(const row of raw.split('\n')){
   line++;if(!row)continue;
   const tab=row.indexOf('\t');assert(tab>0,'Invalid form row');
   const beta=row.slice(0,tab);
   for(const encoded of new Set(row.slice(tab+1).split(';'))){
    // Prefix decomposition has its own identity and cannot prove a direct form.
    if(encoded.includes('-'))continue;
    const [id,tag,...rest]=encoded.split('.'),target=wanted.get(id);
    if(!target)continue;
    assert(!rest.length&&/^[0-9a-z]+$/u.test(tag),'Invalid direct reading');
    const exact=norm(betaToUni(beta)),tagId=parseInt(tag,36);
    assert(typeof tags[tagId]==='string','Invalid reading tag');
    const found=target.forms.find(f=>norm(f.surface)===exact);
    if(found)found.readings.push({surface:exact,beta,sourceTagId:tagId,sourceTag:tags[tagId],features:decodeGreekTag(tags[tagId]),sourceLocation:{shard,line}});
   }
  }
 }
 return reports;
}
