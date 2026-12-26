import test from 'node:test';
import assert from 'node:assert/strict';
import {complete} from './school-engine.mjs';
import {revisedLatin,schoolGlossParts,displaySchoolGloss} from './revised-latin.mjs';

test('La aclaración respeta homónimos, sinónimos y paréntesis',()=>{
  assert.equal(displaySchoolGloss(revisedLatin(26086,'Aurelianus')),'Aureliano (emperador romano)');
  assert.equal(displaySchoolGloss(revisedLatin(26085,'Aurelianus')),'de Aureliano');
  assert.deepEqual(schoolGlossParts('Cos, isla griega'),{meaning:'Cos',note:'isla griega'});
  assert.deepEqual(schoolGlossParts('amar (a alguien)'),{meaning:'amar (a alguien)'});
  for(const meaning of ['Esparta, Lacedemonia','querer, amar','ciudad, capital'])
    assert.deepEqual(schoolGlossParts(meaning),{meaning});
});
test('El motor entrega la aclaración aparte y conserva las ediciones docentes',async()=>{
  const text='Aurelianus';
  const base={language:'la',lemma:text,sourceId:'26086',source:'Collatinus · ia · 26086 · revisar',trad:'original',lid:26086,morphos:[]};
  const cands=[base,{...base,manual:true},{...base,note:'docente'}];
  const result=await complete({tokens:[{w:text,s:0,e:text.length,cands}]},text);
  const [auto,manual,edited]=result.tokens[0].cands;
  assert.equal(auto.trad,'Aureliano');
  assert.equal(auto.note,'emperador romano');
  assert.equal(manual.trad,'original');
  assert.equal(edited.note,'docente');
});

import notes from './school-note-data.mjs';
import {resolveVocabulary,collatinusMeaning} from './vocabulary.mjs';
import {schoolIndex} from './school-search.mjs';
import {analyze} from './school-course.mjs';

test('La identidad y la glosa deben coincidir para utilizar una nota',()=>{
  for(const [key,[original,meaning,note]] of notes){
    assert.ok(meaning.trim()&&note.trim(),key);
    assert.ok(!meaning.includes('+'),key);
    assert.deepEqual(schoolGlossParts(original,key),{meaning,note},key);
    assert.deepEqual(schoolGlossParts(original+'!',key),{meaning:original+'!'},key);
  }
  assert.deepEqual(schoolGlossParts('Esparta, Lacedemonia','la:20814'),{meaning:'Esparta, Lacedemonia'});
  assert.deepEqual(schoolGlossParts('Hades (Plutón), rey de los infiernos','grc:17'),{meaning:'Hades',note:'Plutón; rey de los infiernos'});
});

test('El régimen de μετέχω se muestra fuera de la traducción en consulta, curso y búsqueda inversa',()=>{
  const lemma='μετέχω',brief='participar de, tener parte en (+ gen.)';
  const indices={'grc-lector':{dict:{62001:[lemma,brief,'','ia','','v']}},'collatinus-school-glosses':new Map()};
  const [hit]=resolveVocabulary({language:'grc',input:lemma,candidates:[{sourceId:'62001',lemma,source:'Eulexis'}]},indices);
  const [course]=analyze({rows:{grc:[]}},'μετεῖχον','gr1',[]);
  const lookup=schoolIndex(indices);
  for(const r of [hit,course,lookup.search('participar en').grc[0]]){
    assert.equal(r.meaning,'participar en');
    assert.equal(r.note,'+ gen.');
  }
  assert.equal(lookup.preview('grc',lemma),'participar en (+ gen.)');
  assert.equal(lookup.search('gen').grc.length,0);
  assert.deepEqual(schoolGlossParts('participar en’ (+ gen. CRV)','grc-teacher:307'),{meaning:'participar en',note:'+ gen.'});
});

test('Los regímenes iniciales y finales se separan incluso sin paréntesis',()=>{
  for(const text of ['participar en + gen.','participar en (+ gen.)'])
    assert.deepEqual(schoolGlossParts(text),{meaning:'participar en',note:'+ gen.'});
  assert.deepEqual(schoolGlossParts('+ gen.: sin','grc:11496'),{meaning:'sin',note:'+ gen.'});
  assert.deepEqual(schoolGlossParts('privar de + abl','la:17794'),{meaning:'privar de',note:'+ abl.'});
  assert.deepEqual(schoolGlossParts('de, desde, a partir de','la:1'),{meaning:'de, desde, a partir de',note:'+ abl.; con un verbo pasivo = por'});
});

test('El índice reproducible conserva la fuente aunque la consulta corrija la puntuación',()=>{
  const gloss={sourceId:'481',short:'nadar)',resolved:{language:'es',text:'nadar)'}};
  assert.equal(collatinusMeaning(gloss,{editorial:false}),'nadar)');
  assert.equal(collatinusMeaning(gloss),'nadar');
});
