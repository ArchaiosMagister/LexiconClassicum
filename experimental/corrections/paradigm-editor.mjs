// Optional compact manual paradigm editor. Source evidence stays read-only.
// User-entered forms are explicit assertions, not a generated/certified table.
import {normalizeTypedValue,validateTypedRecord,paradigmFeatureOptions} from './teacher-schema.mjs';
import {pinnedCandidateIdentity} from './migration-identities.mjs';
const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
const copy=v=>structuredClone(v);
export const FEATURE_LABELS=Object.freeze({case:'Caso',number:'Número',gender:'Género',person:'Persona',tense:'Tiempo',mood:'Modo',voice:'Voz',degree:'Grado'});
const LABELS=Object.freeze({nominative:'Nominativo',vocative:'Vocativo',accusative:'Acusativo',genitive:'Genitivo',dative:'Dativo',ablative:'Ablativo',locative:'Locativo',singular:'Singular',plural:'Plural',dual:'Dual',m:'Masculino',f:'Femenino',n:'Neutro',mf:'Masculino/femenino',mfn:'Tres géneros',common:'Común',present:'Presente',imperfect:'Imperfecto',future:'Futuro',aorist:'Aoristo',perfect:'Perfecto',pluperfect:'Pluscuamperfecto','future-perfect':'Futuro perfecto',indicative:'Indicativo',subjunctive:'Subjuntivo',optative:'Optativo',imperative:'Imperativo',infinitive:'Infinitivo',participle:'Participio',gerund:'Gerundio',gerundive:'Gerundivo',supine:'Supino',active:'Activa',middle:'Media',passive:'Pasiva','middle-passive':'Media-pasiva',positive:'Positivo',comparative:'Comparativo',superlative:'Superlativo'});
export const featureLabel=value=>LABELS[value]??value;
const principal=(tense,voice)=>({tense,voice,person:'1',number:'singular',mood:'indicative'});
export function principalPresets(language){
 assert(['la','grc'].includes(language),'Invalid paradigm language');
 const a=[['Presente activo',principal('present','active')],['Perfecto activo',principal('perfect','active')]];
 return copy(language==='la'?[...a,['Presente pasivo',principal('present','passive')],['Perfecto pasivo',principal('perfect','passive')],['Supino',{mood:'supine',case:'accusative'}]]:
 [a[0],['Presente medio-pasivo',principal('present','middle-passive')],['Futuro activo',principal('future','active')],['Futuro medio',principal('future','middle')],['Aoristo activo',principal('aorist','active')],['Aoristo medio',principal('aorist','middle')],a[1],['Perfecto medio-pasivo',principal('perfect','middle-passive')],['Aoristo pasivo',principal('aorist','passive')]]);
}
export function normalizeParadigmDraft(record,rows){
 assert(record?.field==='paradigm'&&Array.isArray(rows),'Paradigm record and explicit forms required');
 const forms=rows.map(r=>({surface:r.surface.trim().normalize('NFC'),features:Object.fromEntries(Object.entries(r.features).filter(([,v])=>v!==''))}));
 return normalizeTypedValue(record,{forms});
}
export async function readOriginalParadigmPage(paradigms,record,{offset=0,limit=30}={}){
 assert(record?.field==='paradigm'&&Number.isInteger(offset)&&offset>=0&&Number.isInteger(limit)&&limit>=1&&limit<=100,'Invalid original paradigm page');
 const target=pinnedCandidateIdentity(record.targetId);
 if(!target||target.language!==record.language||record.kind!=='lemma')return {status:'no-original-identity',rows:[],total:0,nextOffset:null};
 const method=target.language==='la'?'latin':'greek';
 assert(typeof paradigms?.[method]==='function','Local native paradigm API required');
 const p=await paradigms[method](target.sourceId,...(method==='greek'?[{offset,limit}]:[]));
 if(p?.status==='unavailable')return {status:'unavailable',rows:[],total:0,nextOffset:null,error:String(p.error??'')};
 assert(p?.source===target.source&&String(p.sourceId)===target.sourceId,'Original paradigm identity mismatch');
 if(['not-found','no-readings'].includes(p.status))return {status:p.status,rows:[],total:0,nextOffset:null,source:target.source};
 assert(p.status==='ok'&&Number.isSafeInteger(p.total)&&p.total>=0&&p.total<=100000&&Array.isArray(p.readings),'Invalid native paradigm');
 const next=offset+limit<p.total?offset+limit:null;
 if(method==='latin')assert(p.readings.length===p.total,'Incomplete Latin paradigm');
 else assert(p.offset===offset&&p.readings.length===Math.min(limit,Math.max(0,p.total-offset))&&p.nextOffset===next,'Incomplete Greek paradigm page');
 const raw=method==='latin'?p.readings.slice(offset,offset+limit):p.readings;
 const rows=raw.map(r=>{
  assert(typeof r.surface==='string'&&r.surface.length>0&&r.surface.length<=500,'Invalid original form');
  return {surface:r.surface,raw:typeof r.raw==='string'?r.raw:null,sourceTag:typeof r.sourceTag==='string'?r.sourceTag:null,
   sourceTagId:r.sourceTagId??null,sourceLocation:copy(r.sourceLocation??null),dialects:copy(r.dialects??[])};
 });
 return {status:'ok',source:target.source,sourceId:target.sourceId,total:p.total,offset,nextOffset:next,rows,selected:null,certified:false,evidence:method==='latin'?'engine-generated':'engine-record'};
}
export function mountTeacherParadigmFields(host,{record,initial=null,paradigms=null,document:doc=host?.ownerDocument??globalThis.document}={}){
 assert(host?.replaceChildren&&doc?.createElement&&record?.field==='paradigm','Paradigm editor host required');validateTypedRecord(record);
 const options=paradigmFeatureOptions(record.language),presets=principalPresets(record.language),items=[];
 const el=(tag,text,className)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;if(className)n.className=className;return n;};
 const btn=(label,action,id)=>{const b=el('button',label);b.type='button';b.dataset.action=id;b.addEventListener('click',action);return b;};
 const select=(label,values,current='')=>{const l=el('label',label),n=el('select');for(const [v,t] of values){const o=el('option',t);o.value=v;n.append(o);}n.value=current;l.append(n);return [l,n];};
 const root=el('section',undefined,'lc-paradigm-editor'),list=el('div',undefined,'lc-paradigm-forms'),status=el('small');status.setAttribute('aria-live','polite');
 const add=btn('Añadir forma',()=>{appendRow();items.at(-1)?.surface.focus();},'add-paradigm-form');
 root.append(el('h3','Formas propias'),el('small','Añade las variantes que quieras conservar. Los rasgos no generan ninguna forma.'),list,add,status);
 function renumber(){
  items.forEach((item,i)=>{const n=i+1;item.title.textContent='Forma '+n;item.surface.setAttribute('aria-label','Forma '+n);
   for(const [field,input] of Object.entries(item.fields))input.setAttribute('aria-label',FEATURE_LABELS[field]+' '+n);
   item.preset.setAttribute('aria-label','Rasgos predefinidos '+n);});
  add.disabled=items.length>=256;status.textContent=items.length+' formas propias';
 }
 function appendRow(row={surface:'',features:{}}){
  assert(items.length<256,'Maximum 256 teacher forms');
  const box=el('section',undefined,'lc-paradigm-row'),bar=el('div',undefined,'lc-paradigm-row-head'),title=el('strong'),surface=el('input');surface.value=row.surface;surface.maxLength=256;surface.lang=record.language==='la'?'la':'el';if(record.language==='la')surface.className='lc-latin';
  const details=el('details'),summary=el('summary','Rasgos morfológicos'),grid=el('div',undefined,'lc-fields');
  const [pl,preset]=select('Rasgos predefinidos',[['','Personalizados'],...presets.map(([label],i)=>[String(i),label])]);
  const fields={};for(const [field,values] of Object.entries(options)){
   const [label,input]=select(FEATURE_LABELS[field],[['','—'],...values.map(v=>[v,featureLabel(v)])],row.features[field]??'');
   fields[field]=input;input.addEventListener('change',()=>{preset.value='';updateSummary();});grid.append(label);
  }
  function updateSummary(){summary.textContent=Object.values(fields).map(n=>n.value).filter(Boolean).map(featureLabel).join(' · ')||'Rasgos morfológicos';}
  preset.addEventListener('change',()=>{if(preset.value!==''){const f=presets[Number(preset.value)][1];for(const [k,n] of Object.entries(fields))n.value=f[k]??'';}updateSummary();});
  const item={box,title,surface,fields,preset};
  const remove=btn('Quitar',()=>{const i=items.indexOf(item);if(i>=0){items.splice(i,1);box.remove();renumber();}},'remove-paradigm-form');
  bar.append(title,remove);details.append(summary,pl,grid);details.open=!row.surface;box.append(bar,surface,details);items.push(item);list.append(box);updateSummary();renumber();
 }
 const original=initial===null?[]:normalizeTypedValue(record,initial).forms;
 for(const r of original)appendRow(r);if(!items.length)appendRow();
 if(paradigms&&pinnedCandidateIdentity(record.targetId)?.language===record.language){
  const area=el('details',undefined,'lc-paradigm-source'),summary=el('summary','Comparar con el motor original'),source=el('div',undefined,'lc-panel');
  let ticket=0,page=0,loading=false;
  async function load(offset){
   if(loading||!root.isConnected)return;loading=true;const n=++ticket;
   source.replaceChildren(el('small','Consultando motor local…'));
   try{
    const p=await readOriginalParadigmPage(paradigms,record,{offset,limit:30});if(n!==ticket||!root.isConnected)return;
    page=offset;source.replaceChildren(el('small',p.source??'Motor local'),el('small',p.status==='ok'?p.total+' registros originales · sólo lectura':p.error??p.status));
    if(p.status==='ok'){
     for(const r of p.rows){const line=el('div',undefined,'lc-source-form'),surface=el('span',r.surface,record.language==='la'?'lc-latin':'lc-roman');surface.lang=record.language==='la'?'la':'el';
      line.append(surface,el('small',[r.raw??r.sourceTag??'Etiqueta original '+(r.sourceTagId??'—'),...r.dialects].filter(Boolean).join(' · ')));source.append(line);}
     const nav=el('div',undefined,'lc-page'),prev=btn('Anterior',()=>void load(Math.max(0,page-30)),'previous-source-forms'),next=btn('Siguiente',()=>void load(p.nextOffset),'next-source-forms');
     prev.disabled=page===0;next.disabled=p.nextOffset===null;nav.append(prev,next);source.append(nav);
    }
   }catch(error){if(n===ticket&&root.isConnected)source.replaceChildren(el('small','No disponible: '+String(error?.message??error)));}
   finally{loading=false;}
  }
  area.append(summary,source);let opened=false;area.addEventListener('toggle',()=>{if(area.open&&!opened){opened=true;void load(0);}});root.append(area);
 }
 host.append(root);
 return Object.freeze({element:root,value:()=>normalizeParadigmDraft(record,items.map(r=>({surface:r.surface.value,features:Object.fromEntries(Object.entries(r.fields).map(([k,n])=>[k,n.value]))})))});
}
