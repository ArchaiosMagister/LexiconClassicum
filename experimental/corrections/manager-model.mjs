// Read-only view model for the teacher correction manager. Never resolves a
// conflict or changes a lexical identity by matching its displayed spelling.
import {parseSenseReference,pinnedCandidateIdentity,pinnedDictionaryIdentity} from './migration-identities.mjs';
import {validLexicalParent} from './teacher-schema.mjs';
const copy=v=>structuredClone(v),targetKey=r=>JSON.stringify([r.language,r.kind,r.targetId]);
const stateLabels=Object.freeze({active:'Guardada',conflict:'Conflicto',deleted:'Restablecida',absent:'Original'});
const fieldLabels=Object.freeze({citation:'Enunciado',translation:'Significado',sensePreference:'Acepción de origen',lexicalDefinition:'Entrada propia',senseDefinition:'Acepción propia',paradigm:'Paradigma'});
const localeLabels=Object.freeze({es:'Castellano','ca-valencia':'Valenciano'});
const kindLabels=Object.freeze({lemma:'Lema',phrase:'Locución',name:'Nombre propio',sense:'Acepción','teacher-entry':'Entrada propia'});
const grammarLabels=Object.freeze({noun:'Sustantivo',adjective:'Adjetivo',verb:'Verbo',adverb:'Adverbio',pronoun:'Pronombre',preposition:'Preposición',conjunction:'Conjunción',particle:'Partícula',interjection:'Interjección',numeral:'Numeral','proper-name':'Nombre propio',phrase:'Locución',other:'Otro'});
export {stateLabels,fieldLabels,localeLabels,kindLabels,grammarLabels,targetKey};
export function displayCorrectionValue(field,value){
 if(value===undefined||value===null)return 'Original / retirada';
 if(field==='sensePreference'){
  const r=parseSenseReference(value);
  return r?r.authority+' · entrada '+(r.ordinal+1)+' · acepción '+(r.index+1):'Referencia antigua sin verificar';
 }
 if(field==='lexicalDefinition'&&typeof value==='object')return [value.lemma,grammarLabels[value.partOfSpeech]??value.partOfSpeech,value.gender,value.number].filter(Boolean).join(' · ');
 if(field==='senseDefinition'&&typeof value==='object')return value.label||'Acepción sin rótulo';
 if(field==='paradigm'&&Array.isArray(value.forms))return value.forms.map(f=>f.surface+' ('+Object.values(f.features).join(', ')+')').join('; ');
 return typeof value==='string'?value:JSON.stringify(value);
}
export function managerRows(view,targets=[]){
 if(!view||!Array.isArray(view.corrections)||!Array.isArray(targets))throw TypeError('Expected teacher editor inspection');
 const labels=new Map();
 for(const t of targets)if(t?.targetId&&typeof t.headword==='string')labels.set(targetKey(t),t.headword);
 for(const t of view.entries??[]){
  const name=t.definition?.state==='active'?t.definition.value.lemma:null;
  if(name)labels.set(targetKey(t),name);
 }
 for(const t of view.senses??[]){
  const parent=t.parent&&labels.get(targetKey(t.parent)),name=t.definition?.state==='active'?t.definition.value.label:null;
  if(parent||name)labels.set(targetKey(t),[parent,name].filter(Boolean).join(' · '));
 }
 function label(r){
  const key=targetKey(r),known=labels.get(key);
  if(known)return known;
  const source=pinnedCandidateIdentity(r.targetId)??pinnedDictionaryIdentity(r.targetId);
  return source?source.source+' #'+(source.sourceId??source.ordinal+1):r.targetId;
 }
 const list=view.corrections.map(p=>{
  const r=p.record,name=label(r);
  return {projection:copy(p),label:name,field:fieldLabels[r.field]??r.field,locale:r.locale?localeLabels[r.locale]??r.locale:'Común',
   state:stateLabels[p.state]??p.state,canAddSense:validLexicalParent(r),
   summary:p.state==='conflict'?p.alternatives.length+' alternativas':displayCorrectionValue(r.field,p.value),
   searchText:[name,r.targetId,fieldLabels[r.field],...p.alternatives.map(a=>displayCorrectionValue(r.field,a.value))].join(' ').normalize('NFC').toLowerCase()};
 });
 list.sort((a,b)=>(a.projection.state==='conflict'?0:a.projection.state==='active'?1:2)-(b.projection.state==='conflict'?0:b.projection.state==='active'?1:2)||a.label.localeCompare(b.label,'es')||a.projection.key.localeCompare(b.projection.key));
 return {rows:list,counts:{total:list.length,conflict:list.filter(r=>r.projection.state==='conflict').length,active:list.filter(r=>r.projection.state==='active').length,deleted:list.filter(r=>r.projection.state==='deleted').length}};
}
export function filterManagerRows(rows,{query='',language='all',state='all',locale='all',offset=0,limit=40}={}){
 if(typeof query!=='string'||query.length>500||!['all','la','grc'].includes(language)||!['all','active','conflict','deleted'].includes(state)||!['all','es','ca-valencia','common'].includes(locale)||!Number.isInteger(offset)||offset<0||!Number.isInteger(limit)||limit<1||limit>100)throw TypeError('Invalid correction filters');
 const q=query.trim().normalize('NFC').toLowerCase();
 const found=rows.filter(x=>{const p=x.projection,r=p.record;
  return (language==='all'||r.language===language)&&(state==='all'||p.state===state)&&(locale==='all'||(r.locale??'common')===locale)&&(!q||x.searchText.includes(q));
 });
 const start=found.length?Math.min(offset,Math.floor((found.length-1)/limit)*limit):0;
 return {rows:copy(found.slice(start,start+limit)),total:found.length,offset:start,limit,hasPrevious:start>0,hasNext:start+limit<found.length};
}
