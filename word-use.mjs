import {concordancePanel} from './concordance.mjs';
import {citation,lemmaKey,corpusUsage} from './corpus-use.mjs';
import {compareHead,spanishPreviews} from './vocabulary-client.mjs';

const relations={obj:'objeto directo',iobj:'objeto indirecto',nsubj:'sujeto',amod:'modificador adjetival',
 nmod:'modificador nominal',advmod:'modificador adverbial',obl:'complemento oblicuo'};
const number=n=>n.toLocaleString('es-ES');
function el(tag,text,cls){
 const node=document.createElement(tag);
 if(text)node.textContent=text;
 if(cls)node.className=cls;
 return node;
}
function link(text,action){
 const button=el('button',text);
 button.type='button';
 button.onclick=action;
 return button;
}
function caption(id,reference){
 const {author,title,locus}=citation(id,reference);
 const box=el('figcaption'),extra=el('details',null,'source-id');
 extra.append(el('summary','Referencia de Perseus'),el('code',id));
 box.append(author+', ',el('cite',title),locus?' '+locus:' · sin localización precisa',extra);
 return box;
}
function quote(lang,id,text,reference,form,start){
 const box=el('figure'),line=el('blockquote');
 line.lang=lang;
 const i=form?start:-1;
 if(i<0)line.textContent=text;
 else line.append(text.slice(0,i),el('mark',form),text.slice(i+form.length));
 box.append(line,caption(id,reference));
 return box;
}
function renderCorpus(host,lang,head,data){
 host.replaceChildren();
 if(!data.count){
  host.append(el('p','Sin apariciones de este lema en la muestra de Perseus.'));
  return;
 }
 host.append(el('h3','Frecuencia en Perseus'),
  el('p',number(data.count)+' de '+number(data.total)+' palabras · puesto '+number(data.rank)),
  el('small','Muestra de UD Perseus. Se agrupan homógrafos y variantes de escritura. El puesto se calcula dentro de esta lengua.'));
 host.append(concordancePanel(lang,head,caption));
 if(data.examples.length){
  host.append(el('h3','Ejemplos'));
  for(const {id,text,reference,form,start} of data.examples)host.append(quote(lang,id,text,reference,form,start));
 }
 host.append(el('h3','Colocaciones'));
 if(!data.pairs.length)host.append(el('small','Sin relaciones léxicas repetidas en la muestra.'));
 for(const {lemma,relation,dependent,hits,sentence} of data.pairs){
  const pair=el('details',null,'word-pair');
  const [a,b]=dependent?[head,lemma]:[lemma,head];
  const summary=el('summary');
  summary.append(el('b',a),' · '+relations[relation]+' de ',el('b',b),' · ×'+hits);
  pair.append(summary,quote(lang,...sentence));
  host.append(pair);
 }
}
function renderSources(section,lang,head,lookup,original,english,french){
 const host=el('details',null,'other-languages');
 host.append(el('summary','Consultar glosas en inglés y francés'));
 section.replaceChildren(host);
 host.append(el('strong','Logeion · Perseus'));
 if(!english)host.append(el('p','Índice inglés no disponible.'));
 else if(!english.definitions.length)host.append(el('p','Sin definición breve para este lema.'));
 else for(const {head,text} of english.definitions){
  const p=el('p');p.lang='en';p.append(el('b',head),' · '+text);host.append(p);
 }
 if(french?.trim()){
  const excerpt=french.trim();
  const line=el('p',excerpt.length>200?excerpt.slice(0,200).replace(/\s+\S*$/u,'')+'…':excerpt);
  line.lang='fr';
  host.append(el('strong',(lang==='la'?'Gaffiot':'Bailly')+' · fragmento'),line);
 }
 host.append(link('Ver original francés · '+(lang==='la'?'Gaffiot':'Bailly'),()=>{
  original.open=true;
  original.querySelector('summary').focus({preventScroll:true});
  original.scrollIntoView({block:'start'});
 }));
 if(!english)return;
 const list=el('div',null,'word-neighbours');
 for(const word of [...english.before,null,...english.after]){
  const item=word?link(word,()=>lookup(word)):el('strong',head);
  item.lang=lang;list.append(item);
 }
 section.append(el('h3','Índice alfabético de Logeion'),list);
}

// A teacher's edited reading takes precedence over the shared school index.
function displaySpanish(lang,head,holder){
 const panel=document.getElementById(lang==='la'?'latin-analysis':'grc-analysis');
 const entries=[...panel.querySelectorAll('.study-heading')].filter(row=>{
  const lemma=row.querySelector('[data-lemma]')?.dataset.lemma;
  return lemma&&lemmaKey(lang,lemma)===lemmaKey(lang,head)&&/^\p{Lu}/u.test(lemma)===/^\p{Lu}/u.test(head);
 });
 const glosses=entries.map(row=>row.querySelector('.study-meaning[lang="es"]')).filter(Boolean);
 const edited=glosses.find(gloss=>gloss.hasAttribute('data-teacher'));
 const spanish=edited?.textContent||[...new Set(glosses.map(g=>g.textContent))].join(' · ');
 const line=el('p',spanish||'Consultando el significado…','primary-meaning');
 line.lang='es';
 holder.replaceChildren(el('small',edited?'Corrección docente':'Significado en español'),line);
 if(!spanish){
  line.textContent='Sin glosa española disponible para este lema.';
  if(document.documentElement.dataset.reference)spanishPreviews(lang,[head]).then(([text])=>{
   if(text)line.textContent=text;
  }).catch(()=>{});
 }
}
addEventListener('lexicon:latin-study',()=>{
 const holder=document.getElementById('latin-spanish');
 if(holder?.dataset.head)displaySpanish('la',holder.dataset.head,holder);
});

// Each selection gets new nodes. Late responses can only update detached nodes.
export function showUsage(lang,value,lookup,french){
 const head=value.trim().replace(/^\d+\s+|[,;:]+$/gu,'').trim();
 const details=document.getElementById(lang==='la'?'latin-use':'grc-use');
 const holder=document.getElementById(lang==='la'?'latin-spanish':'grc-spanish');
 holder.dataset.head=head;
 displaySpanish(lang,head,holder);
 const original=document.getElementById(lang==='la'?'article-original':'grc-entry-article-original');
 const summary=el('summary','Uso y fuentes · '+head);
 const corpus=el('section','Consultando Perseus…'),sources=el('section','Consultando fuentes…');
 details.open=false;
 details.replaceChildren(summary,corpus,sources);
 corpusUsage(lang,head).then(data=>{
  if(data.count)summary.textContent='Uso y fuentes · '+number(data.count)+(data.count===1?' aparición':' apariciones')+' en Perseus';
  renderCorpus(corpus,lang,head,data);
 }).catch(()=>{corpus.textContent='No se pudo cargar la muestra de Perseus.';});
 // Sorting the large alphabetical index is only necessary on first expansion.
 details.ontoggle=()=>{
  if(!details.open)return;
  details.ontoggle=null;
  if(!document.documentElement.dataset.reference){
   sources.textContent='La comparación de fuentes requiere la edición con índices locales.';
   return;
  }
  compareHead(lang,head).catch(()=>null).then(english=>{
   renderSources(sources,lang,head,lookup,original,english,french);
  });
 };
}
