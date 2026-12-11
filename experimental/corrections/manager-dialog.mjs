// Optional compact native dialog. Explicitly mount in an experimental host.
// All strings inserted as text; no HTML interpolation or online calls.
import {managerRows,filterManagerRows,displayCorrectionValue,fieldLabels,localeLabels,stateLabels,grammarLabels,targetKey} from './manager-model.mjs';
import {validLexicalParent} from './teacher-schema.mjs';
import {mountTeacherParadigmFields} from './paradigm-editor.mjs';
const uuidFields=['noun','adjective','verb','adverb','pronoun','preposition','conjunction','particle','interjection','numeral','proper-name','phrase','other'];
const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
const targetOf=r=>({language:r.language,kind:r.kind,targetId:r.targetId});
const plainText=v=>typeof v==='string'?v:'';
export function createCorrectionManagerDialog(editor,{document:doc=globalThis.document,targets=[],paradigms=null,onChange=()=>{}}={}){
 assert(doc?.createElement&&doc.body&&['inspect','history','edit','restoreEvent','createEntry','createSense'].every(k=>typeof editor?.[k]==='function')&&Array.isArray(targets)&&typeof onChange==='function','Teacher correction editor and DOM required');
 const el=(tag,text,className)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;if(className)n.className=className;return n;};
 const button=(label,action,id)=>{const b=el('button',label);b.type='button';if(id)b.dataset.action=id;b.addEventListener('click',()=>{if(!busy&&!disposed)void action();});return b;};
 const option=(value,label)=>{const o=el('option',label);o.value=value;return o;};
 const select=(label,items)=>{const l=el('label',label),n=el('select');n.append(...items.map(([v,t])=>option(v,t)));l.append(n);return [l,n];};
 const input=(label,{type='text',max=4096,initial='',textarea=false}={})=>{
  const l=el('label',label),n=el(textarea?'textarea':'input');if(!textarea)n.type=type;
  n.maxLength=max;n.value=initial;if(textarea)n.rows=2;l.append(n);return [l,n];
 };
 const scope=()=>{const l=el('label',undefined,'lc-scope'),c=el('input');c.type='checkbox';l.append(c,doc.createTextNode(' Aplicar al léxico común'));return [l,c];};
 const d=el('dialog',undefined,'lc-corrections');
 d.setAttribute('aria-label','Correcciones docentes');d.dataset.correctionManager='1';
 const header=el('header'),title=el('h2','Correcciones docentes'),close=button('Cerrar',()=>hide(),'close');
 header.append(title,close);
 const status=el('p',undefined,'lc-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const body=el('div',undefined,'lc-body'),footer=el('footer'),back=button('Volver',()=>refresh(),'back');
 footer.append(back);d.append(header,status,body,footer);doc.body.append(d);
 let busy=false,disposed=false,serial=0,view=null,model=null,filters={query:'',language:'all',state:'all',locale:'all',offset:0,limit:40};
 let mode='list';
 function setStatus(s){status.textContent=s;}
 function hide(){if(!busy&&d.open){serial++;d.close();}}
 d.addEventListener('cancel',e=>{if(busy)e.preventDefault();else serial++;});
 function heading(label,language){
  const h=el('span',undefined,'lc-lemma');h.lang=language==='la'?'la':'el';
  // Keep parenthetical grammatical metadata roman, not part of the Latin head.
  if(language==='la'){
   for(const chunk of label.split(/(\([^)]*\))/u).filter(Boolean)){
    const span=el('span',chunk,chunk.startsWith('(')?'lc-roman':'lc-latin');h.append(span);
   }
  }else h.textContent=label;
  return h;
 }
 function setBusy(on){
  busy=on;d.setAttribute('aria-busy',String(on));
  for(const n of d.querySelectorAll('button,input,textarea,select')){
   if(on){n.dataset.wasDisabled=String(n.disabled);n.disabled=true;}
   else if(Object.hasOwn(n.dataset,'wasDisabled')){n.disabled=n.dataset.wasDisabled==='true';delete n.dataset.wasDisabled;}
  }
 }
 function updateScopes(box,buttons){
  const update=()=>{for(const b of buttons)b.disabled=!box.checked||busy;};box.addEventListener('change',update);update();
 }
 function recordLabel(r){return model?.rows.find(x=>x.projection.key===r.key)?.label??r.record.targetId;}
 function panel(titleText){const p=el('section',undefined,'lc-panel');p.append(el('h3',titleText));return p;}
 async function save(work){
  if(busy||disposed)return;setBusy(true);setStatus('Guardando…');
  let result;
  try{result=await work();}
  catch(error){setStatus('No se ha guardado. '+String(error?.message??error)+'. Actualiza si ha cambiado la corrección.');setBusy(false);return;}
  try{
   const next=await editor.inspect();view=next;model=managerRows(view,targets);
   serial++;setBusy(false);list();setStatus('Guardado. El historial se conserva.');
  }catch(error){setBusy(false);setStatus('Guardado; no se ha podido actualizar la vista. '+String(error?.message??error));}
  const ticket=serial;
  try{await onChange(result);}catch{if(ticket===serial&&!busy)setStatus('Guardado; el anfitrión debe actualizar su índice.');}
 }
 function list(){
  mode='list';back.hidden=true;body.replaceChildren();
  const toolbar=el('div',undefined,'lc-toolbar');
  const [ql,q]=input('Buscar',{type:'search',max:500,initial:filters.query});
  const [ll,l]=select('Lengua',[['all','Todas'],['la','Latín'],['grc','Griego']]);
  const [sl,s]=select('Estado',[['all','Todos'],['conflict','Conflictos'],['active','Guardadas'],['deleted','Restablecidas']]);
  const [vl,v]=select('Idioma',[['all','Todos'],['es','Castellano'],['ca-valencia','Valenciano'],['common','Común']]);
  l.value=filters.language;s.value=filters.state;v.value=filters.locale;
  const newEntry=button('Nueva entrada',()=>entryForm(),'new-entry'),reload=button('Actualizar',()=>refresh(),'refresh');
  toolbar.append(ql,ll,sl,vl,newEntry,reload);
  const count=el('p',undefined,'lc-count'),rows=el('div',undefined,'lc-records'),nav=el('div',undefined,'lc-page');
  const prev=button('Anterior',()=>{filters.offset=Math.max(0,filters.offset-filters.limit);paint();},'previous-page');
  const next=button('Siguiente',()=>{filters.offset+=filters.limit;paint();},'next-page');
  nav.append(prev,next);body.append(toolbar,count,rows,nav);
  function paint(){
   const page=filterManagerRows(model.rows,filters);filters.offset=page.offset;
   count.textContent=model.counts.total+' registros · '+model.counts.conflict+' conflictos · '+page.total+' resultados';
   rows.replaceChildren();
   for(const x of page.rows){
    const p=x.projection,r=p.record,b=button('',()=>detail(p),'record');
    b.className='lc-record';b.dataset.recordKey=p.key;b.append(heading(x.label,r.language),el('small',x.field+' · '+x.locale+' · '+x.state),el('span',x.summary,'lc-summary'));
    if(p.state==='conflict')b.dataset.conflict='true';rows.append(b);
   }
   if(!page.total)rows.append(el('p','Sin correcciones para estos filtros.'));
   prev.disabled=!page.hasPrevious;next.disabled=!page.hasNext;nav.hidden=!page.hasPrevious&&!page.hasNext;
  }
  q.addEventListener('input',()=>{filters.query=q.value;filters.offset=0;paint();});
  for(const [n,k] of [[l,'language'],[s,'state'],[v,'locale']])n.addEventListener('change',()=>{filters[k]=n.value;filters.offset=0;paint();});
  paint();
 }
 async function refresh(){
  if(disposed||busy)return false;
  const ticket=++serial;setBusy(true);setStatus('Actualizando…');
  try{
   const next=await editor.inspect();if(disposed||ticket!==serial)return false;
   view=next;model=managerRows(view,targets);setBusy(false);list();setStatus('');return true;
  }catch(error){if(ticket===serial)setStatus('No se ha podido leer el léxico. '+String(error?.message??error));return false;}
  finally{if(busy)setBusy(false);}
 }
 async function detail(p){
  const ticket=++serial;mode='detail';body.replaceChildren();back.hidden=false;
  const record=p.record,head=el('h3');head.append(heading(recordLabel(p),record.language));
  const meta=el('p',(fieldLabels[record.field]??record.field)+' · '+(localeLabels[record.locale]??'Común')+' · '+(stateLabels[p.state]??p.state),'lc-meta');
  const identity=el('details'),identityTitle=el('summary','Identidad original');identity.append(identityTitle,el('code',record.targetId));
  body.append(head,meta,identity);
  const [scopeLabel,scopeCheck]=scope(),actions=[];
  const apply=(operation,value)=>save(()=>editor.edit({record,operation,...(operation==='set'?{value}:{}),expectedHeads:p.heads,resolveConflict:p.state==='conflict',approveGeneralScope:scopeCheck.checked}));
  if(p.state==='conflict'){
   const choices=panel('Resolver conflicto');
   for(const a of p.alternatives){
    const row=el('div',undefined,'lc-alternative'),b=button('Elegir',()=>apply(a.operation,a.value),'choose-alternative');
    row.append(el('span',displayCorrectionValue(record.field,a.value)),b);actions.push(b);choices.append(row);
   }
   body.append(choices);
  }else if(p.state==='active')body.append(el('p',displayCorrectionValue(record.field,p.value),'lc-current'));
  if(['citation','translation'].includes(record.field)){
   const [label,edit]=input('Nuevo valor',{textarea:true,initial:p.state==='active'?plainText(p.value):''});
   const b=button('Guardar valor',()=>apply('set',edit.value.trim()),'save-value');actions.push(b);body.append(label,b);
  }
  if(record.field==='paradigm'){
   const fields=mountTeacherParadigmFields(body,{record,initial:p.state==='active'?p.value:null,paradigms,document:doc});
   const b=button('Guardar paradigma',()=>save(()=>editor.edit({record,operation:'set',value:fields.value(),expectedHeads:p.heads,resolveConflict:p.state==='conflict',approveGeneralScope:scopeCheck.checked})),'save-paradigm');
   actions.push(b);body.append(b);
  }else if(['lemma','name','teacher-entry'].includes(record.kind)&&validLexicalParent(record)){
   const open=button('Editar paradigma',()=>openRegisteredField(targetOf(record),'paradigm',null),'edit-paradigm');
   body.append(open);
  }
  if(p.state!=='deleted'&&p.state!=='absent'){
   const reset=button('Restablecer original',()=>apply('delete'),'reset');actions.push(reset);body.append(reset);
  }
  if(validLexicalParent(record)){
   const more=button('Nueva acepción',()=>senseForm(targetOf(record),recordLabel(p)),'new-sense');body.append(more);
  }
  body.append(scopeLabel);
  const history=panel('Historial');body.append(history);
  updateScopes(scopeCheck,actions);
  try{
   const events=await editor.history(record);if(disposed||ticket!==serial)return;
   for(const e of [...events].reverse()){
    const item=el('div',undefined,'lc-history-row'),when=e.origin.app==='migration'&&e.at==='1970-01-01T00:00:00.000Z'?'Fecha no registrada':e.at.replace('T',' ').replace(/\.\d{3}Z$/u,' UTC');
    item.append(el('small',e.origin.app+' · '+when+(p.heads.includes(e.id)?' · vigente':'')),el('span',displayCorrectionValue(record.field,e.value)));
    const restore=button('Recuperar',()=>save(()=>editor.restoreEvent({record,eventId:e.id,expectedHeads:p.heads,resolveConflict:p.state==='conflict',approveGeneralScope:scopeCheck.checked})),'restore-event');
    restore.dataset.eventId=e.id;actions.push(restore);item.append(restore);history.append(item);
   }
   if(!events.length)history.append(el('small','Sin modificaciones anteriores.'));
   updateScopes(scopeCheck,actions);
  }catch(error){if(ticket===serial)history.append(el('p','Historial no disponible: '+String(error?.message??error)));}
 }
 function translations(es,va){return Object.fromEntries([['es',es.value.trim()],['ca-valencia',va.value.trim()]].filter(([,v])=>v));}
 function entryForm(){
  serial++;mode='entry';body.replaceChildren();back.hidden=false;body.append(el('h3','Nueva entrada propia'));
  const [langLabel,lang]=select('Lengua',[['la','Latín'],['grc','Griego']]),[lemmaLabel,lemma]=input('Lema',{max:256});
  const [typeLabel,type]=select('Tipo',[['word','Palabra'],['phrase','Locución'],['name','Nombre propio']]);
  const [posLabel,pos]=select('Clase',uuidFields.map(k=>[k,grammarLabels[k]??k]));
  const [gLabel,g]=select('Género',[['','—'],['m','m.'],['f','f.'],['n','n.'],['mf','m./f.'],['mfn','m./f./n.'],['common','común']]);
  const [numLabel,num]=select('Número',[['','—'],['singular','Singular'],['plural','Plural'],['dual','Dual']]);
  const [citLabel,cit]=input('Enunciado (opcional)'),[esLabel,es]=input('Castellano',{textarea:true}),[vaLabel,va]=input('Valenciano',{textarea:true});
  const [scopeLabel,scopeCheck]=scope();
  const submit=button('Crear entrada',()=>save(()=>editor.createEntry({language:lang.value,definition:{lemma:lemma.value.trim().normalize('NFC'),entryType:type.value,partOfSpeech:pos.value,gender:g.value||null,number:num.value||null},...(cit.value.trim()?{citation:cit.value.trim()}:{}),translations:translations(es,va),approveGeneralScope:scopeCheck.checked})),'create-entry');
  type.addEventListener('change',()=>{if(type.value==='name')pos.value='proper-name';else if(type.value==='phrase')pos.value='phrase';});
  const grid=el('div',undefined,'lc-fields');grid.append(langLabel,typeLabel,posLabel,gLabel,numLabel);
  body.append(grid,lemmaLabel,citLabel,esLabel,vaLabel,scopeLabel,submit);updateScopes(scopeCheck,[submit]);
 }
 function senseForm(parent,name){
  serial++;mode='sense';body.replaceChildren();back.hidden=false;body.append(el('h3','Nueva acepción propia'),heading(name,parent.language));
  const [labelField,label]=input('Rótulo (opcional)',{max:160}),[esLabel,es]=input('Castellano',{textarea:true}),[vaLabel,va]=input('Valenciano',{textarea:true}),[scopeLabel,scopeCheck]=scope();
  const submit=button('Crear acepción',()=>save(()=>editor.createSense({parent,label:label.value.trim()||null,translations:translations(es,va),approveGeneralScope:scopeCheck.checked})),'create-sense');
  body.append(labelField,esLabel,vaLabel,scopeLabel,submit);updateScopes(scopeCheck,[submit]);
 }
 async function show(){
  assert(!disposed,'Disposed correction manager');if(busy)return false;
  if(!d.open)d.showModal();return refresh();
 }
 async function openRegisteredField(target,field,locale){
  const r={...targetOf(target),field,locale},k=JSON.stringify([r.language,r.kind,r.targetId,r.field,r.locale]);
  const existing=view.corrections.find(p=>p.key===k);
  // No synthetic source identity is created. The editor verifies the target again.
  const own=view.entries.find(t=>targetKey(t)===targetKey(r)),sense=view.senses.find(t=>targetKey(t)===targetKey(r));
  const label=targets.find(t=>targetKey(t)===targetKey(r))?.headword??own?.definition?.value?.lemma??sense?.definition?.value?.label;
  if(!existing&&!label&&!view.entries.some(t=>targetKey(t)===targetKey(r))&&!view.senses.some(t=>targetKey(t)===targetKey(r)))throw Error('Target not registered');
  if(!existing&&label)model.rows.push({projection:{key:k},label});
  await detail(existing??{key:k,record:r,state:'absent',heads:[],alternatives:[]});return true;
 }
 async function showTarget(target,{field='translation',locale=field==='translation'?'es':null}={}){
  assert(target&&typeof target.targetId==='string'&&['citation','translation','paradigm'].includes(field)&&['es','ca-valencia',null].includes(locale)&&(field==='translation')===(locale!==null),'Explicit target field required');
  if(field==='paradigm')assert(['lemma','name','teacher-entry'].includes(target.kind)&&validLexicalParent(target),'Paradigm belongs to a lexical entry');
  if(!await show())return false;
  return openRegisteredField(target,field,locale);
 }
 return Object.freeze({element:d,show,showTarget,refresh,close:hide,dispose(){assert(!busy,'Correction operation in progress');disposed=true;serial++;d.remove();}});
}
