import test from 'node:test';
import assert from 'node:assert/strict';
import { deterministicReadings, combineLatin, markPraenomina, recoverNames } from './school-context.mjs';

const passive='presente de indicativo pasivo, 2ª pers. singular';
const active='presente de indicativo activo, 3ª pers. singular';
const inf='infinitivo de presente activo';
const nom='nominativo singular', acc='acusativo singular', abl='ablativo singular';
const candidate=(lid,lemma,pos,...morphos)=>({lid,lemma,pos,morphos,cats:[pos],proper:/^[A-Z]/u.test(lemma)});
function parse(text,dict={}){
 const data={
  potest:[candidate(1,'possum','v',active)], legere:[candidate(2,'lego','v',passive,inf)],
  laborare:[candidate(3,'laboro','v',passive,inf)], ire:[candidate(4,'eo','v',inf)],
  coepit:[candidate(5,'coepi','v',active)], ...dict
 };
 return [...text.matchAll(/\p{L}+/gu)].map(({0:w,index:s},i)=>{
  const cands=data[w]||[candidate(99,w.toLowerCase(),'d','')],c=cands[0];
  return {i,w,s,e:s+w.length,sent:0,cands,lemma:c?.lemma,sel:c?{lid:c.lid,morpho:c.morphos[0]}:null};
 });
}
test('El regente puede ir antes o después y se admite la coordinación',()=>{
 for(const text of ['potest librum legere','legere coepit','ire et laborare','legere atque laborare potest']){
  const raw=parse(text),out=combineLatin(raw,[],text);
  for(const t of raw.filter(x=>x.sel.morpho===passive)){
   assert.equal(out[t.i].sel.morpho,inf,text);
   assert.equal(t.sel.morpho,passive);
   assert.equal(out[t.i].cands,t.cands);
  }
 }
});
test('Una terminación en -re no basta y se respetan los límites y el tratamiento directo',()=>{
 for(const text of ['legere','tu legere potest','legere. potest','potest si legere','potest, legere','potest tu legere','potest: legere','legere et tu laborare']){
  const raw=parse(text);
  assert.deepEqual(combineLatin(raw,[],text),raw,text);
 }
});
test('Los análisis cerrados no se vuelven a decidir',()=>{
 for(const flag of ['teacherEdited','locked','manual','lexLocked']){
  const text='potest legere',raw=parse(text);
  raw[1][flag]=true;
  assert.equal(combineLatin(raw,[],text)[1],raw[1]);
 }
});
test('Identidad del sustantivo propio frente al adjetivo y abreviatura del prenombre',()=>{
 const text='ad M. Crassum',raw=parse(text,{
  M:[candidate(1,'M','n',abl,acc)],
  Crassum:[candidate(2,'crassus','a','acusativo masculino singular'),candidate(3,'Crassus','n',acc)]
 });
 const result=markPraenomina(combineLatin(raw,[],text),text);
 assert.equal(result[2].sel.lid,3);
 assert.equal(result[1].sel.morpho,acc);
 assert.equal(result[1].praenomenGloss,'Marco');
 assert(!markPraenomina(raw,'ad M  Crassum')[1].praenomenGloss);
});
test('Distingue una forma de fero del sustantivo solo si concuerdan auxiliar y propuesta',()=>{
 const text='latus sum',raw=parse(text,{
  latus:[candidate(1,'latus','n',acc),candidate(2,'fero','v','participio de perfecto pasivo: nominativo masculino singular')],
  sum:[candidate(3,'sum','v',active)]
 });
 raw[1].sum=true;
 const alt=structuredClone(raw);
 alt[0].sel={lid:2,morpho:raw[0].cands[1].morphos[0]};
 const result=combineLatin(raw,alt,text);
 assert.equal(result[0].sel.lid,2);
 assert.deepEqual(result[0].group,[0,1]);
 assert.equal(result[1].aux,true);
 assert(!raw[1].group);
 alt[0].s++;
 assert.deepEqual(combineLatin(raw,alt,text),raw);
});
test('Una propuesta de nombre con inicial mayúscula no sustituye al adverbio',()=>{
 const text='Inde procedit',raw=parse(text,{Inde:[candidate(9,'inde','d',''),candidate(10,'Indus','a','vocativo masculino singular')]});
 const alt=structuredClone(raw);
 alt[0].sel={lid:10,morpho:'vocativo masculino singular'};
 assert.deepEqual(combineLatin(raw,alt,text),raw);
});
test('Una variante solo se incorpora con evidencia del diccionario y sin modificar el original',async()=>{
 const raw=parse('Britania',{Britania:[]});
 const known=candidate(25,'Britannia','n',nom);
 const result=await recoverNames(raw,(_,args)=>parse(args.text,{Britannia:[{...known,trad:'Bretaña'}]}));
 assert.equal(result[0].w,'Britania');
 assert.equal(result[0].sel.lid,25);
 assert.equal(raw[0].sel,null);
 assert.deepEqual(await recoverNames(raw,()=>[]),raw);
});
test('La elipsis del verbo de hábito exige un infinitivo paralelo',()=>{
 const text='ire solet ille, tu de foro legere';
 const raw=parse(text,{solet:[candidate(7,'soleo','v',active)]});
 assert.equal(combineLatin(raw,[],text).at(-1).sel.morpho,inf);
 const other='tu de foro legere';
 assert.equal(combineLatin(parse(other),[],other).at(-1).sel.morpho,passive);
});
test('Una lectura nominal solo cede ante el infinitivo irregular con un regente',()=>{
 const dict={ire:[candidate(4,'iris','n',abl),candidate(7,'eo','v',inf)]};
 for(const text of ['ire','potest ire']){
  const out=combineLatin(parse(text,dict),[],text);
  assert.equal(out.at(-1).sel.lid,text==='ire'?4:7);
 }
});
test('La mayúscula no convierte un ordinal ni un gentilicio en un nombre propio',()=>{
 const dict={
  Primus:[candidate(7,'primus','a','nominativo masculino singular'),candidate(8,'Primus','n',nom)],
  Romam:[candidate(9,'Roma','n',acc)],
  dictator:[candidate(10,'dictator','n',nom)],
  Romanus:[candidate(11,'Romanus','a','nominativo masculino singular'),candidate(12,'Romanus','n',nom)]
 };
 for(const text of ['Primus Romam','dictator Romanus']){
  const raw=parse(text,dict);
  assert.deepEqual(combineLatin(raw,[],text),raw);
 }
});
test('Fieri exige un regente y el infinitivo documentado en el enunciado',()=>{
 const imperative='presente de imperativo pasivo, 2ª pers. singular';
 const dict={fieri:[{...candidate(8,'fio','v',imperative),im:'is, fieri, factus sum'}],solet:[candidate(9,'soleo','v',active)]};
 const t='fieri solet',raw=parse(t,dict);
 const [first]=combineLatin(raw,[],t);
 assert.equal(first.sel.morpho,'infinitivo de presente pasivo');
 assert.deepEqual(first.cands[0].morphos,[imperative,first.sel.morpho]);
 assert.deepEqual(raw[0].cands[0].morphos,[imperative]);
 assert.equal(combineLatin(parse('fieri',dict),[],'fieri')[0].sel.morpho,imperative);
 delete dict.fieri[0].im;
 assert.equal(combineLatin(parse(t,dict),[],t)[0].sel.morpho,imperative);
});
test('El astro se pone, el soldado puede matar',()=>{
 const dict={
  Sol:[candidate(10,'sol','n',nom)],
  Miles:[candidate(11,'miles','n',nom)],
  occidere:[{...candidate(12,'occīdo','v',passive,inf),im:'is, ere, occidi, occisum'},
            {...candidate(13,'occĭdo','v',passive,inf),im:'is, ere, occidi, occasum'}]
 };
 for(const [text,lid] of [['Sol occidere potest',13],['Miles occidere potest',12]]){
  const [,verb]=combineLatin(parse(text,dict),[],text);
  assert.equal(verb.sel.lid,lid);
  assert.equal(verb.sel.morpho,inf);
 }
});
test('La disyunción permite coordinar complementos de un regente compartido',()=>{
 const text='ire iubet librosque legere domi, aut laborare';
 const raw=parse(text,{iubet:[candidate(7,'iubeo','v',active)]});
 const out=combineLatin(raw,[],text);
 assert.equal(out[3].sel.morpho,inf);
 assert.equal(out.at(-1).sel.morpho,inf);
 for(const other of ['ire. aut legere','ire, aut tu legere','ire, aut potest. legere']){
  assert.equal(combineLatin(parse(other),[],other).at(-1).sel.morpho,passive);
 }
});
test('La cópula y un sustantivo neutro no bastan para formar una pasiva',()=>{
 const text='erat portentum';
 const part='participio de perfecto pasivo: nominativo neutro singular';
 const raw=parse(text,{
  erat:[candidate(10,'sum','v',active)],
  portentum:[{...candidate(11,'portentum','n',nom),im:'i, n.'},candidate(12,'portendo','v',part)]
 });
 raw[0].sum=true;
 const extra=structuredClone(raw);
 extra[1].sel={lid:12,morpho:part};
 assert.deepEqual(combineLatin(raw,extra,text),raw);
});
test('Un étnico en plural puede tener dos lemas y conserva sus alternativas',async()=>{
 const raw=parse('a Lacedemoniis',{Lacedemoniis:[]});
 const entry=(id,l)=>({...candidate(id,l,'n','dativo plural','ablativo plural'),trad:'lacedemonios'});
 const result=await recoverNames(raw,(_,args)=>parse(args.text,{
  Lacedaemoniis:[entry(2,'Lacedaemonii'),entry(3,'Lacedaemonius')]
 }));
 assert.equal(result[1].sel.lid,2);
 assert.equal(result[1].sel.morpho,'ablativo plural');
 assert.equal(result[1].w,raw[1].w);
 assert.equal(result[1].cands.length,2);
});
test('Una propuesta de acusativo plural no descarta un sujeto singular concordante',()=>{
 const text='dies advenit',raw=parse(text,{
  dies:[candidate(7,'dies','n',nom,'acusativo plural')],
  advenit:[candidate(8,'advenio','v',active)]
 });
 const extra=structuredClone(raw);
 extra[0].sel.morpho='acusativo plural';
 assert.deepEqual(combineLatin(raw,extra,text),raw);
});

test('doble dativo de interés y finalidad, en ambos órdenes',()=>{
 const dict={castris:[candidate(1,'cāstra','n','ablativo plural','dativo plural')],
  praesidio:[candidate(2,'praesidium','n',abl,'dativo singular')],
  nobis:[candidate(3,'nos','p','ablativo plural','dativo plural')],
  auxilio:[candidate(4,'auxilium','n',abl,'dativo singular')],
  venit:[candidate(5,'venio','v',active)]};
 dict.præsidio=dict.praesidio;
 for(const text of ['castris praesidio','præsidio castris','nobis auxilio venit']){
  const raw=parse(text,dict),out=combineLatin(raw,[],text);
  assert.equal(deterministicReadings(raw,text).filter(r=>r.evidence?.construction).length,2);
  for(const t of out.slice(0,2)){
   assert.equal(t.latinEvidence.construction,'Doble dativo');
   assert.equal(t.sel.morpho,t.cands[0].morphos[1]);
   assert.equal(t.cands,raw[t.i].cands);
  }
 }
 for(const text of ['in castris praesidio','castris, praesidio','nobis auxilio','castris praesidio']){
  const raw=parse(text,dict);
  if(text==='castris praesidio')raw[0].teacherEdited=true;
  assert.ok(combineLatin(raw,[],text).every(t=>!t.latinEvidence?.construction));
 }
});

test('finalidad con sum y coordinación sin beneficiario expreso',()=>{
 const dat='dativo singular';
 const dict={præsidio:[candidate(1,'præsĭdĭum','n',abl,dat)],
  ornamento:[candidate(2,'ornamentum','n',abl,dat)],
  sit:[candidate(3,'sum','v','presente de subjuntivo activo, 3ª pers. singular')],
  est:[candidate(4,'sum','v',active)]};
 for(const text of ['quæ præsidio et ornamento sit','est ornamento atque præsidio','ornamento est']){
  const raw=parse(text,dict),before=structuredClone(raw);
  const hits=deterministicReadings(raw,text);
  assert.deepEqual(hits.map(h=>h.word),raw.filter(t=>t.sel.morpho===abl).map(t=>t.w));
  assert.ok(hits.every(h=>h.morpho===dat&&h.evidence.reason==='Dativo de finalidad'));
  assert.deepEqual(raw,before);
 }
 for(const text of ['in præsidio et ornamento sit','sine ornamento est','præsidio et ornamento, sit','præsidio et ornamento venit','est in præsidio','in magno præsidio est','cum armis et ornamento est']){
  assert.deepEqual(deterministicReadings(parse(text,dict),text),[],text);
 }
 const text='præsidio et ornamento sit';
 for(const flag of ['teacherEdited','manual','note','confirmed']){
  const raw=parse(text,dict);
  raw[0][flag]=true;
  assert.deepEqual(deterministicReadings(raw,text),[]);
 }
});
