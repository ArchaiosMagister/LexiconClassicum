import {test} from 'node:test';
import assert from 'node:assert/strict';
import {infinitivosLatinos} from './contexto.mjs';
const inf='infinitivo de presente activo';
const passive='presente de indicativo pasivo, 2ª pers. singular';
const active='perfecto de indicativo activo, 3ª pers. singular';
const input='frumentum comportare reliquasque copias exspectare instituit';
function example(text=input){
 const forms={frumentum:['acusativo singular'],comportare:[passive,inf],copias:['acusativo plural'],exspectare:[passive,inf],instituit:[active]};
 return [...text.matchAll(/\w+/gu)].map(({0:w,index:s},lid)=>{
  const morphos=forms[w]||[];
  return {w,s,e:s+w.length,cands:[{lemma:w==='instituit'?'instituo':w,lid,morphos}],sel:{lid,morpho:morphos[0]}};
 });
}
test('Coordinación con -que, sin alterar los candidatos',()=>{
 const raw=example(),out=infinitivosLatinos(raw,input);
 for(const i of [1,4]){
  assert.equal(out[i].sel.morpho,inf);
  assert.equal(raw[i].sel.morpho,passive);
  assert.equal(out[i].cands,raw[i].cands);
 }
});
test('Exigir verbo regente, acusativo y continuidad',()=>{
 for(const phrase of ['comportare','tu comportare instituit','frumentum comportare. instituit','frumentum comportare dixit']){
  const raw=example(phrase);
  assert.deepEqual(infinitivosLatinos(raw,phrase),raw);
 }
});
test('Una decisión explícita se conserva',()=>{
 const raw=example();
 raw[1].teacherEdited=true;
 assert.equal(infinitivosLatinos(raw,input)[1],raw[1]);
});
import {infinitivosPosteriores,contextoGriego} from './contexto.mjs';
test('Regente antepuesto y límite de oración',()=>{
 const text='instituit frumentum comportare';
 assert.equal(infinitivosPosteriores(example(text),text)[2].sel.morpho,inf);
 const blocked='instituit. frumentum comportare';
 assert.equal(infinitivosPosteriores(example(blocked),blocked)[2].sel.morpho,passive);
});
test('El régimen y la concordancia conservan los análisis alternativos',()=>{
 const dat='dativo femenino singular',gen='genitivo femenino singular';
 const noun={w:'τιμῇ',s:3,e:7,cands:[{lid:5,morphos:[dat,gen]}]};
 const prep={w:'ἐν',s:0,e:2};
 const t=contextoGriego([prep,noun],'ἐν τιμῇ')[1];
 assert.equal(t.sel.morpho,dat);
 assert.deepEqual(t.cands[0].morphos,[dat,gen]);
 assert.equal(contextoGriego([prep,{...noun,s:4}],'ἐν, τιμῇ')[1].sel,undefined);
 const art={w:'τῆς',s:0,e:3,sel:{lid:1},cands:[{lemma:'ὁ',lid:1,morphos:[gen]}]};
 const word={w:'Ἀθηνᾶς',s:4,e:10,cands:[{lid:2,morphos:[gen,'acusativo femenino plural']}]};
 assert.equal(contextoGriego([art,word],'τῆς Ἀθηνᾶς')[1].sel.morpho,gen);
 const ambiguous={...word,cands:[...word.cands,{lid:3,morphos:[gen]}]};
 assert(!contextoGriego([art,ambiguous],'τῆς Ἀθηνᾶς')[1].sel);
});
