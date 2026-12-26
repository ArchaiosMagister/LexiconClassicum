import {test} from 'node:test';
import assert from 'node:assert/strict';
import {checkGaffiotTree,compareArticles,checkBailly} from '../scripts/dictionary-update.mjs';
import {inherited,needsDictionary,editions} from '../dictionary-updates.mjs';
import {BAILLY_PIN} from '../dictionary-pins.mjs';

const compare=(a,b)=>compareArticles(a,b,r=>r[0],r=>r[1]);
const old=[['amo','amar'],['bellum','guerra'],['bellum','bello']];
test('Los desplazamientos conservan homónimos, historial y favoritos entre varias ediciones',()=>{
  const next=[['a','de'],old[2],['amo','querer'],old[1]];
  const shifts=compare(old,next);
  const history=[{lang:'la',from:'v1',to:'v2',shifts},{lang:'la',from:'v2',to:'v3',shifts:[[1,1]]}];
  const value={favorites:[{ordinal:1,head:'bellum'},{ordinal:2,head:'bellum'}],recent:[{ordinal:0,head:'amo'}]};
  const storage={getItem:k=>k==='v1'?JSON.stringify(value):null};
  const lib=inherited(storage,'la','v3',k=>k,'library',history);
  assert.deepEqual(lib.favorites.map(r=>r.ordinal),[4,2]);
  assert.equal(lib.recent[0].ordinal,3);
  assert.equal(value.recent[0].ordinal,0);
  assert.equal(inherited(storage,'grc','v3',k=>k,'favorites',history),undefined);
});
test('Bloquea pérdidas, homónimos ambiguos, artículos vacíos y cambios de licencia',()=>{
  assert.throws(()=>compare(old,old.slice(1)),/perdido/);
  assert.throws(()=>compare(old,[old[0],old[1],['bellum','otro']]),/ambiguo/);
  assert.throws(()=>compare(old,[['amo',''],...old.slice(1)]),/vaciado/);
  assert.throws(()=>checkGaffiotTree([{name:'gaffiot.json'},{name:'README.md',sha:'test'}]),/licencia/);
  assert.throws(()=>checkBailly({license_files:[{text:'otro texto'}]}),/licencia/);
});
test('Los dispositivos no reinstalan la misma edición ni degradan una edición desconocida',()=>{
  assert(needsDictionary('la',{installed:false}));
  assert(!needsDictionary('la',{installed:true,edition:editions.la}));
  assert(!needsDictionary('grc',{installed:true,revision:BAILLY_PIN.sha256}));
  assert(!needsDictionary('grc',{installed:true,revision:'future'}));
});
test('La migración griega cambia los favoritos y conserva consultas y preferencias',()=>{
  const history=[{lang:'grc',from:'a',to:'b',shifts:[[2,1]]}];
  for(const [name,value,expected] of [['favorites',[{ordinal:2}],[{ordinal:3}]],['recent',[{query:'λόγος'}],[{query:'λόγος'}]],['mode','es','es']]){
    const storage={getItem:k=>k==='a'?JSON.stringify(value):null};
    assert.deepEqual(inherited(storage,'grc','b',id=>id,name,history),expected);
  }
});
