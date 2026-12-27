import {predict} from './probability.mjs';
// Scrinium 69bdc29 · reglas para lecturas nuevas de F04.
// Las selecciones conservan la identidad y las alternativas del lector latino.
// Las sugerencias de Lexicon solo se cotejan en la misma posición del original.
const normal = value => String(value ?? '').normalize('NFD').replace(/\p{M}/gu,'')
  .toLowerCase().replace(/æ/g,'ae').replace(/œ/g,'oe').replace(/j/g,'i').replace(/v/g,'u');
const lemma = c => normal(c?.lemma).split(',')[0].replace(/\d+$/u,'');
const chosen = t => t?.cands?.find(c => t.sel && c.lid === t.sel.lid);
const word = t => normal(t?.w);
const locked = t => t?.teacherEdited || t?.locked || t?.manual || t?.lexLocked;
const upper = t => /^\p{Lu}/u.test(t?.w || '');
const finite = m => / de (indicativo|subjuntivo|imperativo) /u.test(m);
const indicative = m => / de (indicativo|subjuntivo) /u.test(m);
const inf = 'infinitivo de presente activo';
const one = a => a.length === 1 ? a[0] : undefined;
const position = t => [t.s,t.e,t.w].join('|');
const governs = new Set(('possum debeo soleo coepi coepio incipio desino conor constituo instituo statuo decerno '+
  'uolo nolo malo cupio audeo paro iubeo cogo sino prohibeo ueto patior licet oportet decet iuuo libet '+
  'scio memini dico puto credo nego existimo arbitror uideor uideo audio spero polliceor impero '+
  'consuesco erubesco desisto gaudeo studeo disco doceo quaero opto postulo pergo festino contendo ualeo adsuesco assuesco desidero nescio fateor profiteor').split(' ').map(normal));
const boundary = /^(quod|quia|sed|autem|tamen|cum|si|nisi|ne|dum|ubi|ut|qui|quae|quam|quem|cui|quo|quibus|quoniam|itaque|ergo)$/u;
const second = /^(tu|uos|tibi|uobis|tuus|uestra)$/u;
const title = /^(consul|praetor|proconsul|quaestor|dux|rex|imperator|legatus|tribunus|dictator|pontifex|censor)$/u;
const praenomen = /^(A|Ap|C|Cn|D|K|L|M|Mam|N|P|Q|Ser|Sex|Sp|T|Ti)$/u;
const regimes = new Map([
 ...'ad ante apud inter per post propter contra trans ob circa extra intra praeter supra'.split(' ').map(x=>[x,'acusativo']),
 ...'a ab abs e ex de cum sine pro'.split(' ').map(x=>[x,'ablativo'])
]);
const grammaticalCase = m => m?.match(/\b(nominativo|genitivo|dativo|acusativo|ablativo|vocativo)\b/u)?.[1];
const number = m => m?.match(/\b(singular|plural)\b/u)?.[1];
function agrees(m,t){
 const other=t?.sel?.morpho, cas=grammaticalCase(other);
 if (!cas || cas!==grammaticalCase(m) || !number(m) || number(other)!==number(m)) return false;
 const g=chosen(t)?.im?.match(/, ([mfn])\./u)?.[1];
 return !g || m.includes(({m:'masculino',f:'femenino',n:'neutro'})[g]);
}
function supportsInfinitive(ts,i,text){
 // No se convierte toda terminación -re. Exigir un regente o un infinitivo
 // coordinado. El perfecto sincopado de tercera plural también termina en -ere.
 const here=ts[i];
 if (second.test(word(ts[i-1])) || second.test(word(ts[i+1]))) return;
 // Elipsis con dos sujetos contrapuestos y un único regente de hábito.
 // Se exigen un infinitivo paralelo y un cambio explícito de sujeto.
 const prior=ts.slice(Math.max(0,i-12),i).filter(u=>u.sent===here.sent);
 // «Satis habeo» puede regir el infinitivo después de una enumeración
 // de complementos en el mismo caso, incluso con una coma interior.
 const satis=prior.findLastIndex((u,k)=>k>0 && word(prior[k-1])==='satis' &&
   lemma(chosen(u))==='habeo' && indicative(u.sel?.morpho||''));
 if(satis>0 && !prior.slice(satis-1).some(locked)){
  const tail=prior.slice(satis+1);
  const items=tail.slice(-3), cas=grammaticalCase(items[0]?.sel?.morpho);
  if(items.length===3 && cas && /que$/u.test(word(items[2])) &&
     items.every(x=>chosen(x)?.pos==='n' && grammaticalCase(x.sel?.morpho)===cas) &&
     tail.every(x=>!finite(x.sel?.morpho||'') && !boundary.test(word(x)) && !second.test(word(x))) &&
     /^[\p{L}\p{M}\s,]+$/u.test(text.slice(prior[satis-1].s,here.s)))return prior[satis];
 }
 const contrast=prior.findLastIndex(u=>/^(tu|ego|nos|uos)$/u.test(word(u)));
 if(contrast>1 && !prior.some(locked) &&
    /^,\s*$/u.test(text.slice(prior[contrast-1].e,prior[contrast].s)) &&
    prior.slice(contrast+1).every(u=>!finite(u.sel?.morpho||'')&&!boundary.test(word(u)))){
  const verb=prior.slice(0,contrast).findLastIndex(u=>indicative(u.sel?.morpho||''));
  if(verb>0 && /^(soleo|adsuesco|assuesco)$/u.test(lemma(chosen(prior[verb]))) &&
     prior.slice(0,verb).some(u=>u.sel?.morpho?.startsWith('infinitivo')))return prior[verb];
 }
 for (const dir of [-1,1]){
  let link=false, commas=0, disjunction=false;
  for(let j=i+dir; j>=0 && j<ts.length && Math.abs(j-i)<=12; j+=dir){
   const t=ts[j], w=word(t), gap=text.slice(ts[Math.min(j,j-dir)].e,ts[Math.max(j,j-dir)].s);
   if(t.sent!==here.sent || locked(t) || !/^[\s,]+$/u.test(gap) || second.test(w)) break;
   if(gap.includes(',') && ++commas>2) break;
   const near=Math.abs(j-i)===1;
   if(boundary.test(w) && !(w==='cum' && chosen(t)?.pos?.includes('r'))){
    // Infinitivo anticipado delante de ut + negación + verbo modal.
    if(near && dir===1 && w==='ut' && word(ts[j+1])==='non' && lemma(chosen(ts[j+2]))==='possum')continue;
    break;
   }
   const c=chosen(t), m=t.sel?.morpho || '';
   if(link && m.startsWith('infinitivo') && !commas) return t;
   // Una disyunción puede comenzar tras la coma que separa dos miembros.
   if(dir===-1 && commas===1 && gap.includes(',') && /^(aut|uel)$/u.test(word(ts[j+1])))disjunction=true;
   if(disjunction && commas===1 && m.startsWith('infinitivo'))return t;
   if(!commas && (/^(et|ac|atque|aut|uel|neque)$/u.test(w) || /que$/u.test(w) && !/^(quoque|itaque|ubique|atque|quisque|utroque)$/u.test(w))) link=true;
   const gov=governs.has(lemma(c));
   const prep=ts[j-1];
   const phrase=(lemma(c)==='habeo' && word(prep)==='satis' && prep.sent===t.sent) ||
    (t.sum && dir===-1 && (word(ts[j+1])==='in' && word(ts[j+2])==='animo' ||
     ts[j+1]?.sel?.morpho?.startsWith('genitivo') && chosen(ts[j+1])?.pos==='n' && i-j<=4));
   if((gov && (indicative(m)||m.startsWith('infinitivo')||m.startsWith('participio')) || phrase && indicative(m))){
    if(phrase && !commas)return t;
    const vocative=commas===2 && Math.abs(j-i)===2 &&
     ts[i+dir].cands?.some(x=>x.morphos.includes('vocativo singular'));
    if(vocative && !link)return t;
    if(commas && !(commas===2 && !link && /^(memini|dico|puto|credo|audio|uideo)$/u.test(lemma(c)))) break;
    // Infinitivos a ambos lados de un mismo regente, con -que en el
    // primer complemento del segundo miembro.
    if(dir===-1 && !commas && link && gov && indicative(m) && prep?.sent===here.sent &&
       prep.sel?.morpho?.startsWith('infinitivo') && /^\s+$/u.test(text.slice(prep.e,t.s)))return t;
    if(link && !/^(iuuo|licet|oportet|possum|soleo|debeo|coepio|uolo|nolo|malo)$/u.test(lemma(c))) break;
    return t;
   }
   if(finite(m) || (link && commas && !(disjunction && commas===1))) break;
  }
 }
}
function select(t,c,m,reason){
 if(!c || c.lid==null || !c.morphos.includes(m))return t;
 if(c.lid===t.sel?.lid && t.sel.morpho===m)return t;
 return {...t,sel:{...t.sel,lid:c.lid,morpho:m},lemma:c.lemma,proper:c.proper,
  cat:c.cats?.[0] || c.pos,lplain:lemma(c),sum:lemma(c)==='sum',rows:c.lid===t.sel?.lid?t.rows:[],
  latinEvidence:{reason,certified:false}};
}
function pick(ts,i,text,alt){
 const t=ts[i], c=chosen(t), m=t.sel?.morpho || '';
 if(!c || c.lid==null || locked(t) || t.aux || t.language==='grc')return t;
 const prev=ts[i-1],next=ts[i+1];
 const before=prev && text.slice(prev.e,t.s),after=next && text.slice(t.e,next.s);
 const left=/^\s+$/u.test(before)?prev:null,right=/^\s+$/u.test(after)?next:null;
 const lc=chosen(alt), match=lc && t.cands.find(x=>x.lid===lc.lid && lemma(x)===lemma(lc));
 const suggestion=match?.morphos.includes(alt?.sel?.morpho) && alt.sel.morpho;
 const w=word(t);
 // A title with a personal genitive after the copula (BC 1.8).
 if(w==='legatus' && i>=3 && !ts.slice(i-3,i).some(locked) &&
    /^pater\s+caesaris\s+erat\s+legatus$/u.test(normal(text.slice(ts[i-3].s,t.e)))){
  const noun=one(t.cands.filter(x=>lemma(x)==='legatus'&&x.pos==='n'));
  const nom=one(noun?.morphos.filter(x=>/^nominativo.*singular$/u.test(x))??[]);
  if(nom)return select(t,noun,nom,'cargo con genitivo de persona');
 }
 // Abreviaturas y secuencias de nombres. Una mayúscula aislada no basta.
 const prefix=praenomen.test(prev?.w) && /^\.\s*$/u.test(before);
 if(praenomen.test(t.w) && /^\.\s*$/u.test(after) && upper(next)){
  const cas=regimes.get(word(left)) || grammaticalCase(next.sel?.morpho);
  const form=one(c.morphos.filter(x=>x.startsWith(cas+' ')));
  if(form)return select(t,c,form,'abreviatura');
 }
 if(upper(t)){
  const names=t.cands.filter(x=>x.proper && x.pos==='n');
  const apposition=[left,right].find(n=>title.test(lemma(chosen(n))));
  const inName=prefix || apposition || [left,right].some(n=>upper(n) && chosen(n)?.proper && chosen(n)?.pos==='n');
  const name=one(names);
  // Evitar que la ciudad de destino se convierta en el segundo nombre
  // del sujeto, o que el gentilicio de un cargo se trate como cognomen.
  const neighbor=[left,right].find(n=>upper(n) && chosen(n)?.proper);
  const mismatch=neighbor && grammaticalCase(neighbor.sel?.morpho) &&
    !name?.morphos.some(f=>grammaticalCase(f)===grammaticalCase(neighbor.sel.morpho));
  const ethnic=c.pos==='a' && /^(romanus|graecus|gallus|poenus|latinus|africanus|hispanus|carthaginiensis)$/u.test(lemma(c));
  if(name && inName && (prefix || !mismatch && !(ethnic && apposition)) && !/^(primum|primo|paulum|postea|antea|olim|magis|interim|inde|tum|cum|post|ante|ubi|dum|ita|hic|haec|quod|quae|sed|iam|nunc|deinde|subito)$/u.test(w)){
   const cas=regimes.get(word(left)) || (prefix && regimes.get(word(ts[i-2]))) || grammaticalCase(apposition?.sel?.morpho)
    || (chosen(left)?.proper && grammaticalCase(left.sel?.morpho));
   if(c===name && m.startsWith('genitivo') && !prefix && !regimes.has(word(left)))return t;
   const form=one(name.morphos.filter(x=>x.startsWith(cas+' ') &&
    (!apposition || number(x)===number(apposition.sel?.morpho)))) || (c===name?m:one(name.morphos));
   if(form)return select(t,name,form,'nombre en contexto');
  }
  if(c.proper && c.pos==='n')return t;
  if(c.proper && (!prev || prev.sent!==t.sent) && /^(inde|tum|ubi|iam|nunc|deinde|subito)$/u.test(w)){
   const adv=one(t.cands.filter(x=>x.pos==='d'&&!x.proper));
   if(adv)return select(t,adv,adv.morphos[0],'adverbio inicial');
  }
 }
 if(t.group && !m.startsWith('participio'))return t;
 // Régimen verbal. Conservar una lectura personal explícita si hay sujeto
 // de segunda persona o si solo se dispone de una terminación ambigua.
 if(c.morphos.includes(inf) && /pasivo, 2ª pers\. singular/u.test(m)){
  const gov=supportsInfinitive(ts,i,text);
  if(gov){
   // La caída de un astro corresponde al compuesto de cado.
   const sunset=lemma(c)==='occido' && /^(sol|luna|sidus|stella)$/u.test(lemma(chosen(left))) &&
    left.sel?.morpho?.startsWith('nominativo') && one(t.cands.filter(x=>lemma(x)==='occido' &&
      x.morphos.includes(inf) && /occasum/u.test(normal(x.im))));
   return {...select(t,sunset||c,inf,'régimen verbal'),infinitiveEvidence:{governor:gov.w,start:gov.s,certified:false}};
  }
  // Adjetivo neutro con genitivo interpuesto en una frase nominal.
  const head=ts[i+2];
  if((!prev || prev.sent!==t.sent) && right?.sel?.morpho?.startsWith('genitivo') &&
     chosen(head)?.pos==='n' && /, n\./u.test(chosen(head).im) && head.sent===t.sent &&
     head.sel?.morpho?.startsWith('nominativo') && /^\s+$/u.test(text.slice(right.e,head.s)) &&
     (ts[i+3]?.sent!==t.sent || word(ts[i+3])==='sed')){
   const pair=one(t.cands.flatMap(x=>x.pos==='a'?x.morphos.filter(y=>agrees(y,head)).map(y=>[x,y]):[]));
   if(pair)return select(t,...pair,'adjetivo con genitivo interpuesto');
  }
 }
 if(!m.startsWith('infinitivo') && /^(esse|posse|ferre|ire|dare|uelle|nolle|malle|fieri)$/u.test(w) &&
    !c.proper && !t.group && !locked(t)){
  const verb=one(t.cands.filter(x=>x.pos==='v' && x.morphos.includes(inf)));
  if(verb && supportsInfinitive(ts,i,text))return select(t,verb,inf,'infinitivo irregular con regente');
 }
 // Collatinus consigna fieri en el enunciado de fio, pero en algunas
 // versiones solo devuelve para la forma el imperativo de segunda persona.
 if(w==='fieri' && lemma(c)==='fio' && /\bfieri\b/u.test(normal(c.im)) && supportsInfinitive(ts,i,text)){
  const form='infinitivo de presente pasivo';
  const restored={...c,morphos:[...new Set([...c.morphos,form])]};
  return select({...t,cands:t.cands.map(x=>x===c?restored:x)},restored,form,'infinitivo documentado de fio');
 }
 // Un nombre en plural al comienzo de oración puede coincidir con una
 // segunda persona. Comprobar el infinitivo y el modal en tercera plural.
 if(m.includes('2ª pers. singular') && (!prev || prev.sent!==t.sent) && chosen(right)?.morphos.includes(inf)){
  const clause=ts.slice(i+1,i+7).filter(u=>u.sent===t.sent);
  const predicate=clause.find(u=>indicative(u.sel?.morpho||'') && !chosen(u)?.morphos.includes(inf));
  const noun=one(t.cands.filter(x=>x.pos==='n' && !x.proper && x.morphos.includes('nominativo plural')));
  if(noun && predicate?.sel?.morpho?.includes('3ª pers. plural') && governs.has(lemma(chosen(predicate))))
   return select(t,noun,'nominativo plural','sujeto plural del modal');
 }
 // Serie de formas volitivas, p. ej. infinitivo + subjuntivo seguido
 // de un objeto coordinado y un segundo subjuntivo de la misma persona.
 if(/^(uelis|malis)$/u.test(w)){
  const verb=one(t.cands.filter(x=>/^(uolo|malo)$/u.test(lemma(x)) &&
    x.morphos.some(f=>f.startsWith('presente de subjuntivo activo, 2ª pers. singular'))));
  const first=left?.sel?.morpho?.startsWith('infinitivo') && /que$/u.test(word(right)) &&
    ts[i+2]?.sent===t.sent && /^(uelis|malis)$/u.test(word(ts[i+2]));
  const secondMember=/que$/u.test(word(left)) && ts[i-2]?.sent===t.sent &&
    ts[i-2]?.latinEvidence?.reason==='subjuntivos coordinados';
  if(verb && (first || secondMember))return select(t,verb,one(verb.morphos),'subjuntivos coordinados');
 }
 if(w==='uelis' && word(left)==='si' && ts.slice(i+1,i+5).some(u=>u.sent===t.sent && chosen(u)?.morphos.includes(inf))){
  const verb=one(t.cands.filter(x=>lemma(x)==='uolo'));
  if(verb)return select(t,verb,one(verb.morphos),'modal en condicional');
 }
 if(w==='quod' && lemma(match)==='qui' && c.pos==='c' && suggestion && !left &&
    ts.slice(Math.max(0,i-2),i).some(u=>u.sent===t.sent && /,\s*$/u.test(text.slice(u.e,t.s)) &&
      /, n\./u.test(chosen(u)?.im||'')))return select(t,match,suggestion,'antecedente neutro');
 if(w==='quam' && word(right)==='cum' && (!prev || t.sent!==prev.sent)){
  const rel=one(t.cands.filter(x=>lemma(x)==='qui'));
  if(rel)return select(t,rel,one(rel.morphos),'relativo de enlace');
 }
 // No sustituir el adverbio por un adjetivo en vocativo ni el nombre
 // personal por un gentilicio solo por la frecuencia del corpus.
 if(c.pos==='d')return t;
 const aux=[left,right].find(u=>u?.sum && finite(u.sel?.morpho||''));
 if(aux && !aux.group && !t.group && !/^(tam|quam|ita|adeo)$/u.test(word(left)) && c.pos==='n'){
  // En «erat» + sustantivo neutro predicativo, la mera coincidencia
  // con un participio no demuestra una pasiva perifrástica.
  if(aux===left && /, n\./u.test(c.im) && m.startsWith('nominativo'))return t;
  const parts=t.cands.flatMap(x=>x.morphos.filter(y=>y.startsWith('participio de perfecto') &&
   y.includes('nominativo') && number(y)===number(aux.sel.morpho)).map(y=>[x,y]));
  const pair=one(parts.filter(([x])=>x===match)) ||
    (w==='uictus' && chosen(left)?.proper && one(parts.filter(([x])=>lemma(x)==='uinco')));
  if(pair)return select(t,...pair,'participio con auxiliar');
 }
 if(word(left)==='tam' && c.pos==='n' && word(right)==='quam'){
  const adj=one(t.cands.filter(x=>x.pos==='a'&&!x.proper));
  if(adj && one(adj.morphos))return select(t,adj,adj.morphos[0],'comparación de igualdad');
 }
 const prep=regimes.get(word(left));
 if(prep && (word(left)!=='cum' || chosen(left)?.pos?.includes('r')) && chosen(left)?.pos!=='v' && grammaticalCase(m) && !m.includes(prep)){
  const readings=t.cands.flatMap(x=>x.morphos.filter(y=>y.startsWith(prep+' ')).map(y=>[x,y]));
  const pair=one(readings.filter(([x])=>x===c)) || one(readings.filter(([x])=>x===match));
  if(pair)return select(t,...pair,'régimen preposicional');
 }
 const adjacent=[left,right].filter(u=>chosen(u)?.pos==='n' && !chosen(u)?.proper);
 if(match && match!==c && match.pos==='a' && c.pos==='n' && !match.proper){
  const adj=one(match.morphos.filter(y=>adjacent.some(n=>agrees(y,n))));
  if(adj)return select(t,match,adj,'concordancia nominal');
 }
 if(c.pos==='v' && m.includes('2ª pers.') && !second.test(word(left)) && chosen(left)?.pos==='n' && chosen(right)?.pos==='a'){
  const pair=one(t.cands.flatMap(x=>x.pos==='a'?x.morphos.filter(y=>agrees(y,left)).map(y=>[x,y]):[]));
  if(pair)return select(t,...pair,'serie de adjetivos');
 }
 if(match!==c || !suggestion || suggestion===m)return t;
 if(suggestion.startsWith('participio') && adjacent.some(n=>agrees(suggestion,n)) && !(m.includes('nominativo') && finite(right?.sel?.morpho||'') && !aux) ||
    suggestion.startsWith('participio') && aux && suggestion.includes('nominativo') && number(suggestion)===number(aux.sel.morpho) ||
    suggestion.startsWith('perfecto de') && /[āēīōū]/iu.test(t.w) && m.startsWith('presente de') ||
    suggestion.includes('masculino') && m.includes('neutro') && w==='se' && ts.slice(Math.max(i-6,0),i).some(n=>chosen(n)?.proper && /, m\./u.test(chosen(n).im)) ||
    // La discrepancia con el verbo solo prueba algo si no se ha cambiado
    // el número del sustantivo al proponer otro caso.
    suggestion.startsWith('acusativo') && m.startsWith('nominativo') && number(m)===number(suggestion) &&
    [left,right].some(n=>finite(n?.sel?.morpho||'') && /activo, 3ª/.test(n.sel.morpho) && number(suggestion)!==number(n.sel.morpho))){
  return select(t,c,suggestion,'lectura contextual compatible');
 }
 return t;
}

// Finalidad + beneficiario. Exigir dos lecturas documentadas y una
// construcción reconocible, nunca deducir el caso solo por la terminación.
const purposes=new Map([
 ['praesidio','Para proteger'],['auxilio','Para prestar ayuda'],['subsidio','Como refuerzo'],
 ['ornamento','Como adorno'],['impedimento','Como obstáculo'],['detrimento','En perjuicio'],
 ['emolumento','En beneficio'],['exemplo','Como ejemplo'],['solacio','Como consuelo']
]);
const marked=t=>locked(t)||t?.manualReading||t?.note||t?.confirmed||t?.preferred||t?.atlManualReading||t?.eHead||t?.eTrad||t?.eNote;
const protectedReading=t=>marked(t)||marked(t.sel)||t.cands?.some(marked);
const coordinator=w=>/^(et|atque|ac|aut|uel)$/u.test(w);
const preposition=w=>regimes.has(w)||/^(in|sub|super|prae|coram|sine|tenus|subter|palam)$/u.test(w);

// Un solo recorrido por grupos coordinados. La cópula debe pertenecer
// al mismo grupo, sin puntuación, preposición ni auxiliar interpuestos.
function purposeDatives(out,text,words){
 const joined=i=>i>0&&i<out.length&&out[i-1].sent===out[i].sent&&
   /^\s+$/u.test(text.slice(out[i-1].e,out[i].s));
 const safe=t=>!protectedReading(t)&&!t.group&&!t.aux;
 function copula(i){
  const t=out[i],c=chosen(t)??one(t.cands??[]);
  return safe(t)&&lemma(c)==='sum'&&indicative(t.sel?.morpho||one(c.morphos??[])||'');
 }
 for(let i=0;i<out.length;i++){
  if(!purposes.has(words[i]))continue;
  const start=i,group=[];
  while(true){
   const t=out[i],c=chosen(t)??one(t.cands??[]);
   if(safe(t)&&!c?.provisional&&lemma(c)===words[i].slice(0,-1)+'um'&&
      c.morphos?.includes('dativo singular')&&(!t.sel?.morpho||/^(ablativo|dativo) singular$/u.test(t.sel.morpho)))group.push([i,c]);
   if(!joined(i+1)||!joined(i+2)||!coordinator(words[i+1])||!purposes.has(words[i+2]))break;
   i+=2;
  }
  if(group.length!==1+(i-start)/2)continue;
  if(joined(start)&&(preposition(words[start-1])||
     joined(start-1)&&preposition(words[start-2])||
     coordinator(words[start-1])&&joined(start-1)&&joined(start-2)&&preposition(words[start-3])))continue;
  const before=joined(start)&&copula(start-1);
  if(!before&&!(joined(i+1)&&copula(i+1)))continue;
  const phrase=text.slice(out[before?start-1:start].s,out[before?i:i+1].e);
  for(const [j,c] of group){
   if(out[j].latinEvidence?.construction==='Doble dativo')continue;
   const reason='Dativo de finalidad';
   out[j]={...select(out[j],c,'dativo singular',reason),
    latinEvidence:{reason,construction:'Dativo de finalidad con sum',phrase,certified:false,gloss:purposes.get(words[j])}};
  }
 }
}

function doubleDatives(out,text,words){
 for(let i=1;i<out.length;i++){
  const left=out[i-1],right=out[i];
  const purpose=purposes.has(words[i])?right:purposes.has(words[i-1])?left:null;
  if(!purpose||!purpose.cands?.length||left.sent!==right.sent||!/^\s+$/u.test(text.slice(left.e,right.s)))continue;
  const target=purpose===right?left:right;
  const prev=out[i-2];
  if(prev&&/^\s+$/u.test(text.slice(prev.e,left.s))&&
     preposition(word(prev)))continue;
  if([left,right].some(t=>protectedReading(t)||t.group||t.aux))continue;
  const camp=word(target)==='castris'&&word(purpose)==='praesidio';
  const beneficiary=chosen(target);
  const datives=beneficiary?.morphos?.filter(m=>grammaticalCase(m)==='dativo')??[];
  const dative=camp?'dativo plural':one(datives);
  if(!dative||!beneficiary?.morphos.includes(dative))continue;
  if(camp){
   if(!['castra','castrum'].includes(lemma(beneficiary)))continue;
  }else{
   if(!/^(mihi|tibi|nobis|uobis|ei|eis|iis|sibi|militibus|sociis|legionibus|nostris|romanis)$/u.test(word(target)))continue;
   const near=out.slice(Math.max(0,i-4),i+4);
   if(!near.some(t=>t.sent===left.sent&&/^(sum|uenio|mitto|relinquo|do|proficiscor)$/u.test(lemma(chosen(t)))&&
     !/[,;:.!?]/u.test(text.slice(Math.min(t.s,left.s),Math.max(t.e,right.e)))))continue;
  }
  const c=one(purpose.cands.filter(c=>lemma(c)===word(purpose).slice(0,-1)+'um'&&c.morphos.includes('dativo singular')));
  if(!c)continue;
  const phrase=text.slice(left.s,right.e);
  for(const j of [i-1,i]){
   const t=out[j],goal=t===purpose;
   const reason=goal?'Dativo de finalidad':'Dativo de interés';
   out[j]={...select(t,goal?c:beneficiary,goal?'dativo singular':dative,reason),
    latinEvidence:{reason,construction:'Doble dativo',phrase,certified:false,
      gloss:camp?'Para la defensa del campamento':purposes.get(word(purpose))}};
  }
  i++;
 }
}

export function combineLatin(tokens,extra,text){
 const indexed=new Map(extra.map(t=>[position(t),t]));
 const out=tokens.slice();
 for(let i=0;i<out.length;i++){
  const t=out[i];
  out[i]=pick(out,i,text,indexed.get(position(t)));
  if(out[i].latinEvidence?.reason==='participio con auxiliar'){
   const j=[i-1,i+1].find(j=>out[j]?.sum && !out[j].group && !locked(out[j]) &&
    /^\s+$/u.test(text.slice(out[Math.min(i,j)].e,out[Math.max(i,j)].s)));
   if(j===undefined){out[i]=t;continue}
   const group=[Math.min(i,j),Math.max(i,j)];
   out[i].group=group;
   out[j]={...out[j],aux:true,group};
  }
 }
 // Una serie nominal que designa al destinatario de una orden va en dativo.
 for(let i=0;i<out.length;i++){
  if(out[i].latinEvidence?.reason!=='serie de adjetivos')continue;
  const group=out.slice(i-1,i+2);
  if(group.some(locked) || !out.slice(i+2,i+6).some(u=>u.sent===out[i].sent && lemma(chosen(u))==='impero' && indicative(u.sel?.morpho||'')))continue;
  const noun=one(chosen(group[0]).morphos.filter(y=>y.startsWith('dativo')&&number(y)===number(group[0].sel.morpho)));
  if(!noun)continue;
  const head=select(group[0],chosen(group[0]),noun,'destinatario de la orden');
  const forms=group.slice(1).map(u=>one(chosen(u).morphos.filter(y=>agrees(y,head))));
  if(forms.every(Boolean)){
   out[i-1]=head;
   for(let j=0;j<2;j++)out[i+j]=select(group[j+1],chosen(group[j+1]),forms[j],'destinatario de la orden');
  }
 }
 // Un infinitivo recién decidido puede justificar el otro miembro coordinado.
 for(let i=out.length-1;i>=0;i--){
  if(out[i]===tokens[i] && chosen(out[i])?.morphos.includes(inf))out[i]=pick(out,i,text,indexed.get(position(out[i])));
 }
 const words=out.map(word);
 if(words.some(w=>purposes.has(w))){
  doubleDatives(out,text,words);
  purposeDatives(out,text,words);
 }
 return out;
}

// Variantes ortográficas. Exigir un candidato propio del diccionario y
// conservar posiciones y grafía del documento incluso en una enclítica.
function spellings(w){
 const options=new Set();
 if(/que$/iu.test(w) && w.length>5)options.add(w.slice(0,-3));
 for(const base of [w,...options]){
  // Monoptongación. Probar una sola vocal por vez y verificar el resultado
  // en el diccionario, sin alterar el texto que escribió el docente.
  if(base.length>=6 && base.length<=30){
   for(const m of base.matchAll(/(?<=[bcdfghlmnprst])e(?=[bcdfghlmnprst])/gu)){
    options.add(base.slice(0,m.index)+'ae'+base.slice(m.index+1));
   }
  }
  for(const [re,to] of [[/^Britan(?!n)/u,'Britann'],[/^Britann/u,'Britan'],[/^Carth/u,'Cart'],
    [/^Cartag/u,'Carthag'],[/^Karth/u,'Carth'],[/^Gnaeu/u,'Cnaeu'],[/^Cnaeu/u,'Gnaeu'],
    [/^Phyrr/u,'Pyrrh'],[/^Hann/u,'Ann'],[/^Annib/u,'Hannib'],[/^V(?=[bcdfghlmnpqrstv])/u,'U']]){
   const form=base.replace(re,to);
   if(form!==base)options.add(form);
  }
 }
 const variants=[...options].map(form=>({form}));
 for(const base of [w,...options]){
  for(const [suffix,other,required] of [['ium','um','genitivo plural'],['im','em','acusativo singular'],['ada','adem','acusativo singular']]){
   if(base.length>5 && base.endsWith(suffix))variants.push({form:base.slice(0,-suffix.length)+other,required});
  }
 }
 return variants;
}
export async function recoverNames(tokens,native){
 const pending=tokens.flatMap((t,i)=>!t.sel && !locked(t) && upper(t) && !t.cands?.length
  ?spellings(t.w).map(option=>({...option,i})):[]);
 if(!pending.length)return tokens;
 const words=[...new Set(pending.map(x=>x.form))];
 const hits=await native('analyze',{text:words.join('. ')});
 if(hits.length!==words.length||hits.some((t,i)=>t.w!==words[i]))return tokens;
 const byWord=new Map(hits.map(t=>[t.w,t]));
 const out=tokens.slice();
 const disputed=new Set();
 for(const {form,i,required} of pending){
  if(disputed.has(i))continue;
  const original=tokens[i],hit=byWord.get(form);
  const names=hit.cands.filter(c=>c.proper && c.pos==='n' && c.lid!=null);
  const prep=regimes.get(word(tokens[i-1]));
  const plural=prep && names.length>1 && names.every(x=>x.morphos.includes(prep+' plural')) &&
    one(names.filter(x=>/ii$/u.test(lemma(x)) && names.every(y=>x===y||lemma(y)===lemma(x).slice(0,-1)+'us')));
  const c=one(names) || plural;
  if(!c || !c.trad || !c.morphos.length || (required && !c.morphos.includes(required)))continue;
  const old=out[i];
  if(old!==original && old.sel?.lid!==c.lid){disputed.add(i);out[i]=original;continue}
  const choice=required || (plural && prep+' plural') || (hit.sel?.lid===c.lid?hit.sel.morpho:one(c.morphos));
  if(!choice)continue;
  out[i]={...original,cands:required?[{...c,morphos:[required]}]:hit.cands,sel:{lid:c.lid,morpho:choice},cat:'n',proper:true,lemma:c.lemma,
   lplain:lemma(c),sum:false,rows:[],lig:original.w,latinEvidence:{reason:'variante documentada',form,certified:false}};
 }
 return out;
}

const roman=new Map(Object.entries({
 A:'Aulo',Ap:'Apio',C:'Cayo',Cn:'Gneo',D:'Décimo',K:'Cesón',L:'Lucio',M:'Marco',Mam:'Mamerco',
 N:'Numerio',P:'Publio',Q:'Quinto',Ser:'Servio',Sex:'Sexto',Sp:'Espurio',T:'Tito',Ti:'Tiberio'
}));
export function markPraenomina(tokens,text){
 return tokens.map((t,i)=>{
  const next=tokens[i+1];
  if(!roman.has(t.w) || !t.sel || locked(t) || !upper(next) || !chosen(next)?.proper ||
     !/^\.\s*$/u.test(text.slice(t.e,next.s)))return t;
  return {...t,praenomenGloss:roman.get(t.w)};
 });
}

// Propuestas sobre un análisis recién generado. No aplicar a lecturas guardadas.
// Solo se eligen combinaciones de lema y morfología ya propuestas por el lector.
export function infinitivosLatinos(tokens,text){
 const inf='infinitivo de presente activo';
 const norm=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/\d+$/u,'');
 const governors=new Set(['instituo','constituo','statuo','decerno','coepi','coepio','incipio','paro','conor','cupio','uolo','volo','possum','debeo','soleo']);
 const forms=c=>c?.morphos||[];
 const readings=t=>(t.cands||[]).filter(c=>t.sel?.lid==null||t.sel.lid===c.lid);
 const finite=m=>/ de (indicativo|subjuntivo|imperativo) /u.test(m);
 const result=tokens.slice();
 for(let g=1;g<tokens.length;g++){
  const gov=tokens[g],heads=readings(gov);
  if(heads.length!==1||!governors.has(norm(heads[0].lemma))||
     !forms(heads[0]).some(m=>finite(m)&&/3ª pers\./u.test(m)))continue;
  const chain=[];
  let object=false,link=false;
  for(let i=g-1;i>=0&&g-i<=32;i--){
   const t=tokens[i],right=tokens[i+1],word=norm(t.w);
   if(t.sent!==gov.sent||!/^\s+$/u.test(text.slice(t.e,right.s))||
      !/^[a-z]+$/u.test(word)||/^(tu|vos|te|tibi|si|ut|ne|cum|quod|sed|autem|tamen|qui|quae|ubi|dum)$/u.test(word))break;
   const cs=readings(t),options=cs.filter(c=>forms(c).includes(inf));
   if(!cs.length||t.locked||t.manual||t.lexLocked||t.teacherEdited)break;
   if(options.length){
    if(chain.length&&(!object||!link)||options.length!==1||!chain.length&&i!==g-1)break;
    const c=options[0];
    if(forms(c).some(m=>finite(m)&&!m.includes('2ª pers. singular')))break;
    chain.push({i,c});
    object=false;link=false;
   }else{
    if(!chain.length||cs.every(c=>forms(c).some(finite)))break;
    if(/^(et|ac|atque)$/u.test(word)||/que$/u.test(word)&&!['itaque','quoque','neque','atque','ubique','quisque'].includes(word))link=true;
    if(cs.some(c=>forms(c).some(m=>/^acusativo\b/u.test(m))))object=true;
   }
   if(!object)continue;
   for(const {i:index,c} of chain){
    const original=tokens[index];
    result[index]={...original,sel:{...original.sel,lid:c.lid,morpho:inf},
     infinitiveEvidence:{governor:gov.w,start:gov.s,coordinated:chain.length>1,certified:false}};
   }
  }
 }
 return result;
}

// El verbo regente también puede preceder a su complemento. En este orden
// exigimos un acusativo y no atravesamos preposiciones ni otros verbos.
export function infinitivosPosteriores(tokens,text){
 const out=tokens.slice(),inf='infinitivo de presente activo';
 const norm=w=>String(w||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
 const forms=c=>c?.morphos||[];
 const visible=t=>(t.cands||[]).filter(c=>t.sel?.lid==null||t.sel.lid===c.lid);
 for(let g=0;g<tokens.length-2;g++){
  const gov=tokens[g],heads=visible(gov);
  if(heads.length!==1||!['instituo','constituo','statuo','decerno','coepio','coepi','incipio','paro','conor','cupio','uolo','volo','possum','debeo','soleo'].includes(norm(heads[0].lemma))||
    !forms(heads[0]).some(m=>/de (?:indicativo|subjuntivo).*3ª pers\./u.test(m)))continue;
  let acc=false;
  for(let i=g+1;i<Math.min(g+9,tokens.length);i++){
   const t=tokens[i],cs=visible(t);
   if(t.locked||t.manual||t.lexLocked||t.teacherEdited||t.sent!==gov.sent||!/^\s+$/u.test(text.slice(tokens[i-1].e,t.s))||!cs.length||
     /^(tu|vos|te|tibi|cum|ab?|ex?|de|ad|in|per|post|ante|propter|apud|si|ut|ne|quod|et|aut|qui|quae|sed)$/u.test(norm(t.w)))break;
   const opts=cs.filter(c=>forms(c).includes(inf));
   if(opts.length){
    if(acc&&opts.length===1&&!out[i].infinitiveEvidence)
     out[i]={...t,sel:{...t.sel,lid:opts[0].lid,morpho:inf},
       infinitiveEvidence:{governor:gov.w,start:gov.s,coordinated:false,certified:false}};
    break;
   }
   if(cs.every(c=>forms(c).some(m=>/ de (?:indicativo|subjuntivo|imperativo) /u.test(m))))break;
   if(cs.some(c=>forms(c).some(m=>m.startsWith('acusativo '))))acc=true;
  }
 }
 return out;
}

// Concordancia inmediata y régimen inequívoco. Nunca fabricar una lectura
// más precisa que la de Eulexis ni eliminar interpretaciones alternativas.
export function contextoGriego(tokens,text){
 const out=tokens.slice();
 const greek=w=>w.toLowerCase().normalize('NFD').replace(/\u0300/gu,'\u0301').normalize('NFC');
 const regimen=new Map([['ἐν','dativo'],['σύν','dativo'],['εἰς','acusativo'],['ἐκ','genitivo'],['ἐξ','genitivo'],['ἀπό','genitivo'],['ἄνευ','genitivo']]);
 const cases=new Map([['τόν','acusativo'],['τήν','acusativo'],['τούς','acusativo'],['τάς','acusativo'],['τοῦ','genitivo'],['τῆς','genitivo'],['τῶν','genitivo'],['τῷ','dativo'],['τῇ','dativo'],['τοῖς','dativo'],['ταῖς','dativo'],['ὁ','nominativo'],['ἡ','nominativo'],['οἱ','nominativo'],['αἱ','nominativo']]);
 for(let i=1;i<tokens.length;i++){
  const prev=tokens[i-1],t=tokens[i],w=greek(prev.w);
  if(prev.sent!==t.sent||!/^\s+$/u.test(text.slice(prev.e,t.s))||t.teacherEdited||t.locked)continue;
  const article=prev.cands?.find(c=>c.lid===prev.sel?.lid&&c.lemma==='ὁ');
  const cas=article?cases.get(w):regimen.get(w);
  if(!cas)continue;
  const tags=article?.morphos.filter(m=>m.includes(cas))||[];
  const fits=m=>m.includes(cas)&&(!article||tags.some(a=>['singular','plural','dual'].some(n=>a.includes(n)&&m.includes(n))&&
    ['masculino','femenino','neutro'].some(g=>a.includes(g)&&m.includes(g))));
  let pairs=(t.cands||[]).flatMap(c=>c.morphos.filter(fits).map(m=>({c,m})));
  if(t.sel&&pairs.some(p=>p.c.lid===t.sel.lid))pairs=pairs.filter(p=>p.c.lid===t.sel.lid);
  if(pairs.length!==1||t.sel&&pairs[0].c.lid!==t.sel.lid)continue;
  const {c,m}=pairs[0];
  if(t.sel?.morpho===m||c.proper&&/^\p{Ll}/u.test(t.w))continue;
  out[i]={...t,sel:{...t.sel,lid:c.lid,morpho:m},caseEvidence:{governor:prev.w,case:cas,certified:false}};
 }
 return out;
}

function romanKey(word){
 if(typeof word!=='string'||!word.length||word.length>12||
    !/^M{0,4}(CM|CD|D?C{0,4})(XC|XL|L?X{0,4})(IX|IV|V?I{0,4})$/u.test(word))return null;
 let key=0;
 for(const ch of word)key=key*8+' IVXLCDM'.indexOf(ch);
 return 2**39+key;
}
export function identifyNumerals(tokens){
 return tokens.map(t=>{
  if(!t.sel||t.sel.lid!=null||!t.cands?.length)return t;
  const lid=romanKey(t.w),value=t.cands[0].trad;
  if(!lid||!/^\d+$/u.test(value)||!t.cands.every(c=>c.lid==null&&c.im==='num. romano'&&c.lemma===t.w&&c.trad===value))return t;
  return {...t,sel:{...t.sel,lid},cands:t.cands.map(c=>({...c,lid}))};
 });
}

// Kibotos 0380cf4 · comprobación de anotaciones externas.
// Render only documented fields of the published nine-character tag.
// Unknown codes remain visible in the raw tag, never become a guessed trait.
export function describeExternalPostag(tag){
 if(typeof tag!=='string'||!/^[a-z0-9-]{9}$/u.test(tag))return [];
 const maps=[
  {n:'Sustantivo',a:'Adjetivo',p:'Pronombre',l:'Artículo',m:'Numeral',v:'Verbo',d:'Adverbio',r:'Preposición',c:'Conjunción',g:'Partícula',i:'Interjección'},
  {'1':'1.ª persona','2':'2.ª persona','3':'3.ª persona'},
  {s:'Singular',p:'Plural',d:'Dual'},
  {p:'Presente',i:'Imperfecto',f:'Futuro',a:'Aoristo',r:'Perfecto',l:'Pluscuamperfecto'},
  {i:'Indicativo',s:'Subjuntivo',o:'Optativo',m:'Imperativo',n:'Infinitivo',p:'Participio'},
  {a:'Activa',m:'Media',p:'Pasiva',e:'Medio-pasiva'},
  {m:'Masculino',f:'Femenino',n:'Neutro',c:'Común'},
  {n:'Nominativo',g:'Genitivo',d:'Dativo',a:'Acusativo',v:'Vocativo'},
  {c:'Comparativo',s:'Superlativo'}
 ];
 return [...tag].flatMap((c,i)=>Object.hasOwn(maps[i],c)?[maps[i][c]]:[]);
}

// The source fields are retained even when a head cannot be resolved locally.
// A closed sentence requires one root, a connected acyclic lexical tree and
// contiguous teacher tokens in the original order; partial edges stay distinct.
export function validDependencyFields(n){
 return !!n&&typeof n.head==='string'&&n.head.length<=200&&typeof n.relation==='string'&&n.relation.length<=100&&n.headId===(n.head&&n.head!=='0'?n.head:null);
}
export function closedTeacherSentence(nodes,unit){
 if(!nodes.length)return false;
 const sentence=nodes[0].node.sentence,ids=new Map(nodes.map(o=>[o.node.id,o.node]));
 if(ids.size!==nodes.length||nodes.some(o=>o.node.sentence!==sentence||!validDependencyFields(o.node)||!o.node.relation||o.node.artificial||!o.node.lexical))return false;
 if(nodes.filter(o=>o.node.head==='0').length!==1)return false;
 for(const o of nodes){
  let n=o.node;const visited=new Set();
  while(n.head!=='0'){
   if(visited.has(n.id)||!n.headId||!ids.has(n.headId))return false;
   visited.add(n.id);n=ids.get(n.headId);
  }
 }
 const first=nodes[0].anchor.start,last=nodes.at(-1).anchor.end;
 const local=unit.tokens.filter(t=>t.start>=first&&t.end<=last);
 return local.length===nodes.length&&local.every((t,i)=>t.start===nodes[i].anchor.start&&t.end===nodes[i].anchor.end&&t.word===nodes[i].anchor.word);
}

// Salida separada para no reescribir selecciones persistentes de F04.
export function deterministicReadings(tokens,text){
  if(typeof text!=='string'||!Array.isArray(tokens)||tokens.some((t,i)=>
    !Number.isInteger(t.s)||!Number.isInteger(t.e)||t.s<0||t.e<=t.s||t.e>text.length||
    t.w!==text.slice(t.s,t.e)||(i&&t.s<tokens[i-1].e)))return [];
  const input=tokens.map(t=>({...t,locked:!!(locked(t)||t.note||t.sel?.manual||
    t.cands?.some(c=>locked(c)||c.note)),cands:(t.cands??[]).map(c=>({...c,morphos:c.morphos??[]}))}));
  const proposals=[];
  for(let start=0;start<input.length;){
    let end=start+1;
    const greek=/^\p{Script=Greek}/u.test(input[start].w);
    while(end<input.length&&input[end].sent===input[start].sent&&
      /^\p{Script=Greek}/u.test(input[end].w)===greek)end++;
    const segment=input.slice(start,end);
    const resolved=greek?contextoGriego(segment,text):
      markPraenomina(combineLatin(infinitivosPosteriores(infinitivosLatinos(segment,text),text),[],text),text);
    resolved.forEach((t,i)=>{
      const original=segment[i];
      if(original.locked||!t.sel||t.sel.lid==null)return;
      const candidates=original.cands.filter(c=>c.lid===t.sel.lid);
      if(candidates.length!==1||!candidates[0].morphos.includes(t.sel.morpho))return;
      if(t.sel.lid===original.sel?.lid&&t.sel.morpho===original.sel?.morpho&&!t.praenomenGloss)return;
      proposals.push({start:t.s,end:t.e,word:t.w,lid:t.sel.lid,lemma:candidates[0].lemma,
        morpho:t.sel.morpho,praenomen:t.praenomenGloss,certified:false,
        evidence:t.latinEvidence??t.caseEvidence??t.infinitiveEvidence});
    });
    start=end;
  }
  return proposals;
}

const lemmaKey=s=>String(s||'').normalize('NFD').replace(/\u0300/gu,'\u0301').normalize('NFC');
const normForm=s=>s.normalize('NFC').replace(/[’ʼ᾽']/gu,"'");
const validTag=s=>typeof s==='string'&&/^[a-z0-9-]{9}$/u.test(s);
const literalComparisonKey=normForm;
export const TEACHER_ORTHOGRAPHIC_REVISION='teacher-literal-phenomena-1';
export const TEACHER_ORTHOGRAPHIC_CONCEPTS=Object.freeze(['Crasis','Elisión']);
const CRASIS_FORMS=[
 ['ἐγώ','p','κἀγώ κἀμοί κἀμέ'],
 ['ἐκεῖνος','p','κἀκεῖνος κἀκείνη κἀκεῖνο κἀκείνου κἀκείνῳ κἀκείνην'],
 ['ἀληθής','a','τἀληθῆ'],
 ['ἄλλος','p','τἆλλα'],
 ['ὄπισθεν','d','τοὔπισθεν']
];
const ELISION_FORMS=[
 ['δέ','bcg','δ’'],['ἀλλά','bc','ἀλλ’'],['παρά','r','παρ’'],['ἀπό','r','ἀπ’ ἀφ’'],
 ['ἐπί','r','ἐπ’ ἐφ’'],['ὑπό','r','ὑπ’ ὑφ’'],['κατά','r','κατ’ καθ’'],
 ['μετά','r','μετ’ μεθ’'],['διά','r','δι’'],['ἀντί','r','ἀντ’'],
 ['οὐδέ','bc','οὐδ’'],['μηδέ','bc','μηδ’'],['οὔτε','bc','οὔτ’ οὔθ’'],
 ['μήτε','bc','μήτ’ μήθ’'],['οὗτος','p','ταῦτ’ ταῦθ’'],['οἶδα','v','οἶδ’'],
 ['τριάκοντα','m','τριάκοντ’ τριάκονθ’']
];
const orthKey=s=>normForm(lemmaKey(s));
const orthMatch=(rows,node,word)=>rows.some(([lemma,poses,forms])=>orthKey(node.lemma)===orthKey(lemma)&&poses.includes(node.postag[0])&&forms.split(' ').some(f=>orthKey(f)===orthKey(word)));
export function explicitOrthographicProposals(node,word,nextWord='',separator=''){
 if(!node||!validTag(node.postag)||typeof node.lemma!=='string'||typeof node.form!=='string'||typeof word!=='string'||literalComparisonKey(node.form)!==literalComparisonKey(word))return [];
 const out=[];
 if(orthMatch(CRASIS_FORMS,node,word))out.push({concept:'Crasis',rule:'literal-crasis+source-lemma',ruleRevision:TEACHER_ORTHOGRAPHIC_REVISION,next:false});
 if(orthMatch(ELISION_FORMS,node,word)&&typeof nextWord==='string'&&/^[αεηιουωΑΕΗΙΟΥΩ]/u.test(nextWord.normalize('NFD'))&&/^\s+$/u.test(separator))
  out.push({concept:'Elisión',rule:'literal-elision+source-lemma+following-vowel',ruleRevision:TEACHER_ORTHOGRAPHIC_REVISION,next:true});
 return out;
}
const schoolForms=new Map([
 ...(
  'Αἰαίη Αἰαίης f|'+
  'Αἰήτης Αἰήτου m|'+
  'Αἴολος Αἰόλου m|'+
  'αἰτία αἰτίας f|'+
  'ἀλληλοφθορία ἀλληλοφθορίας f|'+
  'ἄλφιτον ἀλφίτου n|'+
  'ἁμάρτημα ἁμαρτήματος n|'+
  'ἀνδρωνῖτις ἀνδρωνίτιδος f|'+
  'Ἀντίκλεια Ἀντικλείας f|'+
  'Ἀντιφάτης Ἀντιφάτου m|'+
  'ἄντρον ἄντρου n|'+
  'ἀπορία ἀπορίας f|'+
  'ἀργύριον ἀργυρίου n|'+
  'ἀριθμός ἀριθμοῦ m|'+
  'βία βίας f|'+
  'βορά βορᾶς f|'+
  'βοτάνη βοτάνης f|'+
  'βωμός βωμοῦ m|'+
  'γνώμη γνώμης f|'+
  'γυναικωνῖτις γυναικωνίτιδος f|'+
  'δᾴς δᾳδός f|'+
  'δεῖπνον δείπνου n|'+
  'δέρμα δέρματος n|'+
  'δεσμός δεσμοῦ m|'+
  'δημιουργός δημιουργοῦ m|'+
  'διαφυγή διαφυγῆς f|'+
  'δωμάτιον δωματίου n|'+
  'εἰκός εἰκότος n|'+
  'εἴσοδος εἰσόδου f|'+
  'ἐκφορά ἐκφορᾶς f|'+
  'Ἐλπήνωρ Ἐλπήνορος m|'+
  'ἐνιαυτός ἐνιαυτοῦ m|'+
  'ἐπιμελητής ἐπιμελητοῦ m|'+
  'εὐλάβεια εὐλαβείας f|'+
  'εὐμάρεια εὐμαρείας f|'+
  'εὐνή εὐνῆς f|'+
  'εὐπορία εὐπορίας f|'+
  'Εὐρύλοχος Εὐρυλόχου m|'+
  'ἡδονή ἡδονῆς f|'+
  'ἡρωίς ἡρωίδος f|'+
  'ἡρωΐς ἡρωΐδος f|'+
  'θεία θείας f|'+
  'θηρίον θηρίου n|'+
  'Θόωσα Θοώσης f|'+
  'ἰδιώτης ἰδιώτου m|'+
  'Ἰθάκη Ἰθάκης f|'+
  'καπηλεῖον καπηλείου n|'+
  'καπνός καπνοῦ m|'+
  'καῦμα καύματος n|'+
  'κλῆρος κλήρου m|'+
  'κλῖμαξ κλίμακος f|'+
  'κλίνη κλίνης f|'+
  'κλοπή κλοπῆς f|'+
  'κόσμος κόσμου m|'+
  'κριός κριοῦ m|'+
  'κυκεών κυκεῶνος m|'+
  'Λαιστρυγών Λαιστρυγόνος m|'+
  'λήθη λήθης f|'+
  'λύκος λύκου m|'+
  'λωτός λωτοῦ m|'+
  'μάντις μάντεως m|'+
  'Μάρων Μάρωνος m|'+
  'μέγεθος μεγέθους n|'+
  'μέθη μέθης f|'+
  'μέτωπον μετώπου n|'+
  'μορφή μορφῆς f|'+
  'μυλών μυλῶνος m|'+
  'νόμος νόμου m|'+
  'νόσος νόσου f|'+
  'νύμφη νύμφης f|'+
  'ξίφος ξίφους n|'+
  'οἰκειότης οἰκειότητος f|'+
  'οἴκημα οἰκήματος n|'+
  'οἴκησις οἰκήσεως f|'+
  'οἰκίδιον οἰκιδίου n|'+
  'οἰκονόμος οἰκονόμου m|'+
  'οἰκονόμος οἰκονόμου f|'+
  'ὀλιγογονία ὀλιγογονίας f|'+
  'ὁπλή ὁπλῆς f|'+
  'ὀργή ὀργῆς f|'+
  'παιδίσκη παιδίσκης f|'+
  'πεῖσμα πείσματος n|'+
  'Πέρση Πέρσης f|'+
  'πέτρα πέτρας f|'+
  'πέτρος πέτρου m|'+
  'πίστις πίστεως f|'+
  'πολυγονία πολυγονίας f|'+
  'Πολύφημος Πολυφήμου m|'+
  'πομπή πομπῆς f|'+
  'πρόθυρον προθύρου n|'+
  'ῥίζα ῥίζης f|'+
  'ῥόπαλον ῥοπάλου n|'+
  'σιωπή σιωπῆς f|'+
  'σμικρότης σμικρότητος f|'+
  'σοφία σοφίας f|'+
  'συγγένεια συγγενείας f|'+
  'συγγνώμη συγγνώμης f|'+
  'σφάγιον σφαγίου n|'+
  'σωτηρία σωτηρίας f|'+
  'τάχος τάχους n|'+
  'Τειρεσίας Τειρεσίου m|'+
  'Τηλέγονος Τηλεγόνου m|'+
  'τιτθός τιτθοῦ m|'+
  'τρόπος τρόπου m|'+
  'τυρός τυροῦ m|'+
  'ὑπόδεσις ὑποδέσεως f|'+
  'ὑποψία ὑποψίας f|'+
  'φυγή φυγῆς f|'+
  'φυλακή φυλακῆς f|'+
  'φωνή φωνῆς f|'+
  'χρυσός χρυσοῦ m|'+
  'Ὠκεανός Ὠκεανοῦ m|'+
  'ὥρα ὥρας f|'+
  'πατήρ πατρός m|'+
  'θυγάτηρ θυγατρός f|'+
  'βασιλεύς βασιλέως m|'+
  'παῖς παιδός m|'+
  'παῖς παιδός f|'+
  'θεός θεοῦ m|'+
  'θεός θεοῦ f|'+
  'ἥρως ἥρωος m|'+
  'γαστήρ γαστρός f|'+
  'λόγος λόγου m|'+
  'οἶνος οἴνου m|'+
  'οἰκία οἰκίας f|'+
  'δύναμις δυνάμεως f|'+
  'φύσις φύσεως f|'+
  'φῶς φωτός n|'+
  'κλείς κλειδός f|'+
  'σῦς συός m|'+
  'σῦς συός f|'+
  'ὀφθαλμός ὀφθαλμοῦ m|'+
  'σῶμα σώματος n|'+
  'ἀγρός ἀγροῦ m|'+
  'δένδρον δένδρου n|'+
  'νομή νομῆς f|'+
  'ζῷον ζῴου n|'+
  'ὕδωρ ὕδατος n|'+
  'ἡμέρα ἡμέρας f|'+
  'νύξ νυκτός f|'+
  'ἄστυ ἄστεως n|'+
  'μέρος μέρους n|'+
  'δόρυ δόρατος n|'+
  'χειμών χειμῶνος m|'+
  'κρέας κρέως n|'+
  'ἔτος ἔτους n|'+
  'ἀγορά ἀγορᾶς f|'+
  'οἶκος οἴκου m|'+
  'βίος βίου m|'+
  'ὄνος ὄνου m|'+
  'ἰσχύς ἰσχύος f|'+
  'ἄγαλμα ἀγάλματος n|'+
  'γόνυ γόνατος n|'+
  'πνεῦμα πνεύματος n|'+
  'σκάφος σκάφους n|'+
  'τέλος τέλους n|'+
  'θρίξ τριχός f|'+
  'μέλι μέλιτος n|'+
  'λέων λέοντος m|'+
  'ῥάβδος ῥάβδου f|'+
  'φάρμακον φαρμάκου n|'+
  'στρωμνή στρωμνῆς f|'+
  'ἔριφος ἐρίφου m|'+
  'Ἥλιος Ἡλίου m|'+
  'Ποσειδῶν Ποσειδῶνος m|'+
  'φιλία φιλίας f|'+
  'ψυχή ψυχῆς f|'+
  'θεράπων θεράποντος m|'+
  'τέκνον τέκνου n|'+
  'ἀδελφός ἀδελφοῦ m|'+
  'ὁδός ὁδοῦ f|'+
  'ἀρχή ἀρχῆς f|'+
  'ἔργον ἔργου n|'+
  'φόβος φόβου m|'+
  'πρᾶγμα πράγματος n|'+
  'ἀσκός ἀσκοῦ m|'+
  'καρπός καρποῦ m|'+
  'νοῦς νοῦ m|'+
  'ἐσθής ἐσθῆτος f|'+
  'χώρα χώρας f|'+
  'ἀνάγκη ἀνάγκης f|'+
  'πλῆθος πλήθους n|'+
  'πόλεμος πολέμου m|'+
  'ὅρκος ὅρκου m|'+
  'Ὀδυσσεύς Ὀδυσσέως m|'+
  'ἄνθρωπος ἀνθρώπου m|'+
  'ναῦς νεώς f|'+
  'γυνή γυναικός f|'+
  'γῆ γῆς f|'+
  'Ζεύς Διός m|'+
  'χρόνος χρόνου m|'+
  'τέχνη τέχνης f|'+
  'ἑταῖρος ἑταίρου m|'+
  'ἀνήρ ἀνδρός m|'+
  'πόλις πόλεως f|'+
  'Κύκλωψ Κύκλωπος m|'+
  'Κίρκη Κίρκης f|'+
  'Προμηθεύς Προμηθέως m|'+
  'πῦρ πυρός n|'+
  'ποίμνιον ποιμνίου n|'+
  'θύρα θύρας f|'+
  'θεράπαινα θεραπαίνης f|'+
  'γένος γένους n|'+
  'δίκη δίκης f|'+
  'νῆσος νήσου f|'+
  'ἄνεμος ἀνέμου m|'+
  'μήτηρ μητρός f|'+
  'παιδίον παιδίου n|'+
  'τροφή τροφῆς f|'+
  'αἰδώς αἰδοῦς f|'+
  'θάλασσα θαλάσσης f|'+
  'ὄνομα ὀνόματος n|'+
  'χείρ χειρός f|'+
  'Ἐπιμηθεύς Ἐπιμηθέως m|'+
  'Ἑρμῆς Ἑρμοῦ m|'+
  'Ἀθηνᾶ Ἀθηνᾶς f|'+
  'Ἥφαιστος Ἡφαίστου m|'+
  'Ἐρατοσθένης Ἐρατοσθένους m').split('|').map(s=>{
  const [l,g,k]=s.split(' ');return ['n'+k+l,l+', '+g+' ('+({m:'ὁ',f:'ἡ',n:'τό'})[k]+')'];
 }),
 ...(
  'ταχύς ταχεῖα ταχύ|'+
  'ἀκριβής ἀκριβές|'+
  'ἄλογος ἄλογον|'+
  'ἄναιμος ἄναιμον|'+
  'ἄγριος ἀγρία ἄγριον|'+
  'ἀμήχανος ἀμήχανον|'+
  'ἀκόσμητος ἀκόσμητον|'+
  'ἀνυπόδητος ἀνυπόδητον|'+
  'ἔμπειρος ἔμπειρον|'+
  'ἔντεχνος ἔντεχνον|'+
  'ἐνδεής ἐνδεές|'+
  'ἐλάττων ἔλαττον|'+
  'ὑπερμεγέθης ὑπερμέγεθες|'+
  'συνήθης σύνηθες|'+
  'ἕτερος ἑτέρα ἕτερον|'+
  'ἄλλος ἄλλη ἄλλο|'+
  'πρῶτος πρώτη πρῶτον|'+
  'δεινός δεινή δεινόν|'+
  'θνητός θνητή θνητόν|'+
  'μόνος μόνη μόνον|'+
  'δυνατός δυνατή δυνατόν|'+
  'σύμπας σύμπασα σύμπαν|'+
  'ἴσος ἴση ἴσον|'+
  'κοινός κοινή κοινόν|'+
  'ἐπιτήδειος ἐπιτηδεία ἐπιτήδειον|'+
  'πᾶς πᾶσα πᾶν|'+
  'πολύς πολλή πολύ|'+
  'μέγας μεγάλη μέγα|'+
  'ἅπας ἅπασα ἅπαν|'+
  'ἡδύς ἡδεῖα ἡδύ|'+
  'ἀληθής ἀληθές|'+
  'ἀσθενής ἀσθενές|'+
  'ἄοπλος ἄοπλον|'+
  'σώφρων σῶφρον|'+
  'ἀγαθός ἀγαθή ἀγαθόν|'+
  'κακός κακή κακόν|'+
  'ἐμός ἐμή ἐμόν|'+
  'σός σή σόν|'+
  'πολιτικός πολιτική πολιτικόν|'+
  'γυμνός γυμνή γυμνόν|'+
  'ἱκανός ἱκανή ἱκανόν|'+
  'λοιπός λοιπή λοιπόν').split('|').map(s=>['a'+s.split(' ')[0],s.split(' ').join(', ')]),
 ...(
  'λύω λύσω ἔλυσα λέλυκα|'+
  'γράφω γράψω ἔγραψα γέγραφα|'+
  'λέγω ἐρῶ εἶπον εἴρηκα|'+
  'ἔρχομαι εἶμι ἦλθον ἐλήλυθα|'+
  'βάλλω βαλῶ ἔβαλον βέβληκα|'+
  'φέρω οἴσω ἤνεγκον ἐνήνοχα|'+
  'τίθημι θήσω ἔθηκα τέθεικα|'+
  'ἵστημι στήσω ἔστησα ἕστηκα|'+
  'πάσχω πείσομαι ἔπαθον πέπονθα|'+
  'φεύγω φεύξομαι ἔφυγον πέφευγα|'+
  'πίπτω πεσοῦμαι ἔπεσον πέπτωκα|'+
  'ἀποθνῄσκω ἀποθανοῦμαι ἀπέθανον τέθνηκα|'+
  'γιγνώσκω γνώσομαι ἔγνων ἔγνωκα|'+
  'εὑρίσκω εὑρήσω ηὗρον ηὕρηκα|'+
  'πράττω πράξω ἔπραξα πέπραχα|'+
  'ἀκούω ἀκούσομαι ἤκουσα ἀκήκοα|'+
  'μένω μενῶ ἔμεινα μεμένηκα|'+
  'νομίζω νομιῶ ἐνόμισα νενόμικα|'+
  'αἱρέω αἱρήσω εἷλον ᾕρηκα|'+
  'τυγχάνω τεύξομαι ἔτυχον τετύχηκα|'+
  'αἰσθάνομαι αἰσθήσομαι ᾐσθόμην ᾔσθημαι|'+
  'δύναμαι δυνήσομαι ἐδυνήθην δεδύνημαι|'+
  'βούλομαι βουλήσομαι ἐβουλήθην βεβούλημαι|'+
  'φαίνω φανῶ ἔφηνα πέφαγκα|'+
  'ζητέω ζητήσω ἐζήτησα ἐζήτηκα|'+
  'εἰσέρχομαι εἴσειμι εἰσῆλθον εἰσελήλυθα|'+
  'καταλείπω καταλείψω κατέλιπον καταλέλοιπα|'+
  'ἐξέρχομαι ἔξειμι ἐξῆλθον ἐξελήλυθα|'+
  'πυνθάνομαι πεύσομαι ἐπυθόμην πέπυσμαι|'+
  'ἔχω ἕξω ἔσχον ἔσχηκα|'+
  'λαμβάνω λήψομαι ἔλαβον εἴληφα|'+
  'δίδωμι δώσω ἔδωκα δέδωκα|'+
  'ὁράω ὄψομαι εἶδον ἑόρακα|'+
  'ἄγω ἄξω ἤγαγον ἦχα|'+
  'πίνω πίομαι ἔπιον πέπωκα|'+
  'μανθάνω μαθήσομαι ἔμαθον μεμάθηκα|'+
  'γίγνομαι γενήσομαι ἐγενόμην γέγονα|'+
  'ποιέω ποιήσω ἐποίησα πεποίηκα|'+
  'πέμπω πέμψω ἔπεμψα πέπομφα|'+
  'λείπω λείψω ἔλιπον λέλοιπα|'+
  'πείθω πείσω ἔπεισα πέπεικα').split('|').map(s=>['v'+s.split(' ')[0],s.split(' ').join(', ')])
]);
export function schoolCitation(lemma,tag){
 return schoolForms.get(tag[0]+(tag[0]==='n'?tag[6]:'')+lemma.normalize('NFC'))||null;
}

// Solo las anotaciones editoriales del corpus público de Kibotos. Los
// índices UTF-16 y la ventana literal impiden transferirlas a otro contexto.
const reviewedGreek=[
 [
  "δὲ Πολυφήμου τὸ ἄντρον, ὃς ἦν Ποσειδῶνος",
  16,
  "ἄντρον",
  "ἄντρον",
  "n-s---nn-"
 ],
 [
  "τὸ ἄντρον, ὃς ἦν Ποσειδῶνος καὶ Θοώσης",
  14,
  "ἦν",
  "εἰμί",
  "v3siia---"
 ],
 [
  "ἄντρον, ὃς ἦν Ποσειδῶνος καὶ Θοώσης νύμφης",
  14,
  "Ποσειδῶνος",
  "Ποσειδῶν",
  "n-s---mg-"
 ],
 [
  "ὃς ἦν Ποσειδῶνος καὶ Θοώσης νύμφης, ἀνὴρ",
  17,
  "καὶ",
  "καί",
  "c--------"
 ],
 [
  "ἦν Ποσειδῶνος καὶ Θοώσης νύμφης, ἀνὴρ ὑπερμεγέθης",
  18,
  "Θοώσης",
  "Θόωσα",
  "n-s---fg-"
 ],
 [
  "Ποσειδῶνος καὶ Θοώσης νύμφης, ἀνὴρ ὑπερμεγέθης ἄγριος",
  22,
  "νύμφης",
  "νύμφη",
  "n-s---fg-"
 ],
 [
  "καὶ Θοώσης νύμφης, ἀνὴρ ὑπερμεγέθης ἄγριος ἀνδροφάγος",
  19,
  "ἀνὴρ",
  "ἀνήρ",
  "n-s---mn-"
 ],
 [
  "Θοώσης νύμφης, ἀνὴρ ὑπερμεγέθης ἄγριος ἀνδροφάγος, ἔχων",
  20,
  "ὑπερμεγέθης",
  "ὑπερμεγέθης",
  "a-s---mn-"
 ],
 [
  "νύμφης, ἀνὴρ ὑπερμεγέθης ἄγριος ἀνδροφάγος, ἔχων ἕνα",
  25,
  "ἄγριος",
  "ἄγριος",
  "a-s---mn-"
 ],
 [
  "ἀνὴρ ὑπερμεγέθης ἄγριος ἀνδροφάγος, ἔχων ἕνα ὀφθαλμὸν",
  24,
  "ἀνδροφάγος",
  "ἀνδροφάγος",
  "a-s---mn-"
 ],
 [
  "ἐλθὼν δὲ ὁ Κύκλωψ καὶ εἰσελάσας τὰ",
  11,
  "Κύκλωψ",
  "Κύκλωψ",
  "n-s---mn-"
 ],
 [
  "δὲ ὁ Κύκλωψ καὶ εἰσελάσας τὰ ποίμνια",
  12,
  "καὶ",
  "καί",
  "c--------"
 ],
 [
  "ὁ Κύκλωψ καὶ εἰσελάσας τὰ ποίμνια τῇ",
  13,
  "εἰσελάσας",
  "εἰσελαύνω",
  "v-sapamn-"
 ],
 [
  "εἰσελάσας τὰ ποίμνια τῇ μὲν θύρᾳ προσέθηκε",
  21,
  "τῇ",
  "ὁ",
  "l-s---fd-"
 ],
 [
  "ποίμνια τῇ μὲν θύρᾳ προσέθηκε πέτρον ὑπερμεγέθη",
  15,
  "θύρᾳ",
  "θύρα",
  "n-s---fd-"
 ],
 [
  "μὲν θύρᾳ προσέθηκε πέτρον ὑπερμεγέθη καὶ θεασάμενος",
  19,
  "πέτρον",
  "πέτρος",
  "n-s---ma-"
 ],
 [
  "θύρᾳ προσέθηκε πέτρον ὑπερμεγέθη καὶ θεασάμενος αὐτοὺς",
  22,
  "ὑπερμεγέθη",
  "ὑπερμεγέθης",
  "a-s---ma-"
 ],
 [
  "προσέθηκε πέτρον ὑπερμεγέθη καὶ θεασάμενος αὐτοὺς ἐνίους",
  28,
  "καὶ",
  "καί",
  "c--------"
 ],
 [
  "πέτρον ὑπερμεγέθη καὶ θεασάμενος αὐτοὺς ἐνίους κατήσθιεν",
  22,
  "θεασάμενος",
  "θεάομαι",
  "v-sapmmn-"
 ],
 [
  "ὑπερμεγέθη καὶ θεασάμενος αὐτοὺς ἐνίους κατήσθιεν",
  26,
  "αὐτοὺς",
  "αὐτός",
  "p-p---ma-"
 ],
 [
  "θεασάμενος αὐτοὺς ἐνίους κατήσθιεν",
  25,
  "κατήσθιεν",
  "κατεσθίω",
  "v3siia---"
 ],
 [
  "ξένιον ἀποδώσειν ὑπέσχετο. κατασχεθεὶς δὲ ὑπὸ μέθης",
  27,
  "κατασχεθεὶς",
  "κατέχω",
  "v-sappmn-"
 ],
 [
  "σὺν τέσσαρσιν ἑταίροις ἀπώξυνε καὶ πυρώσας ἐξετύφλωσεν",
  23,
  "ἀπώξυνε",
  "ἀποξύνω",
  "v3saia---"
 ],
 [
  "Ὀδυσσεὺς εἴη καὶ ἐκπεφεύγοι τὰς ἐκείνου χεῖρας",
  17,
  "ἐκπεφεύγοι",
  "ἐκφεύγω",
  "v3sroa---"
 ],
 [
  "κατέαξαν, αὐτοὺς δὲ ἐβίβρωσκον. Ὀδυσσεὺς δὲ κόψας",
  20,
  "ἐβίβρωσκον",
  "βιβρώσκω",
  "v3piia---"
 ]
];
export function editorialGreek(text){
  const found=[];
  for(const [passage,offset,word,lemma,tag] of reviewedGreek){
    for(let i=text.indexOf(passage);i>=0;i=text.indexOf(passage,i+1)){
      if(/[\p{L}\p{M}]$/u.test(text.slice(Math.max(0,i-2),i))||
        /^[\p{L}\p{M}]/u.test(text.slice(i+passage.length,i+passage.length+2)))continue;
      const start=i+offset;
      found.push({start,end:start+word.length,word,lemma,tag,
        source:'Kibotos · edición',features:describeExternalPostag(tag),head:schoolCitation(lemma,tag)});
    }
  }
  return found.sort((a,b)=>a.start-b.start);
}

const normLatin=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
 .replace(/æ/g,'ae').replace(/œ/g,'oe').replace(/j/g,'i').replace(/\d+$/u,'').split(',')[0].trim();
const empty=s=>!s?.trim()||/^(?:adj|pron|tr|intr|ac|1|\+ (?:ind|Acc))$/iu.test(s.trim())||/^(?:[-–—…]+|\[traducción pendiente\])$/iu.test(s.trim());
function nativeCandidate(t){return t?.cands?.find(c=>c.lid===t.sel?.lid)}
function fixed(e){
 return e?.preferred||e?.manual||e?.lexLocked||e?.eHead||e?.eTrad||e?.eNote;
}
// Solo para residuos de marcas editoriales. Las traducciones completas
// y las preferencias de usuario tienen prioridad sobre estas glosas.
const elementary=new Map([
 ['suus','su, suyo'],['ut','como, cuando, para que, que'],['dum','mientras, hasta que'],
 ['effugio','escapar, evitar'],['aliquis','alguien, algo'],['mitto','enviar'],
 ['credo','creer, confiar'],['trans','al otro lado de, a través de']
]);
export function schoolGlosses(entries,tokens){
 return entries.map(e=>{
  if(fixed(e)||locked(e)||e.note||e.lid==null)return e;
  const group=tokens.filter(t=>t.sel?.lid===e.lid);
  if(!group.length || group.some(t=>locked(t)||t.note||locked(nativeCandidate(t))||nativeCandidate(t)?.note))return e;
  const first=group[0];
  if(first.praenomenGloss && group.every(t=>t.praenomenGloss===first.praenomenGloss &&
    t.w===first.w && t.cands?.some(c=>c.lid===e.lid&&c.proper))){
   return {...e,head:first.w+'.',trad:first.praenomenGloss,note:'prenombre romano',proper:true};
  }
  const key=normLatin(nativeCandidate(first)?.lemma);
  if(empty(e.trad) && elementary.has(key) && group.every(t=>!nativeCandidate(t)?.proper && normLatin(nativeCandidate(t)?.lemma)===key))
   return {...e,trad:elementary.get(key),source:'Lexicon · glosa escolar'};
  if(empty(e.trad) && group.every(t=>/^quam$/iu.test(t.w)&&nativeCandidate(t)?.pos==='d')){
   return {...e,trad:'que, como, cuán',source:'Lexicon · adverbio'};
  }
  return e;
 });
}

export function probabilisticReadings(tokens,text,prior=deterministicReadings(tokens,text),constructions){
 if(typeof text!=='string'||!Array.isArray(tokens)||tokens.some((t,i)=>!t||t.w!==text.slice(t.s,t.e)||i&&t.s<tokens[i-1].e))return [];
 return predict(tokens,text,prior.concat(editorialGreek(text)),constructions);
}
export function contextualReadings(tokens,text){
 const prior=deterministicReadings(tokens,text);
 const extra=probabilisticReadings(tokens,text,prior).filter(h=>h.morpho);
 return prior.concat(extra).sort((a,b)=>a.start-b.start);
}
