import {compact} from './reading-groups.mjs';
import {latinDisplay,latinSpellings} from './latin-display.mjs';
import {schoolLines} from './school-analysis.mjs';
import {vocabulary,spanishPreviews} from './vocabulary-client.mjs';
import {fold} from './core.mjs';
import {foldGreekSearch} from './greek-query.mjs';

const element=(tag,text,cls)=>{
  const e=document.createElement(tag);
  if(text)e.textContent=text;
  if(cls)e.className=cls;
  return e;
};
export function logeionURL(input,form=false){
  return 'https://logeion.uchicago.edu/'+(form?'morpho/':'')+encodeURIComponent(input.normalize('NFC'));
}
function logeion(input,form){
  const link=element('a',form?'Analizar en Logeion ↗':'Logeion ↗','logeion');
  link.href=logeionURL(input,form);
  link.target='_blank';link.rel='noopener noreferrer';
  link.setAttribute('aria-label',(form?'Analizar ':'Consultar ')+input+' en Logeion. Se abre otra pestaña.');
  return link;
}
function readingButton(line,container){
  const b=element('button',line.text,'school-reading');
  b.type='button';b.setAttribute('aria-pressed','false');
  b.addEventListener('click',()=>{
    const selected=b.getAttribute('aria-pressed')==='true';
    for(const other of container.querySelectorAll('.school-reading[aria-pressed=true]'))other.setAttribute('aria-pressed','false');
    b.setAttribute('aria-pressed',String(!selected));
  });
  return b;
}
export async function collectStudy(lexicon,analysis){
  const {candidates,language}=analysis;
  const [results,citations]=await Promise.all([
    vocabulary([analysis],language),
    language==='la'?lexicon.schoolCitations(candidates.slice(0,100)).catch(()=>[]):[]
  ]);
  const rows=results.rows[0];
  const extra=[...new Set(rows.filter(r=>r.index==null).map(r=>r.lemma))];
  const matches=extra.length?await lexicon.core.lookupMany(extra,{language}).catch(()=>[]):[];
  const spellings=language==='la'?await latinSpellings(lexicon.core,rows.map(r=>r.lemma)):null;
  return {rows,spellings,errors:results.errors,citations,extraHits:matches.flatMap(m=>m.hits)};
}

export function paintStudy(container,analysis,study,{correction=()=>null}={}){
  const {language,input,candidates}=analysis;
  const {rows,citations,errors}=study;
  const panel=element('section',null,'study-panel');
  const top=element('div',null,'study-title');
  top.append(element('h2','Análisis morfológico'),element('span',input,'studied-form'),logeion(input,true));
  panel.append(top);
  if(!rows.some(r=>r.meaning&&!r.provisional&&(!r.meaningLanguage||r.meaningLanguage==='es')))
    panel.append(element('p','Sin glosa escolar en español para esta forma.'));
  const variants=element('details',null,'study-variants');
  variants.append(element('summary','Otras grafías y acentos'));
  const strict=rows.some(r=>candidates[r.index]?.exact===true);
  const seen=new Set();
  for(const row of rows){
    const c=candidates[row.index];
    const heading=element('div',null,'study-heading');
    const display=value=>language==='la'?latinDisplay(value,row.lemma,study.spellings?.get(row.lemma)):value;
    const head=element('strong',display(row.lemma));head.lang=language;
    const corrected=c&&correction(c);
    const meaning=corrected||(row.note?row.meaning+' ('+row.note+')':row.meaning);
    const source=corrected?'Corrección docente':[row.source,c?.via?'Variante de '+c.via:'',row.credit].filter((v,i,a)=>v&&a.indexOf(v)===i).join(' · ');
    const key=[row.index,row.lexicalId,row.lemma,meaning].join('|');
    if(seen.has(key))continue;
    seen.add(key);
    head.dataset.lemma=row.lemma;
    heading.append(head);
    if(meaning){
      const gloss=element('span',meaning,'study-meaning');
      gloss.lang=corrected?'es':row.provisional?'':row.meaningLanguage??'es';
      if(corrected)gloss.dataset.teacher='';
      if(gloss.lang==='en'){
        const foreign=element('details',null,'study-gloss');
        foreign.append(element('summary','Glosa en inglés'),gloss);
        heading.append(foreign);
      }else heading.append(gloss);
    }
    heading.append(element('small',source),logeion(row.lemma,false));
    const box=element('div',null,'study-entry');
    box.append(heading);
    if(!corrected&&row.senses){
      const uses=element('details',null,'study-gloss'),list=element('ol');
      for(const {meaning,phrase,translation} of row.senses){
        const item=element('li'),example=element('i',phrase);
        example.lang=language;
        item.append(element('strong',meaning),' · ',example,' «'+translation+'»');
        list.append(item);
      }
      uses.append(element('summary','Acepciones y ejemplos de uso'),list);
      box.append(uses);
    }
    const lines=schoolLines(language,row,c??row,citations[row.index]??row.info);
    const groups=compact(lines);
    let choices=box;
    if(groups.length<lines.length){
      for(const text of groups)box.append(element('p',display(text)));
      choices=element('details');
      choices.append(element('summary','Elegir entre las '+lines.length+' lecturas'));
      box.append(choices);
    }
    for(const line of lines)choices.append(readingButton({...line,text:display(line.text)},panel));
    if(!lines.length){
      box.append(element('small','Lema de respaldo. No hay análisis flexivo confirmado.'));
    }
    if(!corrected&&row.detail&&row.detail!==meaning){
      const more=element('details',null,'study-gloss');
      more.append(element('summary',row.senses?'Glosa de origen':'Más significados'),element('p',row.detail));
      box.append(more);
    }
    (strict&&c?.exact===false?variants:panel).append(box);
  }
  if(variants.children.length>1)panel.append(variants);
  if(panel.querySelectorAll('.school-reading').length>1)
    top.after(element('small','Pulsa una lectura para subrayarla en tu análisis.','study-help'));
  if(!rows.length)panel.append(element('p','Sin análisis local de esta forma.'));
  if(analysis.status==='unavailable'||errors.length){
    const notice=element('details',null,'study-warning');
    notice.append(element('summary','Alguna fuente no está disponible'),element('p',[analysis.error,...errors].filter(Boolean).join(' · ')));
    panel.append(notice);
  }
  container.replaceChildren(panel);
}
const clip=(text,n=100)=>text.length>n?text.slice(0,n).replace(/\s+\S*$/u,'')+'…':text;
export async function articlePreview(core,hit,language){
  const entry=await core.entry(hit.ordinal,{language,meanings:true});
  const latin=language==='la';
  const grammar=latin?[...entry.grammar.map(g=>g.value),...entry.genders].join(', '):
    entry.nominal.map(n=>n.text).join(' ')||entry.forms.slice(0,2).map(f=>f.value).join(', ');
  return {...hit,grammar:clip(grammar,62)};
}
export async function suggestions(lexicon,queries,language){
  const {core}=lexicon;
  const query=queries[0];
  if(!query)return [];
  const heads=await core.suggest(queries,{language,limit:8}).catch(()=>[]);
  const normalize=language==='la'?fold:foldGreekSearch;
  let entries=heads;
  if(query.length>=3&&!heads.some(h=>normalize(h.head)===normalize(query))){
    // A word ending can eliminate every prefix match. Look up the actual form as well.
    const result=await lexicon.search(query,{language}).catch(()=>null);
    const forms=result?.hits??[];
    entries=[...new Map([...forms,...heads].map(r=>[r.ordinal,r])).values()].slice(0,8);
  }
  const [results,glosses]=await Promise.all([
    Promise.all(entries.map(h=>articlePreview(core,h,language).catch(()=>h))),
    spanishPreviews(language,entries.map(h=>h.head)).catch(()=>[])
  ]);
  return results.map((h,i)=>({...h,preview:clip(glosses[i]||'Sin glosa escolar') }));
}

export async function addSchoolPreviews(container,hits,language){
  if(hits.length<2)return;
  const buttons=Array.from(container.children);
  const texts=await spanishPreviews(language,hits.map(h=>h.head)).catch(()=>[]);
  texts.forEach((text,i)=>{
    if(text&&buttons[i]?.isConnected)buttons[i].append(element('small',clip(text)));
  });
}
