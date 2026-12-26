import {inherited,editions} from './dictionary-updates.mjs';
import {copyPayload,lexicalUnits,meaningCandidates,stripQuantity,normalizedHead,citationReference,validateLibrary,rememberEntry,toggleFavorite,matchSpans,searchFold} from './reading-tools.mjs';
import {latinEnunciation} from './latin-enunciation.mjs';
const $=id=>document.getElementById(id);
const node=(tag,text,className)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(className)n.className=className;return n;};
const langNames={fr:'Francés',es:'Español',ca:'Valenciano / catalán',en:'Inglés',other:'Otro (manual)'};
function renderForm(container,form){
  container.replaceChildren(node('i',form.latin));
  if(form.meta)container.append(document.createTextNode(' '),node('span',form.meta,'grammar-meta'));
}
export async function writeClipboard(payload){
  // The actual write is invoked synchronously in the click handler's turn.
  // Some WebKit versions reject HTML clipboard writes; retain honest fallback.
  if(navigator.clipboard?.write&&typeof ClipboardItem==='function'){
    try{
      await navigator.clipboard.write([new ClipboardItem({
        'text/html':new Blob([payload.html],{type:'text/html'}),
        'text/plain':new Blob([payload.text],{type:'text/plain'})
      })]);
      return 'rich';
    }catch{}
  }
  if(navigator.clipboard?.writeText){
    try{await navigator.clipboard.writeText(payload.text);return 'plain';}catch{}
  }
  return 'manual';
}
export function createReaderTools({status,openOrdinal,translate,translateOnline,onlineLanguage=()=>false,canTranslate,needsDownload=()=>false,preference,getPageContext,rerender,witnessLatin}){
  let entry=null,ordinal=null,recordCount=0,candidates=[],enunciation=null,witness=null;
  let quantity=preference('quantity')!=='off',format=preference('copy-format')==='original'?'original':'teacher';
  let library,libraryKey;
  function selectEdition(revision=editions.la){
    const key=id=>'magistergaffiot:library:'+id;
    if(libraryKey===key(revision))return;
    libraryKey=key(revision);
    try{library=validateLibrary(inherited(localStorage,'la',revision,key,'library'));}
    catch{library=validateLibrary(null);}
  }
  selectEdition();
  let composer=null,copyRequest=null,copySeq=0,marks=[],activeMark=-1;
  const dialog=$('copy-dialog');
  function persist(){
    try{localStorage.setItem(libraryKey,JSON.stringify(library));}
    catch{status('No se pudo guardar el historial local.');}
    $('favorite').setAttribute('aria-pressed',String(library.favorites.some(x=>x.ordinal===ordinal)));
    $('favorite').textContent=library.favorites.some(x=>x.ordinal===ordinal)?'★':'☆';
    $('favorite').title=library.favorites.some(x=>x.ordinal===ordinal)?'Quitar de favoritos':'Añadir a favoritos';
  }
  function refreshHead(){
    if(!entry)return;
    enunciation=latinEnunciation(entry,{quantity,format,paradigms:witness?.tables??[]});
    renderForm($('entry-enunciation'),enunciation.selected);
    $('copy-format-note').textContent=enunciation.fallback?'Gaffiot · formas conservadas tal como aparecen en la cabecera':enunciation.evidence==='source-corroborated'?'Gaffiot · abreviaturas cotejadas con Collatinus':'Enunciado Gaffiot';
    $('copy-format').value=format;
    $('copy-format-note').hidden=!enunciation.fallback&&!(format==='teacher'&&enunciation.evidence==='source-corroborated');
    $('entry-prev').disabled=ordinal<=0;
    $('entry-next').disabled=ordinal>=recordCount-1;
    persist();
    if(format==='teacher'&&enunciation.needsWitness&&witnessLatin&&!witness){
      const request={};witness=request;
      witnessLatin(normalizedHead(entry,false)).then(tables=>{
        if(witness!==request)return;
        request.tables=tables;refreshHead();
      }).catch(()=>{if(witness===request)request.tables=[];});
    }
  }
  function setEntry(row,index,count,{remember=true}={}){
    const changed=ordinal!==index||entry!==row;
    entry=row;ordinal=index;recordCount=count;
    if(changed){
      witness=null;
      candidates=meaningCandidates(row);
      if(remember)library=rememberEntry(library,{ordinal:index,head:row.latin_raw});
    }
    refreshHead();
  }
  function selectedForm(){return enunciation?.selected;}
  function referenceForCurrent(){
    const {index,count}=getPageContext();
    return citationReference(normalizedHead(entry,true),index,ordinal,count);
  }
  function announceCopy(result,local=false){
    const msg=result==='rich'?'Copiado con cursivas.':result==='plain'?'Copiado como texto plano (el navegador no admite el formato enriquecido).':'Selecciona y copia el texto mostrado.';
    if(local)$('copy-status').textContent=msg;else status(msg);
  }
  async function copyHead(){
    const form=selectedForm();if(!form)return;
    const snapshot=ordinal,payload=copyPayload(form);
    const result=await writeClipboard(payload);
    if(snapshot!==ordinal)return;
    if(result!=='rich'){
      showComposer({form,items:[],units:lexicalUnits(entry.latin_raw),headOnly:true});
      $('copy-status').textContent=result==='plain'?'Copiado sin formato. Puedes seleccionar la vista previa con cursivas.':'Selecciona la vista previa con cursivas y usa el menú Copiar.';
    }else announceCopy(result);
  }
  function chosenFrench(){
    if(!composer)return [];
    return [...$('copy-meanings').querySelectorAll('input:checked')].map(n=>composer.items[Number(n.value)]?.text).filter(Boolean);
  }
  function setMeaning(text){$('copy-meaning').value=text;updatePreview();}
  function updatePreview(){
    if(!composer)return;
    const language=$('copy-language').value;
    const meaning=composer.headOnly?'':$('copy-meaning').value.trim();
    const payload=composer.fixedPayload??copyPayload(composer.form,{meaning,units:composer.units,reference:composer.reference??'',language});
    $('copy-preview').value=payload.text;
    const rich=$('copy-rich-preview');
    if(payload.parts){
      const {latin,meta,quoted,reference,language}=payload.parts;
      renderForm(rich,{latin,meta});
      if(quoted){const span=node('span',quoted);if(['fr','es','ca','en'].includes(language))span.lang=language;rich.append(document.createTextNode(': '),span);}
      if(reference)rich.append(document.createTextNode(' — '+reference));
    }else rich.textContent=payload.text;
    $('copy-confirm').disabled=!!copyRequest||(!composer.headOnly&&!meaning&&!composer.allowEmpty);
    $('copy-translate').hidden=composer.headOnly||language==='fr'||language==='other';
    $('copy-translate').disabled=!!copyRequest||!canTranslate(language)||!chosenFrench().length;
    $('copy-online').hidden=composer.headOnly||!onlineLanguage(language);
    $('copy-online').disabled=!!copyRequest||!chosenFrench().length;
    $('copy-translate').textContent=needsDownload(language)?'Descargar motor local':'Sin conexión';
    $('copy-language').disabled=!!copyRequest;
    $('copy-meaning').readOnly=!!copyRequest;
    for(const input of $('copy-meanings').querySelectorAll('input'))input.disabled=!!copyRequest;
    return payload;
  }
  function cancelCopyTranslation(){
    ++copySeq;copyRequest?.abort();copyRequest=null;
  }
  function setLanguage(){
    cancelCopyTranslation();
    const language=$('copy-language').value;
    preference('copy-language',language);
    $('copy-meaning').value=language==='fr'?chosenFrench().join('; '):'';
    $('copy-status').textContent=language==='fr'?'':language==='other'?'Escribe o pega el significado en el idioma deseado.':onlineLanguage(language)?'En línea envía la selección francesa a Apertium.':canTranslate(language)?'':'Traducción no disponible para este idioma; puedes escribirla o pegarla.';
    updatePreview();
  }
  function selectedChanged(){
    cancelCopyTranslation();
    if($('copy-language').value==='fr')setMeaning(chosenFrench().join('; '));
    else{$('copy-meaning').value='';$('copy-status').textContent='Selección modificada. Traduce de nuevo o escribe el significado.';updatePreview();}
  }
  function showComposer({form,items,units,reference='',headOnly=false,allowEmpty=false,fixedPayload=null}){
    cancelCopyTranslation();
    composer={form,items,units,reference,headOnly,allowEmpty,fixedPayload};
    renderForm($('copy-heading'),form);
    $('copy-title').textContent=fixedPayload?'Copiar referencia':headOnly?'Copiar enunciado':reference?'Copiar ejemplo':'Enunciado + significado';
    $('copy-language-wrap').hidden=headOnly;
    $('copy-meanings').replaceChildren();
    $('copy-filter').value='';$('copy-filter').hidden=headOnly||items.length<=8;
    $('copy-meanings-wrap').hidden=headOnly||!items.length;
    $('copy-meaning-wrap').hidden=headOnly;
    // The user explicitly selects the intended meaning. Select the first
    // candidate definition by default, not all the article's citations.
    const first=Math.max(0,items.findIndex(x=>x.kind==='definition'));
    items.forEach((item,i)=>{
      const label=node('label',undefined,'meaning-option');
      const check=node('input');check.type='checkbox';check.value=String(i);check.checked=i===first;
      const body=node('span');
      if(item.label||item.kind==='gloss')body.append(node('small',[item.label,item.kind==='gloss'?'Ejemplo':''].filter(Boolean).join(' · ')));
      body.append(node('span',item.text));
      label.append(check,body);check.addEventListener('change',selectedChanged);$('copy-meanings').append(label);
    });
    const preferred=preference('copy-language')??'fr';
    $('copy-language').value=Object.hasOwn(langNames,preferred)?preferred:'fr';
    if(headOnly){$('copy-meaning').value='';$('copy-status').textContent='';updatePreview();}
    else setLanguage();
    if(!dialog.open)dialog.showModal();
  }
  function showMeaning(){
    if(!entry||!selectedForm())return;
    showComposer({form:selectedForm(),items:candidates,units:lexicalUnits(entry.latin_raw)});
  }
  function showExample(quote,gloss,reference){
    showComposer({form:{latin:quantity?quote:stripQuantity(quote),meta:''},items:gloss?[{text:gloss,kind:'gloss',label:'Traducción del ejemplo'}]:[],units:lexicalUnits(quote),reference:reference.replace(/[,;:]\s*$/u,''),allowEmpty:true});
  }
  $('copy-head').addEventListener('click',copyHead);
  $('copy-with-meaning').addEventListener('click',showMeaning);
  $('copy-language').addEventListener('change',setLanguage);
  $('copy-filter').addEventListener('input',()=>{
    const query=searchFold($('copy-filter').value).trim();
    for(const label of $('copy-meanings').querySelectorAll('label'))label.hidden=!!query&&!searchFold(label.textContent).includes(query);
  });
  $('copy-meaning').addEventListener('input',updatePreview);
  async function translateSelection(online=false){
    if(!composer||copyRequest)return;
    const language=$('copy-language').value,texts=chosenFrench();
    if(!(online?onlineLanguage(language):canTranslate(language))||!texts.length)return;
    const controller=new AbortController(),seq=++copySeq,own=composer;copyRequest=controller;
    $('copy-status').textContent=online?'Consultando Apertium…':'Traduciendo localmente…';updatePreview();
    try{
      const result=await (online?translateOnline:translate)(texts,language,controller.signal,message=>{if(seq===copySeq&&own===composer)$('copy-status').textContent=message;});
      if(seq!==copySeq||own!==composer||controller.signal.aborted)return;
      const translated=result.filter(value=>typeof value==='string'&&value.trim());
      const missing=result.length-translated.length;
      if(translated.length)setMeaning(translated.join('; '));
      $('copy-status').textContent=!translated.length?'No se pudo traducir la selección. Puedes escribir el significado.':missing?'Traducción parcial: '+translated.length+'/'+result.length+' fragmentos. Completa o revisa el significado antes de copiar.':'Traducción automática no revisada; puedes corregirla.';
    }catch(error){if(seq===copySeq&&own===composer&&!controller.signal.aborted)$('copy-status').textContent=String(error.message??error)+' Puedes escribir el significado.';}
    finally{if(seq===copySeq){copyRequest=null;updatePreview();}}
  }
  $('copy-translate').addEventListener('click',()=>translateSelection());
  $('copy-online').addEventListener('click',()=>translateSelection(true));
  $('copy-confirm').addEventListener('click',async()=>{
    const own=composer,payload=updatePreview();if(!payload||$('copy-confirm').disabled)return;
    const result=await writeClipboard(payload);
    if(own!==composer)return;
    announceCopy(result,true);
    if(result==='manual')$('copy-status').textContent='Selecciona la vista previa con cursivas y usa el menú Copiar.';
  });
  $('copy-close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{cancelCopyTranslation();composer=null;$('copy-preview').value='';$('copy-rich-preview').replaceChildren();$('copy-meaning').value='';$('copy-meanings').replaceChildren();});
  $('copy-reference').addEventListener('click',async()=>{
    if(!entry)return;
    const ref=referenceForCurrent(),snapshot=ordinal;
    const result=await writeClipboard({text:ref,html:node('span',ref).outerHTML});
    if(snapshot!==ordinal)return;
    if(result==='manual'){showComposer({form:{latin:entry.latin_raw,meta:''},items:[],units:1,headOnly:true,fixedPayload:{text:ref,html:node('span',ref).outerHTML}});$('copy-status').textContent='Selecciona la referencia en la vista previa y usa el menú Copiar.';}
    else announceCopy(result);
  });
  $('favorite').addEventListener('click',()=>{
    if(!entry)return;library=toggleFavorite(library,{ordinal,head:entry.latin_raw});persist();
  });
  $('entry-prev').addEventListener('click',()=>{if(entry&&ordinal>0)openOrdinal(ordinal-1);});
  $('entry-next').addEventListener('click',()=>{if(entry&&ordinal<recordCount-1)openOrdinal(ordinal+1);});
  $('copy-format').addEventListener('change',()=>{
    format=$('copy-format').value==='teacher'?'teacher':'original';preference('copy-format',format);refreshHead();
  });
  $('quantity-toggle').checked=quantity;
  $('quantity-toggle').addEventListener('change',()=>{
    quantity=$('quantity-toggle').checked;preference('quantity',quantity?'on':'off');refreshHead();rerender();
  });
  $('bilingual-toggle').checked=preference('bilingual')!=='stacked';
  function bilingual(){document.documentElement.dataset.bilingual=$('bilingual-toggle').checked?'parallel':'stacked';}
  $('bilingual-toggle').addEventListener('change',()=>{bilingual();preference('bilingual',$('bilingual-toggle').checked?'parallel':'stacked');});bilingual();

  // Local library: ordinals, not Gaffiot IDs or normalized strings, distinguish homographs.
  const libraryDialog=$('library-dialog');
  function renderLibrary(){
    const type=$('library-mode').value==='recent'?'recent':'favorites',list=$('library-list');list.replaceChildren();$('library-clear').hidden=type!=='recent';
    const entries=library[type];
    if(!entries.length){list.append(node('p',type==='recent'?'Aún no hay consultas.':'Aún no hay favoritos.','empty-library'));return;}
    for(const item of entries){
      const row=node('div',undefined,'library-row'),button=node('button',item.head,'library-entry');button.type='button';button.lang='la';
      button.addEventListener('click',()=>{libraryDialog.close();openOrdinal(item.ordinal);});
      row.append(button);
      if(type==='favorites'){
        const remove=node('button','×','library-remove');remove.type='button';remove.setAttribute('aria-label','Quitar '+item.head+' de favoritos');
        remove.addEventListener('click',()=>{library=toggleFavorite(library,item);persist();renderLibrary();});row.append(remove);
      }
      list.append(row);
    }
  }
  $('library-open').addEventListener('click',()=>{if(document.body.dataset.language==='grc')return;renderLibrary();libraryDialog.showModal();});
  $('library-mode').addEventListener('change',renderLibrary);
  $('library-close').addEventListener('click',()=>libraryDialog.close());
  $('library-clear').addEventListener('click',()=>{
    if($('library-mode').value!=='recent'){$('library-mode').value='recent';renderLibrary();return;}
    if(confirm('¿Borrar el historial de consultas? Los favoritos se conservarán.')){library={...library,recent:[]};persist();renderLibrary();}
  });
  // Navigation and highlighting preserve DOM nodes and event listeners.
  function openAncestors(el){for(let p=el.parentElement;p&&p!==$('article');p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;}
  function resetMarks(){
    for(const mark of $('article').querySelectorAll('mark.article-hit')){
      const parent=mark.parentNode;mark.replaceWith(document.createTextNode(mark.textContent));parent?.normalize();
    }
    marks=[];activeMark=-1;$('find-count').textContent='';$('find-prev').disabled=true;$('find-next').disabled=true;
  }
  function focusMark(i){
    if(!marks.length)return;
    marks[activeMark]?.classList.remove('current-hit');
    activeMark=(i+marks.length)%marks.length;const mark=marks[activeMark];mark.classList.add('current-hit');openAncestors(mark);
    mark.scrollIntoView({block:'center',inline:'nearest'});
    $('find-count').textContent=(activeMark+1)+'/'+marks.length;
  }
  function findArticle(){
    resetMarks();
    const query=$('article-find').value.trim();
    if(!query||query.length>150)return;
    const root=$('article'),walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{
      acceptNode(n){return n.parentElement?.closest('button:not(.cross-reference),textarea,select,script,style')?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT;}
    });
    const nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);
    let limited=false;
    for(const n of nodes){
      if(marks.length>=1000){limited=true;break;}
      const text=n.data,spans=matchSpans(text,query).slice(0,1000-marks.length);if(!spans.length)continue;
      const fragment=document.createDocumentFragment();let pos=0;
      for(const [a,b] of spans){
        if(a>pos)fragment.append(document.createTextNode(text.slice(pos,a)));
        const mark=node('mark',text.slice(a,b),'article-hit');marks.push(mark);fragment.append(mark);pos=b;
      }
      if(pos<text.length)fragment.append(document.createTextNode(text.slice(pos)));
      n.replaceWith(fragment);
    }
    $('find-prev').disabled=!marks.length;$('find-next').disabled=!marks.length;
    if(marks.length){focusMark(0);if(limited)$('find-count').textContent+='+';}
    else $('find-count').textContent='0';
  }
  $('find-toggle').addEventListener('click',()=>{
    const open=$('find-panel').hidden;$('find-panel').hidden=!open;$('find-toggle').setAttribute('aria-expanded',String(open));
    if(open)$('article-find').focus();else{resetMarks();$('article-find').value='';}
  });
  $('article-find').addEventListener('input',findArticle);
  $('find-prev').addEventListener('click',()=>focusMark(activeMark-1));
  $('find-next').addEventListener('click',()=>focusMark(activeMark+1));
  $('article-find').addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();focusMark(activeMark+(event.shiftKey?-1:1));}});
  $('sense-jump').addEventListener('change',()=>{
    const target=document.getElementById($('sense-jump').value);if(!target)return;
    openAncestors(target);target.open=true;target.scrollIntoView({block:'start'});target.querySelector('summary')?.focus();$('sense-jump').value='';
  });
  function articleRendered(){
    marks=[];activeMark=-1;$('article-find').value='';$('find-count').textContent='';$('find-prev').disabled=true;$('find-next').disabled=true;
    const jump=$('sense-jump');jump.replaceChildren();const initial=node('option','Ir a acepción…');initial.value='';jump.append(initial);
    const senses=[...$('article').querySelectorAll('details.sense')];
    senses.forEach((sense,i)=>{
      sense.id='sense-'+i;let depth=0;for(let p=sense.parentElement;p&&p!==$('article');p=p.parentElement)if(p.matches('details.sense'))depth++;
      const label=sense.querySelector(':scope > summary')?.textContent.trim()??String(i+1);
      const option=node('option','— '.repeat(depth)+label);option.value=sense.id;jump.append(option);
    });
    jump.hidden=!senses.length;
  }
  return {selectEdition,setEntry,articleRendered,showExample,quantity:()=>quantity,isCopyBusy:()=>!!copyRequest};
}
