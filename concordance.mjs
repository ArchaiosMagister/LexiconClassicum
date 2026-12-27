import {citation,concordance} from './corpus-use.mjs';

const categories={
 ADJ:'adjetivo',ADP:'adposición',ADV:'adverbio',AUX:'auxiliar',CCONJ:'conjunción coordinante',
 DET:'determinante',INTJ:'interjección',NOUN:'sustantivo',NUM:'numeral',PART:'partícula',
 PRON:'pronombre',PROPN:'nombre propio',SCONJ:'conjunción subordinante',VERB:'verbo',X:'categoría sin determinar'
};
const features={
 Case:{Nom:'nominativo',Voc:'vocativo',Acc:'acusativo',Gen:'genitivo',Dat:'dativo',Abl:'ablativo',Loc:'locativo'},
 Gender:{Fem:'femenino',Masc:'masculino',Neut:'neutro'},
 Number:{Sing:'singular',Plur:'plural',Dual:'dual'},
 Person:{1:'1.ª persona',2:'2.ª persona',3:'3.ª persona'},
 VerbForm:{Inf:'infinitivo',Part:'participio',Conv:'converbo',Fin:'forma personal'},
 Mood:{Ind:'indicativo',Sub:'subjuntivo',Opt:'optativo',Imp:'imperativo'},
 Tense:{Pres:'presente',Past:'pasado',Fut:'futuro',Pqp:'pluscuamperfecto'},
 Aspect:{Imp:'aspecto imperfectivo',Perf:'aspecto perfectivo',Prosp:'aspecto prospectivo'},
 Voice:{Act:'voz activa',Pass:'voz pasiva',Mid:'voz media'},
 Degree:{Cmp:'comparativo',Sup:'superlativo',Abs:'superlativo absoluto'}
};
export function describeTag(tag){
 const [category,...traits]=tag.split('|');
 return [categories[category],...traits.map(trait=>{
  const [name,value]=trait.split('=');
  return features[name]?.[value];
 })].filter(Boolean);
}
function element(tag,text){
 const node=document.createElement(tag);
 if(text)node.textContent=text;
 return node;
}
function action(text,run){
 const button=element('button',text);
 button.type='button';button.onclick=run;
 return button;
}
export function concordancePanel(lang,head,caption){
 const details=element('details'),host=element('div');
 details.className='concordance';
 details.append(element('summary','Concordancias'),host);
 async function load(){
  if(!details.open||host.childNodes.length)return;
  host.textContent='Buscando pasajes…';
  try{
   const rows=await concordance(lang,head);
   for(const row of rows){
    const {author,title}=citation(row.id);
    row.author=author;
    row.work=author+' · '+title;
    row.analysis=describeTag(row.tag);
   }
   render(host,lang,rows,caption);
  }catch{
   host.replaceChildren(element('p','No se pudo abrir el índice de concordancias.'),action('Reintentar',()=>{
    host.replaceChildren();void load();
   }));
  }
 }
 details.ontoggle=load;
 return details;
}
function render(host,lang,rows,caption){
 const filters=element('div'),results=element('div'),pager=element('div');
 filters.className='corpus-filters';pager.className='corpus-actions';
 const status=element('p');status.setAttribute('role','status');
 let matches=rows,page=0;
 const size=5;
 function filter(label,values){
  const wrapper=element('label',label),select=element('select');
  select.setAttribute('aria-label',label);
  select.add(new Option('Sin filtro',''));
  for(const item of [...new Set(values)].sort((a,b)=>a.localeCompare(b,lang==='la'?'es':'el')))select.add(new Option(item,item));
  select.onchange=update;wrapper.append(select);filters.append(wrapper);
  return select;
 }
 const writer=filter('Autor',rows.map(r=>r.author));
 const work=filter('Obra',rows.map(r=>r.work));
 const form=filter('Forma',rows.map(r=>r.form));
 const trait=filter('Rasgo',rows.flatMap(r=>r.analysis));
 const reset=action('Quitar filtros',()=>{writer.value=work.value=form.value=trait.value='';update();});
 const prev=action('Anterior',()=>{page--;paint();results.scrollIntoView({block:'start'});});
 const next=action('Siguiente',()=>{page++;paint();results.scrollIntoView({block:'start'});});
 pager.append(prev,next);
 host.replaceChildren(filters,reset,status,results,pager);
 function update(){
  matches=rows.filter(r=>(!writer.value||r.author===writer.value)&&(!work.value||r.work===work.value)&&(!form.value||r.form===form.value)&&(!trait.value||r.analysis.includes(trait.value)));
  page=0;paint();
 }
 function paint(){
  const start=page*size,visible=matches.slice(start,start+size);
  prev.disabled=!page;next.disabled=start+size>=matches.length;
  pager.hidden=matches.length<=size;
  status.textContent=matches.length?'Apariciones '+(start+1)+'–'+(start+visible.length)+' de '+matches.length:'No hay coincidencias con estos filtros.';
  results.replaceChildren();
  for(const r of visible){
   const box=element('figure'),line=element('blockquote'),answer=element('details');
   line.lang=lang;
   line.append(r.text.slice(0,r.start),element('mark',r.form),r.text.slice(r.start+r.form.length));
   answer.append(element('summary','Ver análisis'),element('p',r.form+' · '+r.analysis.join(', ')));
   box.append(line,caption(r.id,r.reference),answer);
   results.append(box);
  }
 }
 paint();
}
