import {createLexiconCore} from './lexicon-core.mjs';
import {createLexiconParadigms} from './lexicon-paradigms.mjs';
import {createMorpheusReader} from './morpheus-reader.mjs';
import {compoundProposals} from './lexicon-compounds-rho.mjs';
import {parseBaillyArticle,splitBaillyHead} from './bailly-editorial.mjs';
import {renderBaillyMarkup} from './bailly-reader-view.mjs';
import {mountParadigmCandidates,candidateLabel} from './paradigm-view.mjs';
import {BAILLY_PIN} from './bailly-install.mjs';
import './vendor/eulexis/greek-tagged.js';
const $=id=>document.getElementById(id);
const core=createLexiconCore(),paradigms=createLexiconParadigms(),morpheus=createMorpheusReader();
let dictWorker=null,dictSeq=0,dictPending=new Map(),sequence=0,entrySeq=0,entry=null,settingsBusy=false,latinHead=null,latinSeq=0;
const key='lexicon-classicum:grc:'+BAILLY_PIN.sha256,word=/^\p{Script=Greek}[\p{Script=Greek}\p{M}]*$/u;
const node=(tag,text,cls)=>{const el=document.createElement(tag);if(text!=null)el.textContent=text;if(cls)el.className=cls;return el;};
const button=(text,action)=>{const b=node('button',text);b.type='button';b.onclick=action;return b;};
const status=t=>{$('grc-status').textContent=t;};
function dict(method,args={}){
 if(!dictWorker){dictWorker=new Worker(new URL('./bailly-worker.mjs',import.meta.url),{type:'module'});
  const fail=()=>{dictWorker?.terminate();dictWorker=null;for(const p of dictPending.values()){clearTimeout(p.timer);p.reject(Error('El lector Bailly no responde.'));}dictPending.clear();};
  dictWorker.addEventListener('error',fail);dictWorker.addEventListener('messageerror',fail);
  dictWorker.addEventListener('message',({data})=>{const p=dictPending.get(data?.id);if(!p)return;dictPending.delete(data.id);clearTimeout(p.timer);data.error?p.reject(Error(data.error)):p.resolve(data.result);});
 }
 return new Promise((resolve,reject)=>{const id=++dictSeq,timer=setTimeout(()=>{dictPending.delete(id);reject(Error('El lector Bailly no responde.'));},180000);dictPending.set(id,{resolve,reject,timer});try{dictWorker.postMessage({id,method,args});}catch(e){dictPending.delete(id);clearTimeout(timer);reject(e);}});
}
function readLocal(name,fallback){try{return JSON.parse(localStorage.getItem(key+':'+name))??fallback;}catch{return fallback;}}
function writeLocal(name,value){try{localStorage.setItem(key+':'+name,JSON.stringify(value));}catch{status('No se pudo guardar la consulta en este dispositivo.');}}
let recent=readLocal('recent',[]),favorites=readLocal('favorites',[]);
if(!Array.isArray(recent))recent=[];if(!Array.isArray(favorites))favorites=[];
function history(query){recent=[query,...recent.filter(q=>q!==query)].slice(0,60);writeLocal('recent',recent);renderLibrary();}
function renderLibrary(){
 const list=$('grc-library-list');list.replaceChildren();const mode=$('grc-library-mode').value;
 if(mode==='recent'){for(const q of recent)list.append(button(q,()=>{$('grc-query').value=q;void search();}));}
 else for(const f of favorites){if(Number.isInteger(f.ordinal)&&typeof f.head==='string')list.append(button(f.head,()=>void openArticle(f.ordinal,sequence)));}
 if(!list.childNodes.length)list.append(node('small','Sin consultas guardadas.'));
 $('grc-clear-history').hidden=mode!=='recent';
}
function updateFavorite(){const found=entry&&favorites.some(f=>f.ordinal===entry.ordinal);$('grc-favorite').textContent=found?'★':'☆';$('grc-favorite').setAttribute('aria-pressed',String(!!found));}
$('grc-favorite').onclick=()=>{if(!entry)return;if(favorites.some(f=>f.ordinal===entry.ordinal))favorites=favorites.filter(f=>f.ordinal!==entry.ordinal);else favorites=[{ordinal:entry.ordinal,head:entry.head},...favorites].slice(0,250);writeLocal('favorites',favorites);updateFavorite();renderLibrary();};
$('grc-library-mode').onchange=renderLibrary;$('grc-clear-history').onclick=()=>{recent=[];writeLocal('recent',recent);renderLibrary();};
async function refresh(){
 const settle=p=>p.catch(e=>({installed:false,error:String(e.message??e)}));
 const [b,e,m]=await Promise.all([settle(dict('status')),settle(core.status('grc').then(x=>x.morphology)),settle(morpheus.status())]);
 $('grc-bailly-status').textContent=b.installed?b.count.toLocaleString('es-ES')+' entradas · local':'Sin instalar';
 $('grc-eulexis-status').textContent=e.installed?e.lemmas.toLocaleString('es-ES')+' identidades · local':'Sin instalar';
 $('grc-morpheus-status').textContent=m.installed?m.readings.toLocaleString('es-ES')+' lecturas generadas · local':'Sin instalar';
 return {b,e,m};
}
function switchLanguage(lang){
 document.body.dataset.language=lang;$('greek-ui').hidden=lang!=='grc';
 $('language-la').setAttribute('aria-pressed',String(lang==='la'));$('language-grc').setAttribute('aria-pressed',String(lang==='grc'));
 document.querySelector('meta[name=theme-color]').content=lang==='grc'?'#21518a':'#174f3d';
 if(lang==='grc'){void refresh().catch(e=>status(String(e.message??e)));renderLibrary();}
}
$('language-la').onclick=()=>switchLanguage('la');$('language-grc').onclick=()=>switchLanguage('grc');
$('grc-format').onchange=()=>{document.body.dataset.grcEnunciation=$('grc-format').value;};
document.body.dataset.grcEnunciation=$('grc-format').value;
for(const [id,input,fn] of [
 ['grc-import-bailly','grc-file-bailly',file=>dict('import',{file})],
 ['grc-import-eulexis','grc-file-eulexis',file=>core.installMorphology('grc',{file})],
 ['grc-import-morpheus','grc-file-morpheus',file=>morpheus.install(file,p=>status('Verificando Morpheus: '+p.verified+'/'+p.total))]
]){
 $(id).onclick=()=>$(input).click();
 $(input).onchange=async()=>{const file=$(input).files[0];$(input).value='';if(!file||settingsBusy)return;settingsBusy=true;
  const controls=['grc-import-bailly','grc-import-eulexis','grc-import-morpheus','grc-search','grc-analyze'];for(const c of controls)$(c).disabled=true;
  status('Verificando e importando…');try{await fn(file);await refresh();status('Recurso instalado en este dispositivo.');}catch(e){status(String(e.message??e));}finally{settingsBusy=false;for(const c of controls)$(c).disabled=false;}
 };
}
function renderHits(hits){const target=$('grc-results');target.replaceChildren();for(const h of hits){const b=button('',()=>void openArticle(h.ordinal,sequence)),span=node('span',h.head);span.lang='grc';b.append(span,node('small',h.kind==='forma'?'Candidato por forma':h.kind??''));b.dataset.ordinal=String(h.ordinal);target.append(b);}target.hidden=!hits.length;}
function renderAnalysis(result){
 const target=$('grc-analysis');target.replaceChildren();
 if(result?.status==='unavailable'){target.append(node('small',result.error??'Motor no disponible.'));return;}
 if(!result?.candidates?.length){target.append(node('small','Sin análisis morfológico.'));return;}
 const heading=node('h2','Análisis de Eulexis');target.append(heading);
 for(const c of result.candidates){const line=node('div',null,'lex-analysis-line'),label=node('span',candidateLabel(c));label.lang='grc';line.append(label,node('small',c.readings.map(r=>[r.raw,...r.dialects].filter(Boolean).join(' · ')).join(' / ')));target.append(line);}
 const host=node('div');target.append(host);mountParadigmCandidates(host,result.candidates,{paradigms,morpheus,language:'grc'});
}
function resetEntry(){entrySeq++;entry=null;$('grc-entry').hidden=true;$('grc-entry-article').replaceChildren();$('grc-entry-evidence').replaceChildren();$('grc-entry-paradigms').replaceChildren();$('grc-meaning').value='';}
async function search(force=false){
 if(settingsBusy)return;
 const token=++sequence,original=$('grc-query').value.trim();if(!original){status('Escribe un término griego.');return;}
 if(original.length>120){status('Consulta demasiado larga.');return;}
 let q=original;
 if($('grc-notation').value==='beta-code'){
  if(!/^[A-Za-z'()\/\\=+|*_^]+$/u.test(q)){status('Beta Code incorrecto.');return;}
  q=globalThis.GreekUtil.betaToUni(q.toLowerCase());
 }
 resetEntry();renderHits([]);$('grc-analysis').replaceChildren();$('grc-settings').open=false;status('Consultando…');history(original);
 try{
  const {b,e}=await refresh();if(token!==sequence)return;
  let hits=b.installed?(await dict('search',{query:q,exactOnly:true})).hits:[],analysis=null;
  if((force||!hits.length)&&word.test(q)){
   if(e.installed){analysis=await core.analyze(q,{language:'grc'});if(token!==sequence)return;
    const merged=new Map(hits.map(h=>[h.ordinal,h]));
    if(b.installed)for(const c of analysis.candidates){
     const proposals=c.lemmaStatus==='decomposed'?compoundProposals(c.baseLemma,c.prefixes):[c.lemma];
     for(const lemma of new Set(proposals.filter(Boolean))){const f=await dict('search',{query:lemma,exactOnly:true});if(token!==sequence)return;for(const h of f.hits)if(!merged.has(h.ordinal))merged.set(h.ordinal,{...h,kind:'forma'});}
    }
    hits=[...merged.values()];
   }else if(!hits.length||force){$('grc-analysis').textContent='Importa Eulexis para analizar formas flexionadas.';}
  }else if(force&&!word.test(q))$('grc-analysis').textContent='Eulexis analiza una sola palabra griega.';
  if(token!==sequence)return;
  renderHits(hits);if(analysis)renderAnalysis(analysis);
  status((hits.length?hits.length+' '+(hits.length===1?'entrada':'entradas'):'Sin entradas en Bailly')+(analysis?' · '+analysis.candidates.length+' análisis':'')+(!b.installed?' · Bailly no instalado':''));
  if(hits.length===1)await openArticle(hits[0].ordinal,token);
  if(!b.installed&&!e.installed)$('grc-settings').open=true;
 }catch(e){if(token===sequence)status(String(e.message??e));}
}
$('grc-search-form').onsubmit=e=>{e.preventDefault();void search();};$('grc-analyze').onclick=()=>void search(true);
async function openArticle(ordinal,token=sequence){
 const selected=++entrySeq;
 try{
  const row=await dict('entry',{ordinal});if(token!==sequence||selected!==entrySeq)return;entry=row;
  $('grc-entry-head').textContent=row.head;$('grc-entry').hidden=false;$('grc-meaning').value='';$('grc-entry-paradigms').replaceChildren();$('grc-paradigm-details').open=false;updateFavorite();
  const raw=row.fields[0].text;renderBaillyMarkup($('grc-entry-article'),raw);$('grc-entry-source').textContent=raw;
  const p=parseBaillyArticle(row),evidence=$('grc-entry-evidence');evidence.replaceChildren();
  for(const h of p.nominal){const n=node('p',h.text);n.lang='grc';evidence.append(n);}
  if(p.forms.length){const line=node('p',null,'lex-bailly-evidence');line.dataset.expandedOnly='';line.append(node('small','Formas explícitas de Bailly'));for(const f of p.forms){const span=node('span',f.value);span.lang='grc';span.title=f.label;line.append(span);}evidence.append(line);}
  for(const b of $('grc-results').querySelectorAll('button'))b.setAttribute('aria-current',String(Number(b.dataset.ordinal)===ordinal));
 }catch(e){if(token===sequence&&selected===entrySeq)status(String(e.message??e));}
}
$('grc-paradigm-details').addEventListener('toggle',async()=>{
 if(!$('grc-paradigm-details').open||!entry)return;
 const current=entrySeq,host=$('grc-entry-paradigms'),head=splitBaillyHead(entry.head).base;if(host.dataset.loaded===String(current))return;host.textContent='Consultando…';
 try{
  const s=await core.status('grc');if(current!==entrySeq)return;if(!s.morphology.installed){host.textContent='Importa Eulexis primero.';return;}
  if(!word.test(head)){host.textContent='No hay consulta monoléxica para esta cabecera.';return;}
  const result=await core.analyze(head,{language:'grc'});if(current!==entrySeq)return;
  if(result.status==='unavailable'){host.textContent=result.error;return;}
  host.dataset.loaded=String(current);mountParadigmCandidates(host,result.candidates,{paradigms,morpheus,language:'grc'});
 }catch(e){if(current===entrySeq)host.textContent=String(e.message??e);}
});
async function copyText(text){try{await navigator.clipboard.writeText(text);status('Copiado.');}catch{status('El navegador no permitió copiar. Selecciona el texto del artículo.');}}
$('grc-copy-head').onclick=()=>{if(entry)void copyText(splitBaillyHead(entry.head).base);};
$('grc-copy-meaning').onclick=()=>{if(entry&&$('grc-meaning').value.trim())void copyText(splitBaillyHead(entry.head).base+' — '+$('grc-meaning').value.trim());};
// Latin reader retains its existing dictionary, copy and translation pipeline.
addEventListener('lexicon:latin-entry',e=>{latinHead=e.detail.head;latinSeq++;$('latin-paradigms').open=false;$('latin-paradigm-list').replaceChildren();});
$('latin-paradigms').addEventListener('toggle',async()=>{
 const panel=$('latin-paradigms'),host=$('latin-paradigm-list'),head=(latinHead??'').replace(/^\d+\s+/u,'').trim(),token=latinSeq;
 if(!panel.open||!head||host.childNodes.length)return;
 if(!/^\p{Script=Latin}[\p{Script=Latin}\p{M}]*$/u.test(head)){host.textContent='Cabecera no monoléxica.';return;}
 host.textContent='Consultando Collatinus…';
 try{const s=await core.status('la');if(!s.morphology.installed)await core.installMorphology('la');
 const result=await core.analyze(head,{language:'la'});if(token!==latinSeq)return;
 if(result.status==='unavailable'){host.textContent=result.error;return;}
 mountParadigmCandidates(host,result.candidates,{paradigms,language:'la'});
 }catch(e){if(token===latinSeq)host.textContent=String(e.message??e);}
});
addEventListener('pagehide',e=>{if(!e.persisted){core.close();paradigms.close();morpheus.close();dictWorker?.terminate();}});
