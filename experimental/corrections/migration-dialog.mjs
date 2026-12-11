// Optional compact native dialog for local-only legacy migration.
// Explicit host mount; no network, no background migration, no raw HTML.
import {displayCorrectionValue,fieldLabels,localeLabels,stateLabels} from './manager-model.mjs';
const APP_LABELS=Object.freeze({lexicon:'Lexicon Classicum',generador:'GeneradorExamenes',notebook:'Cuadernos de Scrinium',examinator:'Examinator'});
const STATUS=Object.freeze({'proposed':'Disponible','already-imported':'Ya importada','review-required':'Pendiente de revisar'});
const REASONS=Object.freeze({
 'unresolved-identity':'Identidad sin verificar','empty-or-invalid-value':'Valor vacío o no válido',
 'fingerprint-not-verified':'Huella de origen sin verificar','eulexis-private-package-required':'Falta el paquete local de Eulexis',
 'eulexis-not-direct':'Descomposición de preverbios, no lema confirmado','eulexis-unknown-source-id':'Identificador de origen no localizado',
 'eulexis-source-head-mismatch':'Grafía original distinta','saved-head-may-be-generated-not-an-explicit-citation-correction':'Enunciado posiblemente automático',
 'dictionary-sense-needs-local-verification':'Acepción pendiente de cotejo local',
 'document-or-curriculum-identity-not-general':'Registro contextual o curricular: no se incorpora al léxico común',
 'unknown-legacy-identity':'Identidad antigua desconocida','malformed-record':'Registro no válido',
 'unknown-field-not-migrated':'Campo no migrable','duplicate-legacy-spelling-retained':'Grafía antigua duplicada: requiere revisión',
 'no-verified-local-target-retained':'Sin candidato local comprobable','explicit-identity-and-general-scope-review':'Selecciona identidad y campos',
 'malformed-preference-retained':'Preferencia no válida: se conserva localmente'
});
const textValue=(field,value)=>field==='legacy-preference'||typeof value==='object'&&value!==null&&!fieldLabels[field]?JSON.stringify(value):displayCorrectionValue(field,value);
const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
const mappingKey=(source,key,rowHash)=>JSON.stringify([source,key,rowHash]);
export function createMigrationReviewDialog(controller,{document:doc=globalThis.document,availableApps=['lexicon'],targets=[],onExport=null,onChange=()=>{}}={}){
 assert(doc?.createElement&&doc.body&&controller?.view&&controller?.capture&&controller?.prepare&&controller?.simulate&&controller?.apply,'Migration controller and DOM required');
 assert(Array.isArray(availableApps)&&availableApps.length&&new Set(availableApps).size===availableApps.length&&availableApps.every(a=>Object.hasOwn(APP_LABELS,a)),'Explicit available legacy stores required');
 assert((onExport===null||typeof onExport==='function')&&typeof onChange==='function','Invalid local host callback');
 assert(Array.isArray(targets),'Invalid local target registry');
 const names=new Map(targets.filter(t=>typeof t.targetId==='string'&&typeof t.headword==='string').map(t=>[t.targetId,t.headword]));
 const el=(tag,text,className)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;if(className)n.className=className;return n;};
 const d=el('dialog',undefined,'lc-corrections lc-migration');d.setAttribute('aria-label','Migrar correcciones docentes');d.dataset.migrationReview='1';
 const header=el('header'),body=el('div',undefined,'lc-body'),footer=el('footer'),status=el('p',undefined,'lc-status');
 status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 let busy=false,disposed=false,page=0,filter='all',query='',lastStage='source';
 function say(s){status.textContent=s;}
 function btn(label,action,name){const b=el('button',label);b.type='button';b.dataset.action=name;b.addEventListener('click',()=>{if(!busy&&!disposed)void perform(action);});return b;}
 function check(label,value=false){const l=el('label',undefined,'lc-scope'),c=el('input');c.type='checkbox';c.checked=value;l.append(c,doc.createTextNode(' '+label));return [l,c];}
 function choice(value,label){const n=el('option',label);n.value=value;return n;}
 function setBusy(on){busy=on;d.setAttribute('aria-busy',String(on));for(const n of d.querySelectorAll('button,input,textarea,select'))if(on){n.dataset.wasDisabled=String(n.disabled);n.disabled=true;}else if(Object.hasOwn(n.dataset,'wasDisabled')){n.disabled=n.dataset.wasDisabled==='true';delete n.dataset.wasDisabled;}}
 async function perform(action){
  if(busy||disposed)return;setBusy(true);say('');
  let message='';
  try{const result=await action();if(typeof result==='string')message=result;setBusy(false);render();say(message);}
  catch(e){setBusy(false);render();say('No se ha completado. '+String(e?.message??e));}
 }
 const close=btn('Cerrar',()=>{if(d.open)d.close();},'close');header.append(el('h2','Migrar correcciones'),close);
 d.append(header,status,body,footer);doc.body.append(d);
 d.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
 function addExport(){
  const b=btn('Guardar copia antigua',async()=>{
   const raw=controller.exportSnapshot();
   if(onExport)await onExport(raw);
   else{
    const url=URL.createObjectURL(new Blob([raw],{type:'application/json'})),a=el('a');
    a.href=url;a.download='lexicon-correcciones-antiguas.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
   }
   return 'Copia local preparada. Los registros antiguos no se han modificado.';
  },'export');footer.append(b);
 }
 function summary(p){return el('p',p.summary.rows+' campos · '+p.summary.proposed+' disponibles · '+p.summary.reviewRequired+' pendientes · '+p.summary.alreadyImported+' ya importados','lc-count');}
 function listPage(rows,paint,{allowFilter=true}={}){
  const toolbar=el('div',undefined,'lc-toolbar'),search=el('input');search.type='search';search.placeholder='Buscar';search.setAttribute('aria-label','Buscar en la revisión');search.value=query;search.maxLength=300;
  const sel=el('select');sel.setAttribute('aria-label','Estado');sel.append(...[['all','Todos'],['proposed','Disponibles'],['review-required','Pendientes'],['already-imported','Ya importados']].map(([v,l])=>choice(v,l)));sel.value=filter;
  const count=el('small'),list=el('div',undefined,'lc-records'),nav=el('div',undefined,'lc-page');
  const prev=btn('Anterior',()=>{page=Math.max(0,page-1);},'previous-page'),next=btn('Siguiente',()=>{page++;},'next-page');nav.append(prev,next);
  toolbar.append(search);if(allowFilter)toolbar.append(sel);body.append(toolbar,count,list,nav);
  const filtered=()=>{
   const q=query.trim().normalize('NFC').toLowerCase();
   return rows.filter(r=>(!allowFilter||filter==='all'||r.status===filter)&&(!q||[r.key,r.review?.lemma,textValue(r.field,r.value),APP_LABELS[r.source]].join(' ').normalize('NFC').toLowerCase().includes(q)));
  };
  function update(){
   const found=filtered();page=Math.min(page,Math.max(0,Math.ceil(found.length/20)-1));const current=found.slice(page*20,page*20+20);
   list.replaceChildren();count.textContent=found.length+' resultados · página '+(page+1)+' de '+Math.max(1,Math.ceil(found.length/20));
   prev.disabled=page===0;next.disabled=(page+1)*20>=found.length;nav.hidden=prev.disabled&&next.disabled;
   paint(list,current);
   if(!found.length)list.append(el('p','Sin registros para estos filtros.'));
  }
  search.addEventListener('input',()=>{query=search.value;page=0;update();});sel.addEventListener('change',()=>{filter=sel.value;page=0;update();});
  update();
 }
 function recordCard(r){
  const c=el('section',undefined,'lc-record lc-review-row');c.dataset.rowId=r.rowId;
  const headword=r.review?.lemma??names.get(r.record?.targetId??r.effect?.record?.targetId);
  const title=el('strong',headword??String(r.key).slice(0,120));title.lang=r.language==='la'?'la':r.language==='grc'?'el':'es';if(headword&&r.language==='la')title.className='lc-latin';
  c.append(title,el('small',(APP_LABELS[r.source]??r.source)+' · '+(fieldLabels[r.field]??r.field)+' · '+(STATUS[r.status]??r.status)));
  const v=textValue(r.field,r.value);if(v)c.append(el('span',v));
  if(r.reason)c.append(el('small',REASONS[r.reason]??r.reason));
  if(r.record){const details=el('details'),s=el('summary','Identidad y campo');details.append(s,el('code',r.record.targetId),el('small',localeLabels[r.record.locale]??'Común'));c.append(details);}
  return c;
 }
 function render(){
  if(disposed)return;const v=controller.view();if(lastStage!==v.stage){lastStage=v.stage;page=0;filter='all';query='';}
  body.replaceChildren();footer.replaceChildren();
  if(v.stage==='source'){
   body.append(el('p','Elige las preferencias que deseas revisar. Se conservarán los registros originales.'));
   const selected=[];
   for(const app of availableApps){const [l,c]=check(APP_LABELS[app]);c.dataset.app=app;selected.push([app,c]);body.append(l);}
   const capture=btn('Leer preferencias',()=>controller.capture(selected.filter(([,c])=>c.checked).map(([a])=>a)),'capture');
   capture.disabled=true;for(const [,c] of selected)c.addEventListener('change',()=>{capture.disabled=!selected.some(([,n])=>n.checked);});footer.append(capture);return;
  }
  addExport();
  if(v.stage==='mapping'){
   body.append(summary(v.original),el('p','Elige únicamente las correspondencias que puedas confirmar.'));
   const current=new Map(v.mappings.map(m=>[mappingKey(m.source,m.key,m.rowHash),m]));
   listPage(v.original.rows,(list,rows)=>{
    for(const r of rows){
     const c=recordCard(r),q=r.review;
     if(r.status==='review-required'&&q?.choices?.length&&q.eligibleFields?.length){
      const chosen=current.get(mappingKey(r.source,r.key,q.rowHash)),sel=el('select');sel.setAttribute('aria-label','Identidad de '+(q.lemma??r.rowId));sel.append(choice('','Sin resolver'));
      q.choices.forEach((a,i)=>sel.append(choice(String(i),(a.headword??a.targetId)+' · '+(a.source??a.kind??'Repertorio')+' · '+(a.sourceId??a.targetId)+(a.homograph?' · homógrafo '+a.homograph:''))));
      if(chosen)sel.value=String(q.choices.findIndex(a=>a.targetId===chosen.targetId));
      const fields=[];for(const f of q.eligibleFields){const [l,n]=check(fieldLabels[f]??f,chosen?.fields.includes(f)??false);fields.push([f,n]);c.append(l);}
      const save=btn('Confirmar correspondencia',()=>{assert(sel.value!==''||chosen,'Selecciona una identidad');controller.setMapping({rowId:r.rowId,targetId:sel.value===''?null:q.choices[Number(sel.value)].targetId,fields:fields.filter(([,n])=>n.checked).map(([f])=>f)});return 'Correspondencia revisada.';},'map');
      c.prepend(sel);c.append(save);if(chosen)c.append(el('small','Correspondencia confirmada: '+chosen.fields.map(f=>fieldLabels[f]).join(', ')));
     }
     list.append(c);
    }
   });
   footer.append(btn('Preparar propuestas',()=>controller.prepare(),'prepare'),btn('Cambiar fuentes',()=>controller.reset(),'reset-sources'));return;
  }
  if(v.stage==='selection'){
   body.append(summary(v.preview),el('p',v.selected.length+' campos seleccionados. Revisa antes de importar.','lc-count'));
   const selected=new Set(v.selected);
   listPage(v.preview.rows,(list,rows)=>{
    const ids=rows.filter(r=>r.status==='proposed').map(r=>r.rowId);
    if(ids.length)list.append(btn('Seleccionar página',()=>controller.selectPage(ids,true),'select-page'),btn('Desmarcar página',()=>controller.selectPage(ids,false),'clear-page'));
    for(const r of rows){const c=recordCard(r);if(r.status==='proposed'){
     const [label,n]=check('Importar este campo',selected.has(r.rowId));n.dataset.selectRow=r.rowId;n.addEventListener('change',()=>void perform(()=>controller.select(r.rowId,n.checked)));c.append(label);
     if(r.existingState&&r.existingState!=='absent')c.append(el('small','Valor actual: '+textValue(r.field,r.existingValue)));
    }list.append(c);}
   });
   const sim=btn('Simular importación',()=>controller.simulate(),'simulate');sim.disabled=v.selected.length===0;
   footer.append(sim,btn('Revisar identidades',()=>controller.reviewMappings(),'review-mappings'),btn('Actualizar propuestas',()=>controller.refreshPlan(),'refresh-plan'));return;
  }
  if(v.stage==='simulation'){
   const s=v.simulation;body.append(el('h3','Resultado previsto'),el('p',s.selectedFields+' campos · '+s.affectedRecords+' registros · '+s.affectedConflicts+' conflictos en la selección'));
   // Only selected fields; limit the DOM while retaining all simulated effects.
   const rows=s.effects.map((e,i)=>({rowId:String(i),key:e.record.targetId,field:e.record.field,language:e.record.language,record:e.record,value:e.after.state==='active'?e.after.value:e.after.alternatives??[],source:e.rows[0].source,status:e.after.state==='conflict'?'review-required':'proposed',effect:e}));
   listPage(rows,(list,items)=>{for(const r of items){const c=recordCard(r),e=r.effect;c.append(el('small','Resultado: '+(stateLabels[e.after.state]??e.after.state)));if(e.after.state==='conflict')for(const a of e.after.alternatives)c.append(el('span',displayCorrectionValue(r.field,a.value)));list.append(c);}}, {allowFilter:false});
   const [label,scope]=check('Aplicar estos campos al léxico común');body.append(label);
   const apply=btn('Importar selección',async()=>{const result=await controller.apply({approveGeneralScope:scope.checked});try{await onChange(result);return 'Importación guardada. Se conserva el historial.';}catch(error){return 'Importación guardada. No se ha actualizado el anfitrión: '+String(error?.message??error);}},'apply');apply.disabled=true;scope.addEventListener('change',()=>{apply.disabled=!scope.checked;});
   footer.append(apply,btn('Volver a selección',()=>controller.backToSelection(),'back-selection'));return;
  }
  if(v.stage==='stale'){
   body.append(el('p','El estado de las correcciones ha cambiado o no se ha podido confirmar la escritura. Revisa de nuevo el resultado antes de importar.'));
   footer.append(btn('Actualizar propuestas',()=>controller.refreshPlan(),'refresh-plan'));return;
  }
  if(v.stage==='complete'){
   body.append(el('h3','Importación guardada'),el('p',v.result.imported+' campos importados · '+v.result.conflicts+' conflictos totales'),el('p','Los registros antiguos siguen disponibles.'));
   footer.append(btn('Nueva revisión',()=>controller.reset(),'reset-sources'));return;
  }
 }
 return Object.freeze({element:d,show(){assert(!disposed,'Disposed migration review');render();if(!d.open)d.showModal();return true;},refresh:render,dispose(){assert(!busy,'Migration operation in progress');disposed=true;d.remove();}});
}
