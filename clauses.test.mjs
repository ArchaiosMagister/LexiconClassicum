import test from 'node:test';
import assert from 'node:assert/strict';
import {predict} from './probability.mjs';
import {complete} from './school-engine.mjs';

const c=(lemma,pos,...morphos)=>({lid:lemma,lemma,pos,morphos,trad:'glosa'});
const noun=(lemma,im,...m)=>({...c(lemma,'n',...m),im});
const part=m=>'participio de perfecto pasivo: '+m;
const urbe=['urbe',noun('urbs','urbis, f.','ablativo singular')];
const capta=['capta',c('capio','v',part('nominativo femenino singular'),part('ablativo femenino singular'))];
const legam=['legam',c('lego','v','futuro de indicativo activo, 1ª pers. singular','presente de subjuntivo activo, 1ª pers. singular')];
function sentence(...spec){
 let text='';
 const tokens=spec.map(x=>{
  const [w,...cands]=typeof x==='string'?[x]:x;
  if(text)text+=' ';
  const s=text.length;
  text+=w;
  return {s,e:text.length,w,cands,sent:0};
 });
 return {tokens,text};
}
function run({tokens,text},prior=[]){
 const spans=[];
 const hits=predict(tokens,text,prior,spans).filter(h=>h.evidence.clause);
 return {hits,spans};
}
test('ablativo absoluto en ambos órdenes con límites del original',()=>{
 for(const s of [sentence(urbe,capta),sentence(capta,urbe)]){
  const before=structuredClone(s);
  const {hits:[h],spans:[a]}=run(s);
  assert.equal(a.kind,'ablative-absolute');
  assert.equal(h.morpho,part('ablativo femenino singular'));
  assert.equal(h.certified,false);
  assert.equal(s.text.slice(a.start,a.end),a.text);
  assert.deepEqual(s,before);
  assert.deepEqual(run(s,[{start:h.start}]).hits,[]);
 }
});
test('el plural en -is permite sugerir el grupo sin resolver dativo y ablativo',()=>{
 const s=sentence('his',['rebus',noun('res','rei, f.','ablativo plural','dativo plural')],
 ['cognitis',c('cognosco','v',part('ablativo femenino plural'),part('dativo femenino plural'))]);
 const {hits,spans:[a]}=run(s);
 assert.equal(a.ambiguousCase,true);
 assert.equal(a.text,s.text);
 assert.equal(hits.length,0);
});
test('genitivo absoluto con homónimos conserva las identidades y el género abierto',()=>{
 const s=sentence(['ἡλίου',noun('ἥλιος','','genitivo masculino singular'),noun('Ἥλιος','','genitivo masculino o femenino o neutro singular')],
 ['ἀνατέλλοντος',c('ἀνατέλλω','v','participio de presente activo: genitivo masculino o neutro singular')]);
 const {hits,spans:[a]}=run(s);
 assert.equal(a.kind,'genitive-absolute');
 assert.equal(a.head,null);
 assert.equal(a.gender,null);
 assert.deepEqual(hits,[]);
});
test('un participio concertado exige concordancia y una sola flexión',()=>{
 const s=sentence(['λόγον',noun('λόγος','','acusativo masculino singular')],
 ['λαλούμενον',c('λαλέω','v','participio de presente medio-pasivo: acusativo masculino singular',
 'participio de presente medio-pasivo: nominativo o vocativo o acusativo neutro singular')]);
 const {hits,spans}=run(s);
 assert.equal(spans[0].kind,'participle-agreement');
 assert.equal(hits[0].morpho,s.tokens[1].cands[0].morphos[0]);
});
test('una preposición, una pausa o una edición impiden construir el absoluto',()=>{
 assert.deepEqual(run(sentence('in',urbe,capta)).spans,[]);
 for(const gap of [',',';','\n']){
  const s=sentence(urbe,capta);
  s.text=s.text.replace(' ',gap);
  assert.deepEqual(run(s).spans,[]);
 }
 for(const patch of [{manual:true},{teacherEdited:true},{locked:true},{note:'lectura'},{sent:2}]){
  const s=structuredClone(sentence(urbe,capta));
  Object.assign(s.tokens[0],patch);
  assert.deepEqual(run(s).spans,[]);
 }
});
test('ut con una conjunción sin flexión conserva la persona del lector',async()=>{
 const s=sentence(['ut',c('ut','c','')],legam);
 const result=await complete({tokens:s.tokens},s.text);
 assert.equal(result.constructionSuggestions[0].kind,'subjunctive');
 assert.equal(result.probabilistic[0].morpho,legam[1].morphos[1]);
 assert.equal(result.tokens[1].sel,undefined);
 assert.deepEqual(run(sentence('ut','tu',legam)).hits,[]);
});
test('una forma nominal competidora no se convierte en verbo tras ut',()=>{
 const s=sentence('ut',['naves',c('navo','v','presente de subjuntivo activo, 2ª pers. singular'),noun('navis','is, f.','acusativo plural')]);
 assert.deepEqual(run(s).spans,[]);
});
for(const [marker,kind] of [['ἵνα','purpose'],['ἐὰν','conditional'],['ὅταν','temporal']]){
 test(marker+' con subjuntivo griego. Respetar el futuro alternativo',()=>{
  const s=sentence(marker,'μή',['γένηται',c('γίγνομαι','v','aoristo de subjuntivo medio, 3ª pers. singular')]);
  assert.equal(run(s).spans[0].kind,kind);
  s.tokens[2].cands[0].morphos.push('futuro de indicativo medio, 3ª pers. singular');
  assert.deepEqual(run(s).spans,[]);
 });
}
test('una subordinada de indicativo solo proporciona contexto',()=>{
 const {hits,spans}=run(sentence('quia',['amat',c('amo','v','presente de indicativo activo, 3ª pers. singular')]));
 assert.equal(spans[0].kind,'causal');
 assert.equal(hits.length,0);
});
test('el dativo no basta para preferir el participio a la forma personal de φημί',()=>{
 const s=sentence(['Ἕλλησιν',noun('Ἕλλην','','dativo masculino plural')],
 ['φασὶ',c('φημί','v','presente de indicativo activo, 3ª pers. plural','participio de presente activo: dativo masculino o neutro plural')]);
 assert.deepEqual(run(s).spans,[]);
});
test('no convertir prohibiciones o relativas intercaladas en subordinadas del primer nexo',()=>{
 assert.deepEqual(run(sentence('ne',legam)).spans,[]);
 const relative=['quem',c('qui','p','acusativo masculino singular')];
 assert.deepEqual(run(sentence('quia',relative,['misit',c('mitto','v','perfecto de indicativo activo, 3ª pers. singular')])).spans,[]);
});
test('las notas originales se conservan y cualquier cambio vuelve a bloquear el análisis',()=>{
 const marker={...c('ut','c',''),note:'+ ind.',lexicalNote:'+ ind.'};
 const s=sentence(['ut',marker],legam);
 assert.equal(run(s).hits.length,1);
 assert.equal(marker.note,'+ ind.');
 marker.note='corrección propia';
 assert.deepEqual(run(s).spans,[]);
 marker.note=marker.lexicalNote;
 marker.teacherEdited=true;
 assert.deepEqual(run(s).spans,[]);
});
test('genitivo absoluto con artículo interpuesto y verbo principal',()=>{
 const s=sentence(['ἐλθόντος',c('ἔρχομαι','v','participio de aoristo activo: genitivo masculino o neutro singular')],
  'τοῦ',['ἀνδρός',noun('ἀνήρ','','genitivo masculino singular')],['ἔφυγον',c('φεύγω','v','aoristo de indicativo activo, 3ª pers. plural')]);
 assert.equal(run(s).spans[0].kind,'genitive-absolute');
 s.tokens[1].w='τῆς';
 s.text=s.text.replace('τοῦ','τῆς');
 assert.deepEqual(run(s).spans,[]);
});
