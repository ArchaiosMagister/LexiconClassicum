import test from 'node:test';
import assert from 'node:assert/strict';
import {spanishSenses} from './spanish-senses.mjs';
import {resolveVocabulary} from './vocabulary.mjs';

test('λέγω conserva las identidades de acostar, reunir y decir',()=>{
 for(const id of [58169,58170])assert.equal(spanishSenses('grc',id,'λέγω'),undefined);
 assert.equal(spanishSenses('grc',58171,'λέγω'.normalize('NFD')).senses[0].meaning,'decir');
 assert.equal(spanishSenses('grc',58171,'λύω'),undefined);
});
test('puto conserva la glosa de procedencia junto a los usos revisados',()=>{
 const [entry]=resolveVocabulary({language:'la',input:'puto'},
  {'collatinus-school-glosses':new Map([['puto',[{head:'puto',id:'18363',meaning:'limpiar, podar'}]]])});
 assert.match(entry.meaning,/pensar/);
 assert.equal(entry.detail,'limpiar, podar');
 assert.equal(entry.senses.length,3);
});

import {schoolIndex} from './school-search.mjs';
test('la búsqueda inversa encuentra los sentidos nuevos y los originales',()=>{
 const {search}=schoolIndex({'collatinus-school-glosses':new Map(),
  'grc-lector':{dict:{47657:['γράφω','arañar, grabar']}}});
 for(const query of ['arañar','escribir','dibujar'])
  assert.ok(search(query).grc.some(r=>r.lemma==='γράφω'));
});

test('la traducción de una expresión permite recuperarla sin perder el sentido principal',()=>{
 const {search}=schoolIndex({'collatinus-school-glosses':new Map([['gratia',[{head:'gratia',id:'9506',meaning:'favor'}]]]),
  'grc-lector':{dict:{60618:['μέλλω','ir a']}}});
 const [entry]=search('DAR LAS GRACIAS').la;
 assert.equal(entry.example.phrase,'gratias agere');
 assert.match(entry.meaning,/favor/);
 assert.equal(search('estar a punto de').grc[0].example.phrase,'μέλλει ἀπιέναι');
});
test('las acepciones de dico no se intercambian entre identidades',()=>{
 assert.match(spanishSenses('la',6620,'dīco').meaning,/decir/);
 assert.match(spanishSenses('la',6621,'dĭco').meaning,/consagrar/);
});

import {reviewedEntries} from './spanish-senses.mjs';
for(const lang of ['la','grc'])test('integridad de todas las acepciones de '+lang,()=>{
 const rows=reviewedEntries(lang);
 assert.ok(rows.length>=100);
 for(const entry of rows){
  assert.equal(spanishSenses(lang,entry.id,entry.lemma),entry);
  assert.ok(entry.senses.length>=2);
  assert.equal(new Set(entry.senses.map(s=>s.phrase)).size,entry.senses.length);
  for(const {phrase,translation,meaning} of entry.senses){
   assert.match(phrase,lang==='la'?/\p{Script=Latin}/u:/\p{Script=Greek}/u);
   assert.match(translation,/\p{Script=Latin}/u);
   assert.ok(meaning.trim());
  }
 }
});
