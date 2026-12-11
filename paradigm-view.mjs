import {latinEngineParts} from './latin-enunciation.mjs';

// A read-only view, reusable by host apps. No result or source ID is selected automatically.
const labels={present:'Presente',future:'Futuro',aorist:'Aoristo',perfectActive:'Perfecto activo',perfectMiddlePassive:'Perfecto medio-pasivo',aoristPassive:'Aoristo pasivo'};
const $=(tag,text,className)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(className)n.className=className;return n;};
const button=(text,action)=>{const n=$('button',text);n.type='button';n.onclick=action;return n;};
export function candidateLabel(c){return c.lemma??([...(c.prefixes??[]),c.baseLemma].filter(Boolean).join(' + ')||c.rawLemma||'Identidad sin lema');}
function form(value,language){const n=$('span',value,'lex-form');n.lang=language==='grc'?'grc':'la';return n;}
function readingText(r){return [r.effectiveMorphology||r.raw||r.sourceTag||'Etiqueta '+(r.sourceTagId??'—'),...(r.dialects??[])].filter(Boolean).join(' · ');}
function variants(parent,rows,language){
 if(!rows.length){parent.append($('span','—','lex-muted'));return;}
 const seen=new Set();
 for(const r of rows){
  const key=JSON.stringify([r.surface,r.voices,r.dialects,r.genders,r.numbers]);if(seen.has(key))continue;seen.add(key);
  const n=$('span',null,'lex-variant');n.append(form(r.surface,language));const d=[...(r.dialects??[])];if(d.length)n.append($('small',d.join(', ')));if(r.editorialCorrection)n.append($('small',r.editorialCorrection.id));parent.append(n);
 }
}
function partsTable(parts){
 const t=$('table',null,'lex-forms-table'),body=$('tbody');t.append(body);
 for(const [key,label] of Object.entries(labels)){
  const tr=$('tr'),th=$('th',label),td=$('td');th.scope='row';if(key!=='present')tr.dataset.expandedOnly='';variants(td,parts[key]??[],'grc');tr.append(th,td);body.append(tr);
 }
 return t;
}
function rawTable(host,readings,language){const table=$('table',null,'lex-forms-table'),body=$('tbody');table.append(body);for(const r of readings){const row=$('tr'),surface=$('td'),tag=$('td',readingText(r));surface.append(form(r.surfaceUnicode??r.surface??'',language));if(r.editorialCorrection||r.sourceOrthography){const original=r.originalReading;tag.append($('small',' · '+(r.editorialCorrection?.id??r.sourceOrthography.id)));if(original){const proof=$('details');proof.append($('summary','Lectura original'),form(original.surface,language),$('small',' · '+(original.raw??original.sourceTag??'')+' · '+(original.sourceTag??'')+' · ID '+original.sourceTagId));tag.append(proof);}}row.append(surface,tag);body.append(row);}host.append(table);}
export function mountParadigmCandidates(host,candidates,{lexicon,language='grc',openSingle=false}={}){
 host.replaceChildren();if(!Array.isArray(candidates)||!candidates.length){host.append($('p','Sin identidades morfológicas disponibles.','lex-muted'));return;}
 for(const c of candidates){
  const details=$('details',null,'lex-paradigm'),summary=$('summary');summary.append(form(candidateLabel(c),language),$('small',c.source+' · '+(c.homograph?'homógrafo '+c.homograph+' · ':'')+'ID '+(c.sourceId??'—')));details.append(summary);
  const content=$('div',null,'lex-paradigm-content');details.append(content);host.append(details);
  let loaded=false;
  async function load(){
   if(!details.open||loaded)return;loaded=true;content.textContent='Consultando…';
   try{
    if(c.sourceId==null)throw Error('La lectura no incluye identidad original.');
    const {original:p,generated:m,effective}=await lexicon.forCandidate(c,{limit:80,generated:{limit:1}});
    const available=['ok','no-readings'].includes(p.status);
    content.replaceChildren($('small',available?(p.source==='Collatinus'?'Collatinus · formas generadas por el motor':'Eulexis · formas registradas por el motor'):(p.error??'Sin paradigma disponible ('+p.status+').')));
    if(!available)loaded=false;
    if(p.principalParts&&Object.values(p.principalParts).some(a=>a.length))content.append(partsTable(p.principalParts));
    if(p.source==='Collatinus'){
     const slots=latinEngineParts(effective??p);
     for(const [key,label] of Object.entries({present:'Presente',perfect:'Perfecto',supine:'Supino',participle:'Participio de perfecto'})){
      if(!slots[key].length)continue;
      const row=$('div',null,'lex-genitives');row.append($('strong',label+' '));variants(row,slots[key],'la');content.append(row);
     }
    }
    if(p.genitives?.length){const div=$('div',null,'lex-genitives');div.append($('strong','Genitivos '));variants(div,p.genitives,'grc');content.append(div);}
    if(effective?.excludedReadings?.length){const rejected=$('details');rejected.append($('summary','Lecturas originales excluidas ('+effective.excludedReadings.length+')'));rawTable(rejected,effective.excludedReadings,language);content.append(rejected);}
    if(effective?.editorialCoverage==='requires-complete-native-inventory')content.append($('small','Enmienda editorial pendiente de verificar el inventario completo.','lex-muted'));
    if(p.total){
     const displayRows=effective?.readings??p.readings;
     const full=$('details',null,'lex-all-forms');full.append($('summary','Formas y lecturas ('+p.total+' originales'+(effective?.editorialCorrections?' · enmiendas en la página':'')+')'));content.append(full);
     const rows=$('div');full.append(rows);let offset=0,busy=false;
     const more=button('Más formas',async()=>{
      if(busy)return;busy=true;more.disabled=true;
      try{if(language==='grc'){const n=await lexicon.paradigms.forCandidate(c,{offset,limit:80});if(n.status!=='ok')throw Error(n.error??'No disponible');const e=await lexicon.paradigms.effectiveForCandidate(c,{offset,limit:80},n);rawTable(rows,e.readings,language);offset=n.nextOffset;}else{rawTable(rows,displayRows.slice(offset,offset+80),language);offset=offset+80<displayRows.length?offset+80:null;}more.hidden=offset===null;}
      catch(e){rows.append($('p',String(e.message??e),'lex-muted'));}
      finally{busy=false;more.disabled=false;}
     });
     rawTable(rows,language==='grc'?displayRows:displayRows.slice(0,80),language);offset=language==='grc'?p.nextOffset:displayRows.length>80?80:null;more.hidden=offset===null;full.append(more);
    }
    if(m){
     if(m.status==='ok'){
      const section=$('details',null,'lex-generated');section.append($('summary','Morpheus · variantes generadas'),$('p','Candidatos por grafía, no formas certificadas ni equivalencia entre homógrafos.','lex-muted'));
      for(const g of m.groups){const heading=$('div',null,'lex-source-group');heading.append(form(g.lemma,'grc'),$('small',g.rawLemma));section.append(heading,partsTable(g.principalParts));}
      if(m.skippedRecords)section.append($('small',m.skippedRecords+' registros omitidos por el motor nativo.'));
      content.append(section);
     }else if(m.status==='unavailable')content.append($('small','Morpheus no disponible: '+m.error,'lex-muted'));
    }
   }catch(e){content.append($('p',String(e.message??e),'lex-muted'));loaded=false;}
  }
  details.addEventListener('toggle',load);
  if(openSingle&&candidates.length===1&&c.lemmaStatus!=='decomposed')details.open=true;
 }
}
