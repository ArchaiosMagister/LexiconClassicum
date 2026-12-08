import {parseGaffiotMarkup,makeSections,splitEditorialBlocks,splitCitations,scan1934Url} from './core.mjs';
const $=id=>document.getElementById(id);
function rpc(worker){
  let seq=0,dead=false;const pending=new Map();
  worker.addEventListener('message',({data})=>{const p=pending.get(data.id);if(!p)return;pending.delete(data.id);clearTimeout(p.timer);data.error?p.reject(Error(data.error)):p.resolve(data.result);});
  function fail(){dead=true;worker.terminate();for(const p of pending.values()){clearTimeout(p.timer);p.reject(Error('El motor no responde; vuelve a abrir la aplicación.'));}pending.clear();}
  worker.addEventListener('error',fail);worker.addEventListener('messageerror',fail);
  return (method,args={})=>new Promise((resolve,reject)=>{
    if(dead){reject(Error('El motor no responde; vuelve a abrir la aplicación.'));return;}
    const id=++seq,timer=setTimeout(fail,180000);pending.set(id,{resolve,reject,timer});
    try{worker.postMessage({id,method,args});}catch(error){pending.delete(id);clearTimeout(timer);reject(error);}
  });
}
const dict=rpc(new Worker('./dictionary-worker.mjs',{type:'module'}));
const morph=rpc(new Worker('./morph-worker.js'));
let installed=false,morphInstalled=false,busy=false,searchSeq=0,entrySeq=0,entry=null,selected=null,view='structured';
function setSettings(open){$('settings').hidden=!open;$('settings-toggle').setAttribute('aria-expanded',String(open));}
function status(text){$('status').textContent=text;}
function setBusy(on){busy=on;for(const id of ['download','file','import-button','morph-install','search'])$(id).disabled=on; if(!on){$('download').disabled=installed;$('morph-install').disabled=morphInstalled;}}
function dictionaryState(state){installed=state.installed;$('welcome-text').textContent=installed?'Escribe un término latino en el buscador.':'Descarga o importa el Gaffiot 2016 para comenzar.';$('setup').hidden=installed;$('dictionary-status').textContent=installed?state.count.toLocaleString('es-ES')+' entradas · offline':'Sin instalar';$('download').disabled=installed;}
function morphologyState(state){morphInstalled=state.installed;$('morph-status').textContent=morphInstalled?'Disponible offline':'Opcional · 11,3 MB';$('morph-install').disabled=morphInstalled;}
function node(tag,text,className){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(className)el.className=className;return el;}
const latin=new Set(['lat','latv','latc','latpf','latdim','latp','latpl','freq','cl','des','desv','el','es','etyml']);
const references=new Set(['aut','autz','autp','pca','pc','oeuv','refch','refchp','comm']);
const bold=new Set(['gras','rub','pp','qq','kkz','es']);
function appendTokens(parent,tokens,full=false){
  for(const t of tokens){
    if(t.type==='text')parent.append(document.createTextNode(t.value));
    else if(t.type==='break')parent.append(node('br'));
    else if(t.type==='separator'){parent.append(node('span',' ‖ ','separator'));if(!full)parent.append(node('br'));}
    else if(t.type==='marker')parent.append(node('span',t.value,'marker'));
    else if(t.type==='command'){
      const tag=latin.has(t.name)||t.name==='ital'||t.name==='oeuv'?'i':bold.has(t.name)?'strong':t.name==='up'?'sup':'span';
      const n=node(tag,undefined,latin.has(t.name)?'example':references.has(t.name)?'reference':'');
      if(latin.has(t.name))n.lang='la';if(t.name==='grec')n.lang='el';
      if(full&&['rub','pp','qq','kkz'].includes(t.name)&&parent.lastChild)parent.append(node('br'));
      if(t.name==='S')n.append(document.createTextNode('§'));
      n.title='\\'+t.name;appendTokens(n,t.children,full);parent.append(n);
    }
  }
}
function renderCitations(parent,tokens){
  for(const run of splitCitations(tokens)){
    if(run.kind==='inline'){appendTokens(parent,run.tokens);continue;}
    const block=node('div',undefined,'citation');
    const line=node('div',undefined,'citation-line');
    appendTokens(line,run.quote);
    const refs=node('span',undefined,'citation-source');
    appendTokens(refs,run.refs);line.append(refs);block.append(line);
    if(run.gloss.length){
      const gloss=node('div',undefined,'citation-gloss');gloss.lang='fr';
      appendTokens(gloss,run.gloss);block.append(gloss);
    }
    parent.append(block);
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
  const article=$('article');article.replaceChildren();if(!entry)return;
  $('lemma').replaceChildren();appendTokens($('lemma'),parseGaffiotMarkup(entry.latin));
  const scan=scan1934Url(entry.latin_raw);$('scan-1934').hidden=!scan;
  if(scan)$('scan-1934').href=scan;else $('scan-1934').removeAttribute('href');
  for(const b of document.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',String(b.dataset.view===view));
  $('collapse').hidden=true;
  if(view==='source'){article.append(node('pre',entry.latin+'\n\n'+entry.french));return;}
  const tokens=parseGaffiotMarkup(entry.french);
  if(view==='full'){appendTokens(article,tokens,true);return;}
  const sections=makeSections(tokens);renderSection(article,sections);
  $('collapse').hidden=sections.children.length===0;$('collapse').textContent='Contraer';
}
async function choose(hit){
  const token=++entrySeq;
  try{
    const next=await dict('entry',{ordinal:hit.ordinal});if(token!==entrySeq)return;
    selected=hit.ordinal;
    for(const btn of $('results').querySelectorAll('button'))btn.setAttribute('aria-current',String(Number(btn.dataset.ordinal)===selected));
    entry=next;$('reading').hidden=false;$('welcome').hidden=true;
    $('reading-label').textContent=hit.readings.length?hit.readings.map(c=>[c.lemma,...c.morphos].join(' · ')).join(' / '):hit.kind==='prefijo'?'Coincidencia por prefijo':'Gaffiot 2016';
    render();
  }catch(error){if(token===entrySeq)status(error.message);}
}
async function search(){
  if(busy)return;
  const query=$('query').value.trim();
  if(!query){status('Escribe un término latino.');return;}
  if(!installed){setSettings(true);status('Descarga o importa el diccionario.');return;}
  if(query.length>120){status('La consulta es demasiado larga.');return;}
  const token=++searchSeq;++entrySeq;
  status('Buscando…');$('results').replaceChildren();$('results-panel').hidden=true;$('reading').hidden=true;$('welcome').hidden=true;entry=null;selected=null;
  let candidates=[],morphError='';
  if(morphInstalled&&/^\p{L}[\p{L}\p{M}]*$/u.test(query)){
    try{candidates=await morph('analyze',{query});}catch(error){morphError=' · Collatinus no disponible: '+error.message;}
  }
  if(token!==searchSeq)return;
  try{
    const result=await dict('search',{query,candidates});if(token!==searchSeq)return;
    const {hits,unmatched}=result;
    const text=hits.length?(hits.length===1?'1 resultado':hits.length+' resultados'):'Sin coincidencias';
    status(text+(morphInstalled?'':' · Búsqueda por lema; instala Collatinus para formas flexionadas')+morphError+(unmatched.length?' · Lemas sin entrada: '+[...new Set(unmatched.map(c=>c.lemma))].join(', '):''));
    $('result-count').textContent=String(hits.length);$('results-panel').hidden=!hits.length;
    for(const hit of hits){
      const btn=node('button');btn.type='button';btn.dataset.ordinal=hit.ordinal;
      const head=node('span',hit.head,'result-lemma');head.lang='la';
      btn.append(head,node('small',hit.readings.length?hit.readings.map(c=>c.lemma).join(' / '):hit.kind));
      btn.addEventListener('click',()=>choose(hit));$('results').append(btn);
    }
    if(hits.length===1)await choose(hits[0]);
    else if(hits.length)status($('status').textContent+' · Selecciona una entrada');
  }catch(error){if(token===searchSeq)status(error.message);}
}
async function install(kind,file){
  if(busy)return;setBusy(true);++searchSeq;++entrySeq;
  status(kind==='morph'?'Preparando Collatinus…':'Verificando el Gaffiot original…');
  try{
    if(kind==='morph'){morphologyState(await morph('install'));status('Collatinus instalado.');}
    else{dictionaryState(await dict(kind,file?{file}:{}));status('Diccionario instalado.');$('welcome').hidden=false;$('reading').hidden=true;$('results-panel').hidden=true;entry=null;}
  }catch(error){status(error.message);}finally{setBusy(false);}
}
$('settings-toggle').addEventListener('click',()=>setSettings($('settings').hidden));
$('setup').addEventListener('click',()=>setSettings(true));
$('download').addEventListener('click',()=>install('download'));
$('import-button').addEventListener('click',()=>$('file').click());
$('file').addEventListener('change',()=>{const file=$('file').files[0];$('file').value='';if(file)install('import',file);});
$('morph-install').addEventListener('click',()=>install('morph'));
$('search-form').addEventListener('submit',event=>{event.preventDefault();search();});
for(const b of document.querySelectorAll('[data-view]'))b.addEventListener('click',()=>{view=b.dataset.view;render();});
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
Promise.allSettled([dict('status'),morph('status')]).then(([d,m])=>{
  if(d.status==='fulfilled')dictionaryState(d.value);else{status(d.reason.message);$('dictionary-status').textContent='No disponible';}
  if(m.status==='fulfilled')morphologyState(m.value);else $('morph-status').textContent='No disponible';
  if(!installed)setSettings(true);setBusy(false);
});
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
