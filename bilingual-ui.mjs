import {compactRaw} from './reading-groups.mjs';
import {showUsage} from './word-use.mjs';
import {latinDisplay,latinSpellings} from './latin-display.mjs';
import {identifyUnits} from './people.mjs';
import {readingVarieties} from './lexicon-greek-tags.mjs';
import {expandGreek} from './recovery.mjs';
import {addSchoolPreviews,suggestions,collectStudy,paintStudy} from './study-view.mjs';
import {names,greekEntry} from './school-analysis.mjs';
import {cacheVocabulary,reverseSearch} from './vocabulary-client.mjs';
import {prepareLocalResources,resourcesReady} from './local-resources.mjs';
import {greekQueryCandidates,greekInputPreview,reviseGreekInput} from './greek-query.mjs';
import {attachSearchSuggestions} from './search-suggestions.mjs';
import {lexicon} from './app-lexicon.mjs';
import {updatePanel,inherited} from './dictionary-updates.mjs';
import {updateApp,openOrdinal,refreshLatinDictionary,translateForCopy,translateOnlineForCopy} from './app.mjs';
import {writeClipboard} from './reader-ui.mjs';
import {extractBaillyMeanings} from './bailly-meanings.mjs';
import {candidateFrenchText} from './translation.mjs';
import {parseBaillyArticle,splitBaillyHead} from './bailly-editorial.mjs';
import {renderBaillyMarkup} from './bailly-reader-view.mjs';
import {mountParadigmCandidates,candidateLabel} from './paradigm-view.mjs';
import {BAILLY_PIN} from './bailly-install.mjs';
import './vendor/eulexis/greek-tagged.js';
const $=id=>document.getElementById(id);
const {core,morpheus}=lexicon;
const notationModes=['auto','transliteration','beta-code'];
let sequence=0,entrySeq=0,entry=null,editorial=null,settingsBusy=false,latinHead=null,latinSeq=0;
for(const label of document.querySelectorAll('.bailly-version'))label.textContent=BAILLY_PIN.version;
let activeGreek=BAILLY_PIN.sha256;
const greekKey=(id,name)=>'lexicon-classicum:grc:'+id+':'+name;
const word=/^\p{Script=Greek}[\p{Script=Greek}\p{M}]*$/u;
const node=(tag,text,cls)=>{const el=document.createElement(tag);if(text!=null)el.textContent=text;if(cls)el.className=cls;return el;};
const button=(text,action)=>{const b=node('button',text);b.type='button';b.onclick=action;return b;};
const status=t=>{$('grc-status').textContent=t;};
function readLocal(name,fallback){try{return inherited(localStorage,'grc',activeGreek,id=>greekKey(id,name),name)??fallback;}catch{return fallback;}}
function writeLocal(name,value){try{localStorage.setItem(greekKey(activeGreek,name),JSON.stringify(value));}catch{status('No se pudo guardar la consulta en este dispositivo.');}}
let recent=readLocal('recent',[]),favorites=readLocal('favorites',[]);
if(!Array.isArray(recent))recent=[];if(!Array.isArray(favorites))favorites=[];
recent=recent.flatMap(item=>{
 if(typeof item==='string')return [{query:item,notation:/^[\x20-\x7e]+$/u.test(item)?'beta-code':'auto'}];
 return typeof item?.query==='string'&&typeof item.notation==='string'?[{...item,notation:item.notation==='unicode'?'auto':item.notation}].filter(x=>notationModes.includes(x.notation)):[];
});
function history(query,notation){recent=[{query,notation},...recent.filter(q=>q.query!==query||q.notation!==notation)].slice(0,60);writeLocal('recent',recent);renderLibrary();}
function renderLibrary(){
 const list=$('grc-library-list');list.replaceChildren();const mode=$('grc-library-mode').value;
 if(mode==='recent'){for(const item of recent)list.append(button(item.query,()=>{$('grc-library').close();$('grc-notation').value=item.notation;setGreekInput(item.query);void search();}));}
 else for(const f of favorites){if(Number.isInteger(f.ordinal)&&typeof f.head==='string')list.append(button(f.head,()=>($('grc-library').close(),void openArticle(f.ordinal,sequence))));}
 if(!list.childNodes.length)list.append(node('small','Sin consultas guardadas.'));
 $('grc-clear-history').hidden=mode!=='recent';
}
function updateFavorite(){const found=entry&&favorites.some(f=>f.ordinal===entry.ordinal);$('grc-favorite').textContent=found?'★':'☆';$('grc-favorite').setAttribute('aria-pressed',String(!!found));}
$('grc-favorite').onclick=()=>{if(!entry)return;if(favorites.some(f=>f.ordinal===entry.ordinal))favorites=favorites.filter(f=>f.ordinal!==entry.ordinal);else favorites=[{ordinal:entry.ordinal,head:entry.head},...favorites].slice(0,250);writeLocal('favorites',favorites);updateFavorite();renderLibrary();};
$('grc-library-mode').onchange=renderLibrary;$('grc-clear-history').onclick=()=>{recent=[];writeLocal('recent',recent);renderLibrary();};
$('grc-library-close').onclick=()=>$('grc-library').close();
$('library-open').addEventListener('click',()=>{
 if(document.body.dataset.language==='grc'){renderLibrary();$('grc-library').showModal();}
});
const greekSettings=$('grc-settings'),settingsToggle=$('settings-toggle');
settingsToggle.addEventListener('click',()=>{
 if(document.body.dataset.language==='grc')greekSettings.open=!greekSettings.open;
});
greekSettings.addEventListener('toggle',()=>{
 if(document.body.dataset.language==='grc')settingsToggle.setAttribute('aria-expanded',String(greekSettings.open));
});
$('grc-notation').value=readLocal('notation','auto');
if(!notationModes.includes($('grc-notation').value))$('grc-notation').value='auto';
$('grc-notation').onchange=()=>{writeLocal('notation',$('grc-notation').value);setGreekInput(readGreekInput());};
async function refresh(){
 const settle=p=>p.catch(e=>({installed:false,error:String(e.message??e)}));
 const [b,e,m]=await Promise.all([settle(core.dictionaryStatus('grc')),settle(core.morphologyStatus('grc')),settle(morpheus.status())]);
 if(b.installed&&b.revision!==activeGreek){
   activeGreek=b.revision;
   favorites=readLocal('favorites',[]);
   renderLibrary();
 }
 $('grc-bailly-status').textContent=b.installed?b.count.toLocaleString('es-ES')+' entradas · local':'Sin instalar';
 $('grc-eulexis-status').textContent=e.installed?e.lemmas.toLocaleString('es-ES')+' identidades · local':'Sin instalar';
 $('grc-morpheus-status').textContent=m.installed?m.readings.toLocaleString('es-ES')+' lecturas generadas · local':'Sin instalar';
 return {b,e,m};
}
const common=$('query');
let mode=['la','grc','es'].includes(readLocal('mode','auto'))?readLocal('mode','auto'):'auto';
function switchLanguage(lang){
 document.body.dataset.language=lang;$('greek-ui').hidden=lang!=='grc';
 settingsToggle.setAttribute('aria-controls',lang==='grc'?'grc-settings':'settings');
 settingsToggle.setAttribute('aria-expanded',String(lang==='grc'?greekSettings.open:!$('settings').hidden));
 document.body.dataset.mode=mode;
 for(const id of ['auto','la','grc','es'])$('language-'+id).setAttribute('aria-pressed',String(mode===id));
 document.querySelector('meta[name=theme-color]').content=lang==='grc'?'#21518a':'#174f3d';
 if(lang==='grc'){void refresh().catch(e=>status(String(e.message??e)));renderLibrary();}else translation?.abort();

}
function detect(){
  if(mode!=='auto')return;
  const lang=/\p{Script=Greek}/u.test(common.value)?'grc':'la';
  if(lang!==document.body.dataset.language)switchLanguage(lang);
}
function setMode(next){
  $('reverse-form').hidden=$('reverse-results').hidden=next!=='es';
  mode=next;writeLocal('mode',mode);
  common.placeholder=mode==='la'?'Lema o forma latina…':'Escribe en latín o en griego…';
  if(mode==='la'&&/\p{Script=Greek}/u.test(common.value))common.value='';
  if(mode==='auto'&&document.body.dataset.language==='grc'&&greekInput.value)common.value=greekInput.value;
  switchLanguage(mode==='auto'&&/\p{Script=Greek}/u.test(common.value)?'grc':mode==='grc'?'grc':'la');
}
for(const id of ['auto','la','grc','es'])$('language-'+id).onclick=()=>{setMode(id);(id==='es'?$('reverse-query'):id==='grc'?greekInput:common).focus();};
common.addEventListener('input',e=>{if(!e.isComposing)detect();});
common.addEventListener('compositionend',detect);
$('search-form').addEventListener('submit',()=>{
  if(mode==='auto'&&document.body.dataset.language==='grc'){
    setGreekInput(common.value);void search();
  }
});
function lookupNeighbour(word){
 const field=mode==='grc'?greekInput:common;
 if(mode==='grc')setGreekInput(word);
 else field.value=word;
 field.form.requestSubmit();
 field.scrollIntoView({block:'center'});
}
for(const button of $('examples').querySelectorAll('button')){
  button.onclick=()=>{
    if(mode!=='auto'&&mode!==button.lang)setMode('auto');
    const field=mode==='grc'?greekInput:common;
    field.value=button.firstChild.textContent;
    field.dispatchEvent(new Event('input'));
    field.form.requestSubmit();
  };
}
$('grc-format').onchange=()=>{
 const format=$('grc-format').value;
 document.body.dataset.grcEnunciation=format;writeLocal('format',format);
 if(format==='expanded'&&editorial?.inflection.length)$('grc-paradigm-details').open=true;
};
for(const [id,input,fn] of [
 ['grc-import-bailly','grc-file-bailly',file=>core.installDictionary('grc',{file})],
 ['grc-import-eulexis','grc-file-eulexis',file=>core.installMorphology('grc',{file})],
 ['grc-import-morpheus','grc-file-morpheus',file=>morpheus.install(file,p=>status('Verificando Morpheus: '+p.verified+'/'+p.total))]
]){
 $(id).onclick=()=>$(input).click();
 $(input).onchange=async()=>{const file=$(input).files[0];$(input).value='';if(!file||settingsBusy)return;settingsBusy=true;$('greek-ui').dataset.lexiconBusy='true';
  const controls=['grc-import-bailly','grc-import-eulexis','grc-import-morpheus','grc-search','grc-analyze'];for(const c of controls)$(c).disabled=true;
  status('Verificando e importando…');try{await fn(file);await refresh();status('Recurso instalado en este dispositivo.');}catch(e){status(String(e.message??e));}finally{settingsBusy=false;delete $('greek-ui').dataset.lexiconBusy;for(const c of controls)$(c).disabled=false;}
 };
}
const greekInput=$('grc-query');

// Render a person as a passage annotation. Each word remains independently searchable.
const personBox=node('section','');
personBox.id='person-results';
personBox.setAttribute('aria-label','Personas y expresiones identificadas');
personBox.setAttribute('aria-live','polite');
personBox.hidden=true;
$('grc-search-form').after(personBox);
function showPeople(field){
 const text=field.value;
 const matches=identifyUnits(text);
 personBox.replaceChildren();
 personBox.hidden=!matches.length;
 const displayed=new Set();
 for(const hit of matches){
  if(displayed.has(hit.id))continue;
  displayed.add(hit.id);
  const card=node('article','');
  card.className='school-reading';
  const title=node('strong',hit.head);
  title.lang=/\p{Script=Greek}/u.test(hit.head)?'grc':'la';
  card.append(title,node('p',hit.meaning),node('small',hit.source+' · Analizar por separado '));
  const terms=text.slice(hit.start,hit.end).match(/\p{L}[\p{L}\p{M}]*/gu)??[];
  for(const term of terms){
   card.append(' ',button(term,()=>{
    field.value=term;
    field.dispatchEvent(new Event('input',{bubbles:true}));
    field.form.requestSubmit();
   }));
  }
  personBox.append(card);
 }
 return matches.length>0;
}
for(const field of [common,greekInput]){
 field.addEventListener('input',()=>showPeople(field));
 field.form.addEventListener('submit',e=>{
  if(!showPeople(field))return;
  e.preventDefault();
  e.stopImmediatePropagation();
  document.body.dataset.consulted='true';
  field.blur();
 },true);
}

const greekOptions=()=>({mode:$('grc-notation').value,betaToUnicode:globalThis.GreekUtil.betaToUni});
const convertGreek=value=>greekInputPreview(value,greekOptions());
let greekTyping={raw:'',display:''};
function setGreekInput(value){
 greekTyping={raw:value,display:convertGreek(value)};
 greekInput.value=greekTyping.display;
}
function readGreekInput(){
 if(greekInput.value!==greekTyping.display)setGreekInput(greekInput.value);
 return greekTyping.raw;
}
function showGreekTyping(){
 if(greekInput.value.length>120||greekTyping.raw.length>240)return;
 const next=reviseGreekInput(greekTyping,greekInput.value,greekInput.selectionStart,convertGreek);
 if(next.display!==greekInput.value){
  greekInput.value=next.display;greekInput.setSelectionRange(next.caret,next.caret);
 }
 greekTyping=next;
}
greekInput.addEventListener('input',event=>{if(!event.isComposing)showGreekTyping();});
greekInput.addEventListener('compositionend',showGreekTyping);
function greekQueries(value){
 const normalized=/\p{Script=Greek}/u.test(value)?expandGreek(convertGreek(value)):value;
 return greekQueryCandidates(normalized,greekOptions());
}
async function live(value,language){
  await resourcesReady(language);
  return suggestions(lexicon,language==='grc'?greekQueries(value):[value.trim()],language);
}
function chooseSuggestion(row,field){
  document.body.dataset.consulted='true';
  if(document.body.dataset.language==='grc'){
    const text=row.kind==='forma'?field.value:row.head;
    if(mode==='auto')common.value=text;
    setGreekInput(text);void search(false,row.ordinal);
  }else if(row.kind==='forma')field.form.requestSubmit();
  else void openOrdinal(row.ordinal);
}
attachSearchSuggestions(common,$('query-suggestions'),{
 language:()=>document.body.dataset.language,suggest:()=>live(common.value,document.body.dataset.language),
 select:row=>chooseSuggestion(row,common)
});
attachSearchSuggestions(greekInput,$('grc-query-suggestions'),{
 language:'grc',suggest:()=>live(readGreekInput(),'grc'),select:row=>chooseSuggestion(row,greekInput)
});
function renderHits(hits){const target=$('grc-results');target.replaceChildren();for(const h of hits){const b=button('',()=>void openArticle(h.ordinal,sequence)),span=node('span',h.head);span.lang='grc';b.append(span);if(h.kind==='forma')b.append(node('small','Por forma'));b.dataset.ordinal=String(h.ordinal);target.append(b);}addSchoolPreviews(target,hits,'grc');target.hidden=!hits.length;target.closest('.grc-workspace').classList.toggle('single-result',hits.length===1);}
function renderAnalysis(analysis,study,open){
 const target=$('grc-analysis');
 paintStudy(target,analysis,study);
 if(!analysis.candidates.length)return;
 const more=node('details',null,'source-analysis'),host=node('div');
 more.append(node('summary','Análisis de Eulexis · variantes y paradigmas'));
 for(const c of analysis.candidates){
   const line=node('div',null,'lex-analysis-line'),label=node('span',candidateLabel(c));label.lang='grc';
   line.append(label,node('small',compactRaw(c.readings.map(r=>[r.raw,readingVarieties(r).join(', ')].filter(Boolean).join(' · '))).join(' / ')));more.append(line);
 }
 more.append(host);target.append(more);mountParadigmCandidates(host,analysis.candidates,{lexicon,language:'grc'});
 more.open=open;
}
function resetEntry(){entrySeq++;entry=null;editorial=null;resetMeaning();$('grc-entry').hidden=true;$('grc-entry-article').replaceChildren();$('grc-entry-evidence').replaceChildren();$('grc-entry-paradigms').replaceChildren();$('grc-meaning').value='';}
async function searchGreekQueries(queries,force){
 const language='grc';
 if(queries.length===1)return lexicon.search(queries[0],{language,analyze:force});
 const dictionary=await core.dictionaryStatus(language).catch(()=>({installed:false}));
 const direct=dictionary.installed?await core.lookupMany(queries,{language}).catch(()=>[]):[];
 const hits=new Map();
 for(const hit of direct.flatMap(result=>result.hits))if(!hits.has(hit.ordinal))hits.set(hit.ordinal,hit);
 let analysis=null;
 const words=queries.filter(value=>word.test(value));
 if(words.length&&(force||!hits.size)){
  const results=await core.analyzeMany(words,{language,resolveDictionary:dictionary.installed});
  const candidates=new Map();
  for(const candidate of results.flatMap(result=>result.candidates)){
   const identity=candidate.sourceId??candidate.id,previous=candidates.get(identity);
   if(previous){
    const readings=new Map([...previous.readings,...candidate.readings].map(reading=>[JSON.stringify(reading),reading]));
    previous.readings=[...readings.values()];
   }else candidates.set(identity,{...candidate});
   for(const hit of candidate.dictionaryMatches)if(!hits.has(hit.ordinal))hits.set(hit.ordinal,{...hit,kind:'forma'});
  }
  analysis={...results.find(result=>result.status!=='unavailable')??results[0],candidates:[...candidates.values()]};
 }
 return {dictionary,hits:[...hits.values()].slice(0,70),analysis,truncated:hits.size>70||direct.some(result=>result.truncated)};
}
async function search(force=false,ordinal=null){
 if(settingsBusy)return;
 const token=++sequence,original=readGreekInput().trim();if(!original){status('Escribe un término griego.');return;}
 if(original.length>120){status('Consulta demasiado larga.');return;}
 const notation=$('grc-notation').value;
 document.body.dataset.consulted='true';
 const queries=greekQueries(original.replace(/[.,;·;!?]+$/u,''));
 if(!queries.length){status('Escribe una palabra griega o su transliteración.');return;}
 resetEntry();renderHits([]);$('grc-analysis').replaceChildren();$('grc-settings').open=false;status('Consultando…');history(original,notation);
 try{
  await resourcesReady('grc');
  if(token!==sequence)return;
  const result=await searchGreekQueries(queries,true);
  if(token!==sequence)return;
  const {hits,analysis,dictionary,truncated}=result;
  if(analysis){
    if(original!==queries[0]&&/\p{Script=Greek}/u.test(original)){
      for(const c of analysis.candidates)c.via=queries[0];
    }
    const study=await collectStudy(lexicon,analysis);
    if(/[’ʼ᾿᾽‘']$/u.test(original))analysis.input=original;
    if(token!==sequence)return;
    for(const hit of study.extraHits)if(!hits.some(h=>h.ordinal===hit.ordinal))hits.push({...hit,kind:'forma'});
    renderAnalysis(analysis,study,force);
  }else if(!queries.some(q=>word.test(q)))$('grc-analysis').textContent='Eulexis analiza una sola palabra griega.';
  renderHits(hits);
  status((hits.length?hits.length+' '+(hits.length===1?'entrada':'entradas'):'Sin entradas en Bailly')+
   (truncated?' · Afina la búsqueda':'')+(analysis?.candidates.length?' · '+analysis.candidates.length+' análisis':'')+
   (!dictionary.installed?' · Bailly sin instalar':'')+(queries[0]!==original?' · '+queries[0]:''));
  if(ordinal!==null)await openArticle(ordinal,token);
  else if(hits.length===1||hits.length&&hits.filter(h=>h.kind!=='forma').length<=1)await openArticle(hits[0].ordinal,token);

 }catch(e){if(token===sequence)status(String(e.message??e));}
}
$('grc-search-form').onsubmit=e=>{e.preventDefault();void search();};$('grc-analyze').onclick=()=>void search(true);
async function openArticle(ordinal,token=sequence){
 const selected=++entrySeq;
 try{
  const row=await core.readEntry(ordinal,{language:'grc'});if(token!==sequence||selected!==entrySeq)return;entry=row;
  $('grc-entry-head').textContent=row.head.replace(/,\s*$/u,'');$('grc-entry').hidden=false;$('grc-meaning').value='';$('grc-entry-paradigms').replaceChildren();$('grc-paradigm-details').open=false;updateFavorite();
  $('grc-entry-article-original').open=false;
  $('grc-senses-panel').open=false;
  const raw=row.fields[0].text;renderBaillyMarkup($('grc-entry-article'),raw);$('grc-entry-source').textContent=raw;
  const p=parseBaillyArticle(row),evidence=$('grc-entry-evidence');evidence.replaceChildren();editorial=p;
  renderMeanings(extractBaillyMeanings(row,p));
  showUsage('grc',p.head.base,lookupNeighbour,senses[0]?.text);
  for(const h of p.nominal){const n=node('p',h.text);n.lang='grc';evidence.append(n);}
  if(p.forms.length){
   const line=node('div',null,'lex-bailly-evidence');line.dataset.expandedOnly='';line.append(node('small','Formas explícitas de Bailly'));
   for(const f of p.forms){const variant=node('span',null,'lex-variant'),form=node('span',f.value);form.lang='grc';variant.append(form,node('small',f.label));line.append(variant);}
   evidence.append(line);
  }
  if(p.inflection.length&&$('grc-format').value==='expanded')$('grc-paradigm-details').open=true;
  for(const b of $('grc-results').querySelectorAll('button'))b.setAttribute('aria-current',String(Number(b.dataset.ordinal)===ordinal));
 }catch(e){if(token===sequence&&selected===entrySeq)status(String(e.message??e));}
}
$('grc-paradigm-details').addEventListener('toggle',async()=>{
 if(!$('grc-paradigm-details').open||!entry)return;
 const current=entrySeq,host=$('grc-entry-paradigms'),head=splitBaillyHead(entry.head).base;if(host.dataset.loaded===String(current))return;host.textContent='Consultando…';
 try{
  const s=await core.morphologyStatus('grc');if(current!==entrySeq)return;if(!s.installed){host.textContent='Importa Eulexis primero.';return;}
  if(!word.test(head)){host.textContent='No hay consulta monoléxica para esta cabecera.';return;}
  const result=await core.analyze(head,{language:'grc'});if(current!==entrySeq)return;
  if(result.status==='unavailable'){host.textContent=result.error;return;}
  host.dataset.loaded=String(current);mountParadigmCandidates(host,result.candidates,{lexicon,language:'grc',
   openSingle:$('grc-format').value==='expanded'&&!editorial?.head.number});
 }catch(e){if(current===entrySeq)host.textContent=String(e.message??e);}
});
let translation=null,senses=[],manualSource=null,selectedPassage=null;
const meaningSelect=$('grc-sense'),meaning=$('grc-meaning'),meaningLanguage=$('grc-meaning-language');
function resetMeaning(){
 translation?.abort();translation=null;senses=[];manualSource=null;selectedPassage=null;meaning.value='';$('grc-meaning-status').textContent='';
 meaningLanguage.value='fr';
 $('grc-copy-preview').hidden=true;$('grc-copy-tools').open=false;
}
function renderMeanings(items){
 resetMeaning();senses=items;
 meaningSelect.replaceChildren(new Option('Elegir acepción',''));
 const list=$('grc-senses');list.replaceChildren();
 for(const [index,sense] of items.entries()){
  const label=sense.path.join('.')||'';
  meaningSelect.add(new Option([label,sense.text].filter(Boolean).join(' · '),String(index)));
  const li=node('li'),choose=button(sense.text,()=>{
   $('grc-copy-tools').open=true;meaningSelect.value=String(index);meaningLanguage.value='fr';chooseMeaning();meaningSelect.focus();
  });
  if(label)li.append(node('span',label,'lex-sense-number'));
  if(sense.qualifier)li.append(node('small',sense.qualifier,'lex-sense-qualifier'));
  choose.lang='fr';li.append(choose);list.append(li);
 }
 $('grc-senses-panel').hidden=!items.length;
 if(items.length===1){meaningSelect.value='0';chooseMeaning();}else updateMeaningControls();
}
function updateMeaningControls(){
 const selected=!!chosenSource(),language=meaningLanguage.value;
 $('grc-translate').disabled=!!translation||!selected||language==='fr';
 $('grc-translate-online').hidden=language!=='ca';
 $('grc-translate-online').disabled=!!translation||!selected;
 $('grc-copy-meaning').disabled=!meaning.value.trim();
}
function chosenSource(){
 const choice=meaningSelect.value;
 return choice==='selection'?manualSource:choice===''?null:senses[Number(choice)]?.text;
}
$('grc-open-copy').onclick=()=>{$('grc-copy-tools').open=!$('grc-copy-tools').open;};
$('grc-open-translation').onclick=()=>{
 $('grc-copy-tools').open=true;meaningLanguage.value='es';meaningLanguage.onchange();
 if(chosenSource())void translateMeaning(false);else meaningSelect.focus();
};
$('grc-copy-tools').addEventListener('toggle',()=>$('grc-open-copy').setAttribute('aria-expanded',String($('grc-copy-tools').open)));
function chooseMeaning(){
 translation?.abort();translation=null;
 meaning.value=meaningLanguage.value==='fr'?chosenSource()??'':'';
 $('grc-meaning-status').textContent='';updateMeaningControls();
}
meaningSelect.onchange=chooseMeaning;
meaning.oninput=updateMeaningControls;
meaningLanguage.onchange=()=>{
 translation?.abort();translation=null;
 meaning.value=meaningLanguage.value==='fr'?chosenSource()??'':'';
 $('grc-meaning-status').textContent='';updateMeaningControls();
};
async function translateMeaning(online){
 const selected=chosenSource(),language=meaningLanguage.value;
 if(!selected||!language||language==='fr'||translation)return;
 const pending=new AbortController();translation=pending;updateMeaningControls();
 const message=$('grc-meaning-status');
 message.textContent='Traduciendo…';
 try{
  const run=online?translateOnlineForCopy:translateForCopy;
  const [value]=await run([selected],language,pending.signal,text=>{if(translation===pending)message.textContent=text;});
  if(translation!==pending)return;
  meaning.value=value??'';
  message.textContent=value?'Traducción automática · '+(language==='es'?'español':'valenciano / catalán')+'.':'Sin respuesta de traducción. Puedes editar el significado.';
 }catch(error){if(translation===pending)message.textContent=String(error.message??error);}
 finally{if(translation===pending){translation=null;updateMeaningControls();}}
}
$('grc-translate').onclick=()=>void translateMeaning(false);
$('grc-translate-online').onclick=()=>void translateMeaning(true);
function articleSelection(){
 const selection=getSelection(),article=$('grc-entry-article');
 if(!selection||!article.contains(selection.anchorNode)||!article.contains(selection.focusNode))return null;
 return candidateFrenchText(selection.toString());
}
$('grc-use-selection').onpointerdown=()=>{selectedPassage=articleSelection();};
$('grc-use-selection').onclick=()=>{
 const fragment=articleSelection()??selectedPassage;selectedPassage=null;
 if(!fragment){status('Selecciona un fragmento francés del artículo.');return;}
 manualSource=fragment;
 if(!meaningSelect.querySelector('[value="selection"]'))meaningSelect.add(new Option('Fragmento del artículo','selection'));
 meaningSelect.value='selection';meaningLanguage.value='fr';$('grc-copy-tools').open=true;chooseMeaning();
};
const escapeHtml=value=>value.replace(/[&<>"']/gu,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
function greekPayload(withMeaning){
 const nominal=editorial.nominal.filter(item=>item.articles.length);
 const forms=[editorial.head.base,...nominal.map(item=>item.genitiveNotation).filter(Boolean)];
 if($('grc-format').value==='expanded')for(const part of editorial.forms)forms.push(part.value);
 const head=[...new Set(forms)].join(', ');
 const grammar=[editorial.head.number?'('+editorial.head.number+')':'',...new Set(nominal.flatMap(item=>item.articles))].filter(Boolean).join(' ');
 const gloss=withMeaning?meaning.value.trim():'',language=meaningLanguage.value;
 const text=head+(grammar?' '+grammar:'')+(gloss?' — '+gloss:'');
 const html='<span lang="grc" style="font-style:normal">'+escapeHtml(head)+'</span>'+
  (grammar?' <span style="font-style:normal">'+escapeHtml(grammar)+'</span>':'')+
  (gloss?' — <span lang="'+language+'" style="font-style:normal">'+escapeHtml(gloss)+'</span>':'');
 return {text,html};
}
async function copyGreek(withMeaning){
 if(!entry||!editorial)return;
 const payload=greekPayload(withMeaning),current=entrySeq,result=await writeClipboard(payload);
 if(current!==entrySeq)return;
 status(result==='rich'?'Copiado.':result==='plain'?'Copiado como texto plano.':'Selecciona y copia el enunciado.');
 if(result!=='rich'){
  const preview=$('grc-copy-preview');preview.hidden=false;preview.textContent=payload.text;$('grc-copy-tools').open=true;
 }
}
$('grc-copy-head').onclick=()=>void copyGreek(false);
$('grc-copy-meaning').onclick=()=>void copyGreek(true);
$('grc-format').value=readLocal('format','present')==='expanded'?'expanded':'present';
$('grc-format').onchange();
let reverseToken=0;
$('reverse-form').onsubmit=async event=>{
 event.preventDefault();
 const query=$('reverse-query').value.trim(),target=$('reverse-results');
 const token=++reverseToken;
 document.body.dataset.consulted='true';
 target.textContent='Buscando en el vocabulario escolar…';
 try{
  const groups=await reverseSearch(query);
  if(token!==reverseToken)return;
  const columns=node('div',null,'reverse-columns');
  target.replaceChildren(node('h2','Equivalencias de «'+query+'»'),columns);
  const latin=[];
  for(const lang of ['la','grc']){
   const column=node('section');
   column.append(node('h3',lang==='la'?'Latín':'Griego'));
   columns.append(column);
   if(!groups[lang].length)column.append(node('p','Sin coincidencias escolares. Prueba con el singular o el infinitivo.'));
   const related=node('details');
   related.append(node('summary','Expresiones relacionadas'));
   related.open=groups[lang][0]?.score===2;
   for(const row of groups[lang]){
    const card=node('article'),kind=names[row.pos]||'';
    const title=node('strong',lang==='la'?row.lemma:greekEntry(row,kind));
    title.lang=lang;
    const category=node('small',kind);
    if(lang==='la')latin.push({title,category});
    const open=button(lang==='la'?'Gaffiot y paradigmas':'Bailly y paradigmas',()=>{
     setMode(lang);
     if(lang==='grc'){setGreekInput(row.lemma);void search();}
     else{common.value=row.lemma;common.form.requestSubmit();}
    });
    card.append(title,category,node('p',row.note?row.meaning+' ('+row.note+')':row.meaning),open);
    if(row.example){
     const line=node('p'),phrase=node('i',row.example.phrase);
     phrase.lang=lang;
     line.append(phrase,' «'+row.example.translation+'»');
     card.insertBefore(line,open);
    }
    (row.score===2?related:column).append(card);
   }
   if(related.childElementCount>1)column.append(related);
   if(groups[lang].length===30)column.append(node('small','Hasta 30 resultados. Escribe una expresión más precisa para acotar la búsqueda.'));
  }
  if(latin.length){
   await resourcesReady('la');
   const [info,spellings]=await Promise.all([
    lexicon.schoolCitations(groups.la.map(r=>({source:'Collatinus',sourceId:r.id}))),
    latinSpellings(core,groups.la.map(r=>r.lemma))
   ]);
   info.forEach((item,i)=>{
    const {lemma}=groups.la[i];
    latin[i].title.textContent=latinDisplay(item.citation?.entry||lemma,lemma,spellings.get(lemma));
    latin[i].category.textContent=names[item.partOfSpeech]||'';
   });
  }
 }catch(error){
  if(token===reverseToken)target.textContent='No se pudo consultar el vocabulario escolar. '+error.message;
 }
};
setMode(mode);
// Latin reader retains its existing dictionary, copy and translation pipeline.
addEventListener('lexicon:latin-entry',e=>{latinHead=e.detail.head;latinSeq++;
 showUsage('la',e.detail.raw,lookupNeighbour,$('article').querySelector('.fr-fragment')?.textContent);
 $('latin-paradigms').open=false;$('latin-paradigm-list').replaceChildren();});
$('latin-paradigms').addEventListener('toggle',async()=>{
 const panel=$('latin-paradigms'),host=$('latin-paradigm-list'),head=(latinHead??'').replace(/^\d+\s+/u,'').trim(),token=latinSeq;
 if(!panel.open||!head||host.childNodes.length)return;
 if(!/^\p{Script=Latin}[\p{Script=Latin}\p{M}]*$/u.test(head)){host.textContent='Cabecera no monoléxica.';return;}
 host.textContent='Consultando Collatinus…';
 try{const s=await core.status('la');if(!s.morphology.installed)await core.installMorphology('la');
 const result=await core.analyze(head,{language:'la'});if(token!==latinSeq)return;
 if(result.status==='unavailable'){host.textContent=result.error;return;}
 mountParadigmCandidates(host,result.candidates,{lexicon,language:'la',latinHead:head});
 }catch(e){if(token===latinSeq)host.textContent=String(e.message??e);}
});
addEventListener('pagehide',e=>{if(!e.persisted)translation?.abort();});

const localStatus=$('local-resource-status');
const retry=$('resource-retry');
let renderEditions;
async function initialize(){
 retry.hidden=true;
 const pending=cacheVocabulary();
 const errors=await prepareLocalResources(core,{
  onProgress:resource=>{localStatus.hidden=false;localStatus.textContent='Preparando '+resource+'…';},
  onReady:async resource=>{if(resource==='Gaffiot')await refreshLatinDictionary();else if(document.body.dataset.language==='grc')await refresh();}
 });
 await refresh();
 await renderEditions?.();
 const problems=[...errors.map(e=>e.resource+' · '+e.message),...await pending];
 localStatus.hidden=!problems.length;retry.hidden=!problems.length;
 if(problems.length)localStatus.textContent='Recursos pendientes · '+problems.join(' · ');
}
retry.onclick=()=>void initialize();
$('bailly-license').hidden=document.documentElement.dataset.reference!=='bundled';
void initialize().then(()=>{renderEditions=updatePanel(core,initialize,updateApp);});

// Keep both panes mounted so that highlights, translations and edits survive navigation.
for(const nav of document.querySelectorAll('.consult-nav')){
 nav.addEventListener('click',event=>{
  const action=event.target.closest('button');
  if(!action)return;
  if(action.hasAttribute('data-new-search')){
   const input=$(mode==='grc'?'grc-query':'query');
   input.focus({preventScroll:true});
   input.select();
   input.scrollIntoView({block:'center'});
   return;
  }
  const section=$(action.getAttribute('aria-controls'));
  let focus=section;
  if(section instanceof HTMLDetailsElement){
   section.open=true;
   focus=section.querySelector('summary');
  }else section.tabIndex=-1;
  focus.focus({preventScroll:true});
  section.scrollIntoView({block:'start'});
 });
}
