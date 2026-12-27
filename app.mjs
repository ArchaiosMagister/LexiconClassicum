import {latinDisplay} from './latin-display.mjs';
import {revisedLatin,displaySchoolGloss} from './revised-latin.mjs';
import {latinVariants} from './recovery.mjs';
import {collatinusMeaning} from './vocabulary.mjs';
import {normalizeEngineCandidates,makeAnalysis} from './lexicon-contract.mjs';
import {addSchoolPreviews,collectStudy,paintStudy} from './study-view.mjs';
import {resourcesReady} from './local-resources.mjs';
import {parseGaffiotMarkup,makeSections,splitEditorialBlocks,splitCitations,scan1934Url,crossReferenceTarget,tokenPresentation,plain} from './core.mjs';
import {translateWithFallback,translationBatch,candidateFrenchText,partitionArticle,externalTranslationUrl} from './translation.mjs';
import {bergamotCapable,bergamotSupported,bergamotInstalled,installBergamot,hasBergamotResources,removeBergamot,createBergamotApi} from './bergamot.mjs';
import {translateOnline,onlineLanguage} from './online-translation.mjs';
import {validatePageIndex,verifyPageBundle,pageFor,pageCoverage,pageEvidence,pageRange,detailedCoverage,readPageBundle,savePageBundle} from './page-index.mjs';
import {extractPdfPages} from './pdf-runtime.mjs';
import {createPdfViewer} from './pdf-viewer.mjs';
import {createReaderTools} from './reader-ui.mjs';
import {stripQuantity} from './reading-tools.mjs';
import {lexicon} from './app-lexicon.mjs';
const $=id=>document.getElementById(id);
const {core}=lexicon;
let morphPending=0;
let installed=false,busy=false,searchSeq=0,entrySeq=0,entry=null,selected=null,view='structured';
let translationRequest=null,translationPlan=null,translationGroups=[],selectedFrench='',registration=null,reloading=false,translationMode=null;
let pageBundle=null,pdfUrl=null,pageBusy=false,recordCount=0,pageJob=null;
const pdfViewer=createPdfViewer($('pdf-dialog'));
let bergamotReady=false,bergamotPartial=false,bergamotInstall=null,bergamotInstallPromise=null,nativeUnreliable=false;
const previousSearches=[];let currentSearch=null;
const readerTools=createReaderTools({status,openOrdinal,translate:translateForCopy,translateOnline:translateOnlineForCopy,onlineLanguage,canTranslate:canTranslateTo,needsDownload:needsTranslationDownload,preference,getPageContext:()=>({index:pageBundle?.index,count:recordCount}),rerender:render,witnessLatin});
async function witnessLatin(head){
  const word=head.replace(/^\d+\s+/u,'').replace(/[,;:]+$/u,'');
  if(!/^\p{Script=Latin}[\p{Script=Latin}\p{M}]*$/u.test(word))return [];
  if(!(await core.morphologyStatus('la')).installed)return [];
  const {candidates}=await core.analyze(word);
  const ids=[...new Set(candidates.filter(candidate=>candidate.sourceId&&candidate.lemma&&
    candidate.readings.some(reading=>reading.persons.includes(1)&&reading.tenses.includes('present'))).map(candidate=>candidate.sourceId))];
  return ids.length?lexicon.paradigms.latinMany(ids.slice(0,40)):[];
}
function setSettings(open){$('settings').hidden=!open;$('settings-toggle').setAttribute('aria-expanded',String(open));}
function status(text){$('status').textContent=text;}
function utilityStatus(text){if(document.body.dataset.language==='grc')$('grc-status').textContent=text;else status(text);}
function updateDictionaryButton(){$('search-gaffiot').disabled=busy||morphPending||!installed;}
function setBusy(on){busy=on;updateBack();updateDictionaryButton();$('update-app').disabled=on;for(const id of ['download','file','import-button','search'])$(id).disabled=on;if(!on)$('download').disabled=installed;}
function dictionaryState(state){readerTools.selectEdition(state.edition);installed=state.installed;recordCount=state.count??0;renderPageLink();$('setup').hidden=installed;updateDictionaryButton();$('dictionary-status').textContent=installed?state.count.toLocaleString('es-ES')+' entradas · offline':'Sin instalar';$('download').disabled=installed;}
export async function refreshLatinDictionary(){dictionaryState(await core.dictionaryStatus('la'));}

function node(tag,text,className){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(className)el.className=className;return el;}
function appendTokens(parent,tokens,full=false,markFrench=false){
  for(const t of tokens){
    if(t.type==='text'){
      const value=!readerTools.quantity()&&parent.closest('[lang="la"]')&&!parent.closest('[lang="el"]')?stripQuantity(t.value):t.value;
      if(markFrench&&candidateFrenchText(value)){const span=node('span',value,'fr-fragment');span.lang='fr';parent.append(span);}
      else parent.append(document.createTextNode(value));
    }
    else if(t.type==='break')parent.append(node('br'));
    else if(t.type==='separator'){parent.append(node('span',' ‖ ','separator'));if(!full)parent.append(node('br'));}
    else if(t.type==='marker')parent.append(node('span',t.value,'marker'));
    else if(t.type==='command'){
      const target=crossReferenceTarget(t);
      if(target&&!parent.closest('summary,#lemma')){
        const link=node('button',undefined,'cross-reference');link.type='button';link.lang='la';
        link.title='Consultar '+target;appendTokens(link,t.children,full);
        link.addEventListener('click',()=>followReference(target));parent.append(link);continue;
      }
      const presentation=tokenPresentation(t.name);
      const n=node(presentation.tag,undefined,presentation.className);
      if(presentation.lang)n.lang=presentation.lang;
      if(full&&['rub','pp','qq','kkz'].includes(t.name)&&parent.lastChild)parent.append(node('br'));
      if(t.name==='S')n.append(document.createTextNode('§'));
      appendTokens(n,t.children,full);parent.append(n);
    }
  }
}
function renderCitations(parent,tokens){
  for(const run of splitCitations(tokens)){
    if(run.kind==='inline'){appendTokens(parent,run.tokens,false,true);continue;}
    const block=node('div',undefined,'citation');
    const line=node('div',undefined,'citation-line');
    appendTokens(line,run.quote);
    const refs=node('span',undefined,'citation-source');
    appendTokens(refs,run.refs);line.append(refs);block.append(line);
    if(run.gloss.length){
      const gloss=node('div',undefined,'citation-gloss');gloss.lang='fr';
      appendTokens(gloss,run.gloss);block.append(gloss);
    }
    const copy=node('button','Copiar','citation-copy');copy.type='button';copy.title='Copiar ejemplo y referencia';copy.setAttribute('aria-label','Copiar ejemplo y referencia');
    copy.addEventListener('click',()=>readerTools.showExample(plain(run.quote).trim(),plain(run.gloss).trim(),plain(run.refs).trim()));
    block.append(copy);parent.append(block);
  }
}
function renderSection(parent,section){
  const body=node('div',undefined,section.heading?'sense-body':'entry-intro');
  for(const block of splitEditorialBlocks(section.tokens)){
    if(!block.boundary&&!block.tokens.length)continue;
    const element=node('div',undefined,'editorial-block');
    if(block.boundary?.type==='separator'){
      element.classList.add('has-separator');
      element.append(node('span','‖ ','separator'));
    }
    renderCitations(element,block.tokens);
    body.append(element);
  }
  for(const child of section.children){
    const details=node('details',undefined,'sense');details.open=true;
    const summary=node('summary');appendTokens(summary,child.heading.children);details.append(summary);
    renderSection(details,child);body.append(details);
  }
  if(body.childNodes.length)parent.append(body);
}
function render(){
  clearTranslation();
  const article=$('article');article.replaceChildren();if(!entry)return;
  $('translate-open').hidden=view==='source';
  $('lemma').replaceChildren();appendTokens($('lemma'),parseGaffiotMarkup(entry.latin.replace(/,\s*(?=\}*\s*$)/u,'')));
  renderPageLink();
  const scan=scan1934Url(entry.latin_raw);$('scan-1934').hidden=!scan;
  if(scan)$('scan-1934').href=scan;else $('scan-1934').removeAttribute('href');
  for(const b of document.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',String(b.dataset.view===view));
  $('collapse').hidden=true;
  if(view==='source'){article.append(node('pre',entry.latin+'\n\n'+entry.french));readerTools.articleRendered();return;}
  const tokens=parseGaffiotMarkup(entry.french);
  if(view==='full'){appendTokens(article,tokens,true,true);readerTools.articleRendered();return;}
  const sections=makeSections(tokens);renderSection(article,sections);
  $('collapse').hidden=sections.children.length===0;$('collapse').textContent='Contraer';readerTools.articleRendered();
}
async function choose(hit){
  const token=++entrySeq;
  try{
    const next=await core.readEntry(hit.ordinal);if(token!==entrySeq)return;
    if(selected!==hit.ordinal)document.querySelector('.entry-more').open=false;
    selected=hit.ordinal;
    for(const btn of $('results').querySelectorAll('button'))btn.setAttribute('aria-current',String(Number(btn.dataset.ordinal)===selected));
    $('article-original').open=!!currentSearch?.dictionary;entry=next;$('reading').hidden=false;$('welcome').hidden=true;readerTools.setEntry(next,selected,recordCount);
    $('reading-label').textContent=hit.readings.length?(currentSearch?.query??'')+' → '+hit.readings.map(c=>[c.lemma,...(c.morphos??[])].join(' · ')).join(' / '):hit.kind==='prefijo'?'Coincidencia por prefijo':'';$('reading-label').hidden=!!lastStudy||!$('reading-label').textContent;
    render();
    dispatchEvent(new CustomEvent('lexicon:latin-entry',{detail:{raw:next.latin_raw,head:stripQuantity(plain(parseGaffiotMarkup(next.latin))).trim().replace(/[,;:]+$/u,'').trim()}}));
  }catch(error){if(token===entrySeq)status(error.message);}
}
export async function openOrdinal(ordinal){
  if(busy)return;
  if(!installed){setSettings(true);status('Descarga o importa el diccionario.');return;}
  if(!Number.isInteger(ordinal)||ordinal<0||ordinal>=recordCount)return;
  const snapshot=searchSeq,chosen=entrySeq;
  try{
    const row=await core.readEntry(ordinal);
    if(snapshot!==searchSeq||chosen!==entrySeq||busy)return;
    $('query').value=row.latin_raw;await search({exactOnly:true,restoreOrdinal:ordinal});
    if(selected===ordinal)$('search-form').scrollIntoView({block:'nearest'});
  }catch(error){if(snapshot===searchSeq)status(error.message);}
}
function updateBack(){ $('search-back').hidden=!previousSearches.length;$('search-back').disabled=busy; }
async function followReference(target){
  if(busy||!installed)return;
  // Verify exact lookup before changing the current reading.
  const snapshot=searchSeq,chosen=entrySeq;
  try{
    const found=await core.lookup(target);
    if(snapshot!==searchSeq||chosen!==entrySeq||busy)return;
    if(!found.hits.length){status('Sin entrada exacta para '+target+'.');return;}
    $('query').value=target;await search({exactOnly:true});
    $('search-form').scrollIntoView({block:'start'});
  }catch(error){if(snapshot===searchSeq)status(error.message);}
}
function renderCollatinus(candidates){
  const panel=$('collatinus-glosses');
  const records=candidates.filter(candidate=>candidate.gloss);
  panel.replaceChildren();
  panel.hidden=!records.length;

  for(const candidate of records){
    const gloss=candidate.gloss,id='collatinus:teacher:'+lexicon.identity.candidateKey({source:'Collatinus',sourceId:candidate.sourceId});
    const revised=gloss.resolved.languageCode==='ia'&&revisedLatin(candidate.sourceId,candidate.lemma);
    const spanish=revised||(gloss.resolved.language==='es'?collatinusMeaning(gloss):'');
    const corrected=preference(id);
    const displayed=displaySchoolGloss(spanish,(revised?'rev:':'la:')+candidate.sourceId);

    const record=node('details',undefined,'collatinus-record');
    const summary=node('summary'),head=node('span','Glosa y corrección docente · '+latinDisplay(gloss.head,candidate.lemma,lastStudy?.study.spellings?.get(candidate.lemma))+(gloss.homograph?' ['+gloss.homograph+']':''));
    head.lang='la';summary.append(head);
    if(corrected||spanish)summary.append(node('span',' · '+(corrected||displayed)));
    const full=node('p',gloss.resolved.text||gloss.raw.text||'Sin glosa registrada.');
    const language=gloss.resolved.text?gloss.resolved.language:gloss.raw.languageCode==='es'?'es':null;
    if(language)full.lang=language;
    else if(gloss.resolved.text||gloss.raw.text){
      full.setAttribute('lang','');
      full.append(node('small',' · idioma sin declarar ('+(gloss.resolved.languageCode||gloss.raw.languageCode||'sin código')+')'));
    }
    record.append(summary);
    if(revised)record.append(node('p','Lexicon · revisión léxica · '+displayed),node('small','Texto original de Collatinus'));
    record.append(full);
    if(gloss.note)record.append(node('small',gloss.note));
    if(gloss.references.length){
      const references=node('p','Remisión a '+gloss.references.map(ref=>ref.head||ref.key).join(' → '));record.append(references);
      if(gloss.raw.text&&gloss.raw.text!==full.textContent)record.append(node('p',gloss.raw.text));
    }
    const form=node('form'),label=node('label','Corrección docente '),field=node('input');
    field.maxLength=500;field.value=corrected??spanish;label.append(field);
    const save=node('button','Guardar'),reset=node('button','Restablecer');
    reset.type='button';reset.hidden=corrected==null;
    form.append(label,save,reset);
    form.onsubmit=event=>{event.preventDefault();if(field.value.trim()){preference(id,field.value.trim());renderCollatinus(candidates);refreshStudy();}};
    reset.onclick=()=>{try{localStorage.removeItem('magistergaffiot:'+id);}catch{}renderCollatinus(candidates);refreshStudy();};
    record.append(form);
    if(spanish||corrected){
      const translate=node('button','Valenciano · Apertium'),output=node('p');
      output.setAttribute('role','status');translate.type='button';translate.title='Envía esta glosa española a Apertium';
      translate.onclick=async()=>{
        translate.disabled=true;
        output.textContent='Traduciendo…';
        try{
          const {output:[value]}=await lexicon.translateSpanishValencianOnline([corrected||spanish],{onlineConsent:true});
          output.textContent=value?value+' · propuesta para revisar':'No hay propuesta en valenciano.';
        }catch(error){output.textContent=error.message;}finally{translate.disabled=false;}
      };
      record.append(translate,output);
    }
    panel.append(record);
  }

}
let lastStudy=null;
function refreshStudy(){
  if(!lastStudy)return;
  paintStudy($('latin-analysis'),lastStudy.analysis,lastStudy.study,{
    correction:c=>c.sourceId&&preference('collatinus:teacher:'+lexicon.identity.candidateKey(c))
  });
  if(!$('reading').hidden)dispatchEvent(new Event('lexicon:latin-study'));
}
async function search({exactOnly=false,back=false,restoreOrdinal=null,savedCandidates=null,dictionary=false}={}){
  if(busy)return;
  const query=$('query').value.trim();
  if(!query){status('Escribe un término latino.');return;}
  if(query.length>120){status('La consulta es demasiado larga.');return;}

  if(!back&&currentSearch&&(currentSearch.query!==query||currentSearch.exactOnly!==exactOnly||currentSearch.dictionary!==dictionary)){
    previousSearches.push({...currentSearch,ordinal:selected});
    if(previousSearches.length>40)previousSearches.shift();
  }

  setSettings(false);currentSearch={query,exactOnly,dictionary,candidates:[]};updateBack();
  document.body.dataset.consulted='true';
  const token=++searchSeq;++entrySeq;
  clearTranslation();status('Buscando…');$('results').replaceChildren();$('results-panel').hidden=true;$('reading').hidden=true;$('welcome').hidden=true;entry=null;selected=null;
  lastStudy=null;$('latin-analysis').replaceChildren();
  const panel=$('collatinus-glosses');
  panel.hidden=true;panel.replaceChildren();
  let candidates=savedCandidates??[],morphError='',morphUsed=candidates.length>0;
  try{
    await resourcesReady('la');
    if(token!==searchSeq)return;
    const surface=query.replace(/^\d+\s+/u,'').replace(/[.,;:!?]+$/u,'');
    const word=/^\p{Script=Latin}[\p{Script=Latin}\p{M}]*$/u.test(surface);
    let result={hits:[],unmatched:[],exactCount:0,truncated:false},dictionaryError='';
    async function lookup(){
      if(!installed)return;
      try{result=await core.lookup(query,{candidates,exactOnly});}
      catch(e){dictionaryError=' · Gaffiot no disponible';}
    }
    const showStudy=!dictionary&&word;
    if(!showStudy)await lookup();
    async function analyze(){
      morphPending++;updateDictionaryButton();status('Consultando Collatinus…');
      try{
        candidates=await core.analyzeRaw(surface);morphUsed=true;
        if(!candidates.length)for(const variant of latinVariants(surface)){
          const alternatives=await core.analyzeRaw(variant);
          for(const row of alternatives)candidates.push({...row,via:variant});
        }
      }
      catch(error){morphError=' · Collatinus no disponible: '+error.message;}
      finally{morphPending--;updateDictionaryButton();}
    }
    if(!morphUsed&&!back&&!exactOnly&&word&&result.exactCount===0)await analyze();
    if(showStudy&&exactOnly&&!morphUsed)await analyze();
    if(token!==searchSeq)return;
    if(showStudy||morphUsed)await lookup();
    if(token!==searchSeq)return;
    currentSearch.candidates=candidates;
    let {hits,unmatched,truncated}=result;
    if(showStudy){
      const analysis=makeAnalysis({language:'la',word:surface,notation:'unicode',candidates:normalizeEngineCandidates('la',candidates),
        status:morphError?'unavailable':'ok',error:morphError||null});
      analysis.candidates.forEach((c,i)=>{if(candidates[i].via)c.via=candidates[i].via;});
      const study=await collectStudy(lexicon,analysis);
      if(token!==searchSeq)return;
      lastStudy={analysis,study};refreshStudy();
      renderCollatinus(candidates);
      if(!candidates.length)morphUsed=false;
      if(!result.exactCount){hits=study.extraHits;truncated=false;}
    }
    morphError+=dictionaryError;
    const text=hits.length?(hits.length===1?'1 resultado':hits.length+' resultados'):lastStudy?.study.rows.length?'Sin entrada en Gaffiot':'Sin coincidencias';
    status(text+(truncated?' · Afina la búsqueda':'')+(morphUsed&&!morphError?' · Collatinus':'')+morphError+(unmatched.length?' · Lemas sin entrada: '+[...new Set(unmatched.map(c=>c.lemma))].join(', '):''));
    $('result-count').textContent=String(hits.length);$('results-panel').hidden=!hits.length;document.querySelector('.workspace').classList.toggle('single-result',hits.length===1);
    for(const hit of hits){
      const btn=node('button');btn.type='button';btn.dataset.ordinal=hit.ordinal;
      const head=node('span',hit.displayHead||hit.head,'result-lemma');head.lang='la';
      btn.append(head);if(hit.readings.length)btn.append(node('small',hit.readings.map(c=>latinDisplay(c.lemma,c.lemma,hit.displayHead)).join(' / ')));else if(hit.kind==='prefijo')btn.append(node('small','Prefijo'));
      btn.addEventListener('click',async()=>{await choose(hit);if(selected===hit.ordinal&&!$('reading').hidden&&matchMedia('(max-width:680px)').matches)$('reading').scrollIntoView({block:'start'});});$('results').append(btn);
    }
    if(showStudy)addSchoolPreviews($('results'),hits,'la');
    const restored=hits.find(hit=>hit.ordinal===restoreOrdinal);
    if(restored)await choose(restored);
    else if(hits.length===1)await choose(hits[0]);
    else if(hits.length){
      status($('status').textContent+' · Selecciona una entrada');
      if(showStudy)await choose(hits[0]);
    }
  }catch(error){if(token===searchSeq)status(error.message);}
}
async function install(kind,file){
  if(busy)return;clearTranslation();setBusy(true);++searchSeq;++entrySeq;
  status('Verificando el Gaffiot original…');
  try{
    dictionaryState(await core.installDictionary('la',{file,download:kind==='download'}));status('Diccionario instalado.');$('welcome').hidden=false;$('reading').hidden=true;$('results-panel').hidden=true;entry=null;selected=null;currentSearch=null;previousSearches.length=0;updateBack();
  }catch(error){status(error.message);}finally{setBusy(false);}
}
function clearTranslation(){
  translationRequest?.abort();translationRequest=null;translationMode=null;translationPlan=null;translationGroups=[];selectedFrench='';$('translation-scope').replaceChildren();$('translation-scope-wrap').hidden=true;
  $('translation-panel').hidden=true;$('translate-open').setAttribute('aria-expanded','false');$('translation-status').textContent='';
  $('translation-text').value='';$('translation-output').textContent='';webFallback();
  for(const n of $('article').querySelectorAll('.machine-gloss'))n.remove();
  for(const pair of $('article').querySelectorAll('.translation-pair'))pair.replaceWith(...pair.childNodes);
  refreshTranslationControls();
}
function currentSelection(){
  const selection=window.getSelection();
  if(!selection||selection.isCollapsed)return '';
  const article=$('article');
  if(!article.contains(selection.anchorNode)||!article.contains(selection.focusNode))return '';
  return selection.toString().trim();
}
function nativeTranslator(){return typeof globalThis.Translator?.create==='function'?globalThis.Translator:null;}
function canTranslateTo(language){return ['es','ca','en'].includes(language)&&(!!nativeTranslator()||(language==='es'&&bergamotCapable()));}
function needsTranslationDownload(language){return language==='es'&&!bergamotReady&&bergamotCapable()&&(!nativeTranslator()||nativeUnreliable);}
function webFallback(texts=[]){const link=$('translate-web'),href=externalTranslationUrl(texts);link.hidden=!href;if(href)link.href=href;else link.removeAttribute('href');}
function refreshTranslationControls(){
  const available=canTranslateTo('es'),running=!!translationRequest;
  $('translate-run').disabled=!translationPlan?.texts.length||running||!available;
  $('translate-online').disabled=!translationPlan?.texts.length||(running&&translationMode==='online');
  $('translate-online').textContent=translationMode==='online'?'Traduciendo…':'En línea · Apertium';
  $('translate-run').textContent=running&&translationMode==='local'?'Traduciendo…':needsTranslationDownload('es')?'Descargar motor local':'Sin conexión';
  $('translation-scope').disabled=running;
  $('translate-experimental').hidden=true;
  $('translate-experimental').disabled=!translationPlan?.texts.length||running;
  $('bergamot-install').disabled=!!bergamotInstall||bergamotReady||!bergamotCapable();
  $('bergamot-remove').hidden=!bergamotReady&&!bergamotPartial;
  $('bergamot-remove').disabled=!!bergamotInstall||running||readerTools.isCopyBusy();
  $('bergamot-cancel').hidden=!bergamotInstall;
}
async function refreshBergamot(){
  try{bergamotReady=await bergamotInstalled();bergamotPartial=!bergamotReady&&await hasBergamotResources();}
  catch{bergamotReady=false;bergamotPartial=false;}
  $('bergamot-status').textContent=bergamotReady?'Disponible sin conexión':bergamotCapable()?(bergamotPartial?'Descarga incompleta':'Sin descargar'):'No compatible';
  refreshTranslationControls();
}
async function waitForController(signal){
  if(bergamotSupported())return;
  if(!bergamotCapable())throw Error('Este navegador no admite el traductor local.');
  const sw=navigator.serviceWorker;
  await new Promise((resolve,reject)=>{
    const done=error=>{clearTimeout(timer);sw.removeEventListener('controllerchange',check);signal?.removeEventListener('abort',cancel);error?reject(error):resolve();};
    const check=()=>{if(sw.controller)done();};
    const cancel=()=>done(signal.reason??new DOMException('Cancelado','AbortError'));
    const timer=setTimeout(()=>done(Error('Recarga la aplicación y vuelve a traducir.')),15000);
    sw.addEventListener('controllerchange',check);signal?.addEventListener('abort',cancel,{once:true});
    if(signal?.aborted)cancel();else check();
  });
}
async function prepareSpanish(signal,onProgress=()=>{}){
  signal?.throwIfAborted();
  await waitForController(signal);
  if(await bergamotInstalled()){bergamotReady=true;refreshTranslationControls();return createBergamotApi();}
  if(bergamotInstallPromise){
    await bergamotInstallPromise;signal?.throwIfAborted();
    return createBergamotApi();
  }
  const controller=new AbortController();bergamotInstall=controller;
  const cancel=()=>controller.abort(signal?.reason);
  signal?.addEventListener('abort',cancel,{once:true});if(signal?.aborted)cancel();
  refreshTranslationControls();$('bergamot-status').textContent='Descargando…';
  let failure='';
  const task=(async()=>{
    try{
      await installBergamot({signal:controller.signal,onProgress:(done,total)=>{
        const percent=Math.round(100*done/total);
        $('bergamot-status').textContent=percent+' % · '+(done/1e6).toFixed(1)+' MB';
        onProgress(done,total);
      }});
      bergamotReady=true;
    }catch(error){failure=controller.signal.aborted?'Descarga cancelada.':String(error.message??error);throw error;}
    finally{
      signal?.removeEventListener('abort',cancel);bergamotInstall=null;
      await refreshBergamot();if(failure)$('bergamot-status').textContent=failure;
    }
  })();
  bergamotInstallPromise=task;
  try{await task;signal?.throwIfAborted();return createBergamotApi();}
  finally{if(bergamotInstallPromise===task)bergamotInstallPromise=null;}
}
export async function translateOnlineForCopy(texts,targetLanguage,signal,onStatus=()=>{}){
  const result=await translateOnline(texts,{targetLanguage,signal,onProgress:(n,total)=>onStatus('Apertium · '+n+'/'+total)});
  return result.output;
}
export async function translateForCopy(texts,targetLanguage,signal,onStatus=()=>{}){
  const result=await translateWithFallback(texts,{
    targetLanguage,signal,nativeApi:targetLanguage==='es'&&needsTranslationDownload('es')?null:nativeTranslator(),localApi:targetLanguage==='es'&&bergamotReady?createBergamotApi():null,
    prepareLocal:targetLanguage==='es'&&bergamotCapable()?s=>prepareSpanish(s,(n,total)=>onStatus('Descargando traductor · '+Math.round(100*n/total)+' %')):null,
    onEngine:engine=>onStatus(engine==='download'?'Preparando descarga…':'Traduciendo…'),
    onProgress:(n,total)=>onStatus('Traduciendo '+n+'/'+total+'…')
  });
  return result.output;
}
$('bergamot-install').addEventListener('click',async()=>{
  if(bergamotInstall||bergamotReady)return;
  try{await prepareSpanish();}
  catch(error){$('bergamot-status').textContent=String(error.message??error);}
});
$('bergamot-cancel').addEventListener('click',()=>bergamotInstall?.abort());
$('bergamot-remove').addEventListener('click',async()=>{
  if(bergamotInstall||translationRequest||readerTools.isCopyBusy())return;
  try{await removeBergamot();await refreshBergamot();}catch(error){$('bergamot-status').textContent=String(error.message??error);}
});
refreshBergamot();
function showTranslationGroup(i){
  const plan=translationGroups[i]??{targets:[],texts:[]};translationPlan=plan;
  $('translation-text').value=plan.texts.join('\n\n');$('translation-output').textContent='';
  $('translation-status').textContent=!plan.texts.length?'No hay fragmentos franceses identificados.':plan.selection?'Fragmento seleccionado.':plan.texts.length+' fragmentos franceses.';
  webFallback();refreshTranslationControls();$('translate-copy').disabled=!plan.texts.length;
}
function openTranslation(){
  const picked=currentSelection()||selectedFrench;
  clearTranslation();
  if(!entry||view==='source')return;
  $('translation-panel').hidden=false;$('translate-open').setAttribute('aria-expanded','true');
  // Always default to the full article, even if a mobile text selection
  // happened to survive a previous long press.
  const targets=[...$('article').querySelectorAll('.citation-gloss,.fr-fragment')].filter(n=>candidateFrenchText(n.textContent));
  const texts=targets.map(n=>n.textContent.trim());
  translationGroups=partitionArticle(texts).map(ids=>({targets:ids.map(i=>targets[i]),texts:ids.map(i=>texts[i]),article:true}));
  // A selected fragment is an explicit alternate scope, never an implicit
  // replacement for the article.
  if(picked&&picked.length<=4000&&candidateFrenchText(picked))translationGroups.push({targets:[],texts:[picked],selection:true});
  $('translation-scope-wrap').hidden=translationGroups.length<=1;
  let offset=0;
  const articleGroups=translationGroups.filter(group=>group.article).length;
  translationGroups.forEach((group,i)=>{
    const start=offset+1;offset+=group.article?group.texts.length:0;
    const label=group.selection?'Selección':articleGroups===1?'Artículo completo':'Artículo · '+start+'–'+offset;
    const option=node('option',label);option.value=String(i);$('translation-scope').append(option);
  });
  showTranslationGroup(0);
  // No automatic network transmission or model invocation on opening.
}
$('translation-scope').addEventListener('change',()=>showTranslationGroup(Number($('translation-scope').value)));
async function runTranslation(forceLocal=false,allowDownload=true,online=false){
  if(!translationPlan?.texts.length)return;
  if(translationRequest){if(!online||translationMode==='online')return;translationRequest.abort();}
  const plan=translationPlan,controller=new AbortController();translationRequest=controller;translationMode=online?'online':'local';
  webFallback();refreshTranslationControls();$('translation-status').textContent=online?'Consultando Apertium…':'Preparando traducción local…';$('translation-output').textContent='';
  for(const target of plan.targets){if(target.parentElement?.classList.contains('translation-pair'))target.parentElement.querySelector('.machine-gloss')?.remove();}
  const active=()=>translationRequest===controller&&translationPlan===plan&&!controller.signal.aborted;
  function showResult(value,i){
    if(!active())return;
    if(!plan.targets.length){$('translation-output').textContent=value;return;}
    const target=plan.targets[i];if(!$('article').contains(target))return;
    const inline=target.classList.contains('fr-fragment');
    const result=node(inline?'span':'div',value,inline?'machine-gloss machine-gloss-inline':'machine-gloss');result.lang='es';
    const existing=target.parentElement?.classList.contains('translation-pair')?target.parentElement:null;
    if(existing){existing.querySelector('.machine-gloss')?.remove();existing.append(result);}
    else{const pair=node(inline?'span':'div',undefined,'translation-pair'+(inline?' translation-pair-inline':''));target.replaceWith(pair);pair.append(target,result);}
  }
  try{
    const result=online?await translateOnline(plan.texts,{signal:controller.signal,article:!!plan.article,onResult:showResult,onProgress:(done,total)=>{if(active())$('translation-status').textContent='Apertium · '+done+'/'+total+'…';}}):await translateWithFallback(plan.texts,{
      nativeApi:forceLocal?null:nativeTranslator(),
      localApi:bergamotReady?createBergamotApi():null,
      prepareLocal:allowDownload&&bergamotCapable()?signal=>prepareSpanish(signal,(done,total)=>{if(active())$('translation-status').textContent='Descargando traductor · '+Math.round(100*done/total)+' %';}):null,
      signal:controller.signal,article:!!plan.article,
      onEngine:engine=>{if(active())$('translation-status').textContent=engine==='download'?'Preparando descarga…':'Preparando traducción…';},
      onDownload:loaded=>{if(active())$('translation-status').textContent='Descargando modelo · '+Math.round(Math.max(0,Math.min(1,loaded))*100)+' %';},
      onProgress:(done,total)=>{if(active())$('translation-status').textContent='Traduciendo '+done+'/'+total+'…';},
      onResult:showResult
    });
    if(active()){
      const unresolved=plan.texts.filter((_,i)=>result.output[i]===null),missing=unresolved.length;
      if(missing)webFallback(unresolved);
      if(missing&&!online&&!bergamotReady&&bergamotCapable()){nativeUnreliable=true;}
      const done=result.output.length-missing;
      const label=result.engine==='apertium'?'Traducción automática · Apertium':result.engine==='bergamot'?'Traducción automática · vía inglés':result.engine==='mixed'?'Traducción automática · motores combinados':'Traducción automática';
      $('translation-status').textContent=done===0?'No se pudo traducir ninguno de los '+result.output.length+' fragmentos. El original se conserva.':label+' · '+done+'/'+result.output.length+' fragmentos'+(missing?'; '+missing+' sin traducir.':'.');
      if(missing&&!online)$('translation-status').textContent+=' Puedes probar En línea · Apertium.';
    }
  }catch(error){
    if(active()){
      if(!online&&bergamotCapable()&&!bergamotReady&&nativeTranslator())nativeUnreliable=true;
      webFallback(plan.texts);
      $('translation-status').textContent=online?'Apertium no disponible: '+String(error.message??error)+'. Puedes usar el traductor local o Google.':'No se pudo traducir localmente: '+String(error.message??error)+'. Prueba En línea · Apertium.';
    }
  }finally{if(translationRequest===controller){translationRequest=null;translationMode=null;refreshTranslationControls();}}
}
$('translate-open').addEventListener('pointerdown',()=>{selectedFrench=currentSelection();});
$('translate-open').addEventListener('click',()=>{if($('translation-panel').hidden)openTranslation();else clearTranslation();});
$('translate-close').addEventListener('click',()=>{clearTranslation();$('translate-open').focus();});
$('translate-run').addEventListener('click',()=>runTranslation(needsTranslationDownload('es')));
$('translate-online').addEventListener('click',()=>runTranslation(false,false,true));
$('translate-experimental').addEventListener('click',()=>runTranslation(true));
$('translate-copy').addEventListener('click',async()=>{
  const text=$('translation-text').value;if(!text)return;
  const plan=translationPlan;
  try{await navigator.clipboard.writeText(text);if(translationPlan===plan)$('translation-status').textContent='Francés copiado.';}
  catch{if(translationPlan===plan){$('translation-text').closest('details').open=true;$('translation-text').focus();$('translation-text').select();$('translation-status').textContent='Selecciona Copiar en el menú del dispositivo.';}}
});
function renderPageLink(){
  const link=$('local-page');
  const page=entry&&pdfUrl?pageFor(pageBundle?.index,selected,recordCount):null;
  const range=page===null&&entry&&pdfUrl?pageRange(pageBundle?.index,selected,recordCount):null;
  link.hidden=page===null&&!range;
  if(page!==null){const evidence=pageEvidence(pageBundle.index,selected,recordCount);link.textContent=(evidence==='estimated'?'Página aprox. ':'Página PDF ')+page;link.title=evidence==='estimated'?'Ubicación estimada entre dos artículos de la misma página':evidence==='corroborated'?'Coincidencia textual corroborada por el orden':'Coincidencia textual directa';link.dataset.page=String(page);}
  else if(range){link.textContent=range.from===range.to?'Consultar pág. '+range.from:'PDF '+range.from+'–'+range.to;link.title='Intervalo de búsqueda delimitado por artículos vecinos; no es una página exacta';link.dataset.page=String(range.from);}
  else delete link.dataset.page;
}
function applyPageBundle(bundle){
  if(pdfUrl)URL.revokeObjectURL(pdfUrl);pdfUrl=null;pageBundle=null;
  if(bundle){
    validatePageIndex(bundle.index);
    if(!(bundle.pdf instanceof Blob)||bundle.pdf.size!==bundle.index.pdfBytes)throw Error('Copia local incompleta.');
    pdfUrl=URL.createObjectURL(bundle.pdf);pageBundle=bundle;
  }
  if(pageBundle){
    const c=pageCoverage(pageBundle.index),detail=detailedCoverage(pageBundle.index);
    $('page-status').textContent=(detail.direct+detail.corroborated).toLocaleString('es-ES')+' textuales · '+detail.estimated.toLocaleString('es-ES')+' estimadas · '+c.percent.toLocaleString('es-ES',{maximumFractionDigits:1})+' %';
  }else $('page-status').textContent='Sin índice local';
  $('remove-pages').hidden=!pageBundle;renderPageLink();
}
function setPageBusy(on){pageBusy=on;$('import-pages').disabled=on;$('remove-pages').disabled=on;$('cancel-pages').hidden=!pageJob;}
$('import-pages').addEventListener('click',()=>$('page-files').click());
$('local-page').addEventListener('click',()=>pdfViewer.show(pageBundle,Number($('local-page').dataset.page),pdfUrl));
$('cancel-pages').addEventListener('click',()=>pageJob?.abort());
$('page-files').addEventListener('change',async()=>{
  const files=[...$('page-files').files];$('page-files').value='';
  if(!files.length||pageBusy)return;
  const controller=new AbortController();pageJob=controller;setPageBusy(true);
  try{
    const pdf=files.find(f=>/\.pdf$/i.test(f.name)),json=files.find(f=>/\.json$/i.test(f.name));
    if(!pdf||files.length!==(json?2:1)||json?.size>3*1024*1024)throw Error('Selecciona el PDF 2016, solo o junto con su índice JSON.');
    let index,bundle;
    $('page-status').textContent='Comprobando PDF…';
    if(json){
      index=validatePageIndex(JSON.parse(await json.text()));
      if(recordCount&&index.pages.length!==recordCount)throw Error('El índice no coincide con el diccionario instalado.');
      bundle=await verifyPageBundle(index,pdf);
    }else{
      if(!installed)throw Error('Descarga o importa primero el diccionario.');
      const texts=await extractPdfPages(pdf,{signal:controller.signal,
        onDownload:(n,total)=>{$('page-status').textContent='Visor PDF · '+Math.round(100*n/total)+' %';},
        onProgress:(n,total)=>{$('page-status').textContent='Leyendo páginas · '+n+'/'+total;}});
      controller.signal.throwIfAborted();$('page-status').textContent='Cotejando las entradas…';
      index=await core.indexLatinPages(texts);controller.signal.throwIfAborted();
      bundle={index,pdf:pdf.type==='application/pdf'?pdf:pdf.slice(0,pdf.size,'application/pdf')};
    }
    controller.signal.throwIfAborted();
    await savePageBundle(bundle);applyPageBundle(bundle);status('PDF e índice locales instalados.');
  }catch(error){$('page-status').textContent=pageBundle?'Se conserva el índice anterior.':'Sin índice local';status(controller.signal.aborted?'Indexación cancelada.':String(error.message??error));}
  finally{if(pageJob===controller)pageJob=null;setPageBusy(false);}
});
$('remove-pages').addEventListener('click',async()=>{
  if(pageBusy)return;setPageBusy(true);
  try{await savePageBundle(null);applyPageBundle(null);}catch(error){status(String(error.message??error));}
  finally{setPageBusy(false);}
});
setPageBusy(true);
readPageBundle().then(bundle=>{if(bundle)applyPageBundle(bundle);}).catch(()=>{$('page-status').textContent='Índice local no disponible';}).finally(()=>setPageBusy(false));
let installPrompt=null;
const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
function updateInstall(){ $('install-pwa').hidden=standalone(); }
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;updateInstall();});
window.addEventListener('appinstalled',()=>{installPrompt=null;updateInstall();});
$('install-pwa').addEventListener('click',async()=>{
  if(installPrompt){const prompt=installPrompt;installPrompt=null;try{await prompt.prompt();await prompt.userChoice;}catch{}updateInstall();}
  else status('Usa el menú del navegador → Instalar aplicación o Añadir a pantalla de inicio.');
});
updateInstall();
async function storageState(){
  try{
    if(!navigator.storage?.persisted){$('storage-status').textContent='Gestionado por el navegador';$('protect-storage').hidden=true;$('grc-persist').hidden=true;return;}
    const persisted=await navigator.storage.persisted();
    $('storage-status').textContent=persisted?'Almacenamiento persistente':'Almacenamiento local';
    $('protect-storage').hidden=persisted||!navigator.storage.persist;
    $('grc-persist').hidden=$('protect-storage').hidden;
  }catch{$('storage-status').textContent='Gestionado por el navegador';}
}
async function protectStorage(){
  try{const ok=await navigator.storage.persist();utilityStatus(ok?'Almacenamiento protegido frente a la limpieza automática.':'El navegador no ha concedido almacenamiento persistente.');}
  catch{utilityStatus('No se pudo solicitar la persistencia.');}
  await storageState();
}
$('protect-storage').addEventListener('click',protectStorage);
$('grc-persist').addEventListener('click',protectStorage);
storageState();
$('settings-toggle').addEventListener('click',()=>{if(document.body.dataset.language!=='grc')setSettings($('settings').hidden);});
$('setup').addEventListener('click',()=>setSettings(true));
$('download').addEventListener('click',()=>install('download'));
$('import-button').addEventListener('click',()=>$('file').click());
$('file').addEventListener('change',()=>{const file=$('file').files[0];$('file').value='';if(file)install('import',file);});
$('search-gaffiot').addEventListener('click',()=>search({dictionary:true,
  savedCandidates:currentSearch?.query===$('query').value.trim()?currentSearch.candidates:null}));
$('search-form').addEventListener('submit',event=>{
  event.preventDefault();
  if(document.body.dataset.language!=='grc')void search();
});
$('search-back').addEventListener('click',()=>{if(busy)return;const previous=previousSearches.pop();if(!previous)return;$('query').value=previous.query;updateBack();search({exactOnly:previous.exactOnly,savedCandidates:previous.candidates,back:true,restoreOrdinal:previous.ordinal,dictionary:previous.dictionary});});
for(const b of document.querySelectorAll('[data-view]'))b.addEventListener('click',()=>{view=b.dataset.view;$('article-original').open=true;render();});
$('collapse').addEventListener('click',()=>{const nodes=[...$('article').querySelectorAll('details.sense')],open=nodes.every(n=>!n.open);for(const n of nodes)n.open=open;$('collapse').textContent=open?'Contraer':'Expandir';});
function preference(key,value){try{if(value===undefined)return localStorage.getItem('magistergaffiot:'+key);localStorage.setItem('magistergaffiot:'+key,value);}catch{}}
function setReadingFont(value){
  const font=value==='gentium'?'gentium':'palatino';
  document.documentElement.dataset.font=font;
  $('reading-font').value=font;
  preference('font',font);
}
setReadingFont(preference('font'));
$('reading-font').addEventListener('change',()=>setReadingFont($('reading-font').value));
let theme=preference('theme');if(theme==='dark'||theme==='light')document.documentElement.dataset.theme=theme;
$('theme').addEventListener('click',()=>{const dark=theme?theme==='dark':matchMedia('(prefers-color-scheme: dark)').matches;theme=dark?'light':'dark';document.documentElement.dataset.theme=theme;preference('theme',theme);});
let zoom=Number(preference('zoom')??1);if(!Number.isFinite(zoom))zoom=1;zoom=Math.max(.85,Math.min(1.7,zoom));
function setZoom(next){zoom=Math.max(.85,Math.min(1.7,next));document.documentElement.style.setProperty('--zoom',zoom);preference('zoom',String(zoom));}
setZoom(zoom);$('zoom-out').addEventListener('click',()=>setZoom(zoom-.1));$('zoom-in').addEventListener('click',()=>setZoom(zoom+.1));
setBusy(true);
core.dictionaryStatus('la').then(dictionaryState).catch(error=>{status(error.message);$('dictionary-status').textContent='No disponible';}).finally(()=>{
  setBusy(false);
});
const updateButtons=[$('update-app'),$('grc-update-app')];
function showUpdate(){if(registration?.waiting&&navigator.serviceWorker.controller)for(const button of updateButtons)button.textContent='Actualizar ahora';}
function reloadAfterUpdate(){if(reloading){reloading=false;location.reload();}}
export async function updateApp(){
  if(busy||pageBusy||translationRequest||bergamotInstall||morphPending||readerTools.isCopyBusy()||document.querySelector('[data-lexicon-busy=true]')){utilityStatus('Termina la operación en curso antes de actualizar.');return;}
  if(!registration){utilityStatus('La actualización requiere HTTPS y un navegador compatible.');return;}
  for(const button of updateButtons)button.disabled=true;
  try{
    if(!registration.waiting)await registration.update();
    const installing=registration.installing;
    if(installing)await new Promise(resolve=>{
      const timer=setTimeout(resolve,30000);
      const done=()=>{if(['installed','activated','redundant'].includes(installing.state)){clearTimeout(timer);resolve();}};
      installing.addEventListener('statechange',done);done();
    });
    const waiting=registration.waiting;
    if(waiting&&navigator.serviceWorker.controller){
      reloading=true;
      waiting.addEventListener('statechange',()=>{if(waiting.state==='activated')reloadAfterUpdate();});
      waiting.postMessage({type:'MAGISTERGAFFIOT_ACTIVATE'});
      utilityStatus('Activando actualización…');
    }else if(registration.installing){utilityStatus('Descargando actualización. Vuelve a pulsar cuando esté lista.');}
    else utilityStatus('No hay una actualización pendiente.');
  }catch{utilityStatus('No se pudo comprobar la actualización. Comprueba la conexión.');}
  finally{if(!reloading)for(const button of updateButtons)button.disabled=false;}
}
for(const button of updateButtons)button.addEventListener('click',updateApp);
if('serviceWorker' in navigator){
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(reloading)reloadAfterUpdate();else refreshBergamot();});
  navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(reg=>{
    registration=reg;showUpdate();
    const watch=worker=>worker?.addEventListener('statechange',showUpdate);
    watch(reg.installing);reg.addEventListener('updatefound',()=>watch(reg.installing));
  }).catch(()=>{});
}else for(const button of updateButtons)button.hidden=true;
