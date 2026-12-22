import test from 'node:test';
import assert from 'node:assert/strict';
import {complete,buildVocabulary} from './school-engine.mjs';

test('preserva expresiones docentes y añade las demás una sola vez',async()=>{
  const text='tribunus plebis et magister equitum';
  const saved={start:0,end:15,manual:true,meaning:'revisado'};
  const doc={tokens:[],expressions:[saved]};
  const result=await complete(doc,text);
  assert.equal(result.expressions.length,2);
  assert.equal(result.expressions[0],saved);
  assert.deepEqual(await complete(result,text),result);
  assert.equal(doc.expressions.length,1);
});

test('agrupa por identidad sin resolver ni borrar variantes',()=>{
  const row=(lid,trad)=>({sel:{lid},cands:[{language:'la',lemma:'liber',key:String(lid),lid,trad}]});
  const result=buildVocabulary({tokens:[row(1,'libro'),row(2,'libre'),row(1,'obra'),{cands:[]}]});
  assert.equal(result.entries.length,2);
  assert.deepEqual(result.entries[0].occurrences.map(o=>o.choice.trad),['libro','obra']);
  assert.equal(result.unresolved.length,1);
});

import {contextRules,suggestUnits} from './school-engine.mjs';
test('la concordancia griega conserva las decisiones y las fronteras',()=>{
 const text='ἐν χώρᾳ';
 const d='dativo singular femenino',n='nominativo plural femenino';
 const raw=[{w:'ἐν',s:0,e:2},{w:'χώρᾳ',s:3,e:7,cands:[{lemma:'χώρα',lid:1,morphos:[n,d]}]}];
 const result=contextRules.contextualReadings(raw,text);
 assert.equal(result.length,1);
 assert.equal(result[0].morpho,d);
 assert.ok(!raw[1].sel);
 for(const lock of ['manual','locked','teacherEdited','lexLocked']){
   assert.deepEqual(contextRules.contextualReadings([raw[0],{...raw[1],[lock]:true}],text),[]);
 }
 assert.deepEqual(contextRules.contextualReadings(raw,'ἐν,χώρᾳ'),[]);
 assert.deepEqual(contextRules.contextualReadings(raw,'ἐν χώρα'),[]);
});
test('la glosa de una ficha corregida prevalece incluso con un campo vacío',()=>{
 const tokens=[{sel:{lid:1},cands:[{lid:1,lemma:'mitto'}]}];
 const entry={lid:1,trad:''};
 assert.equal(contextRules.schoolGlosses([entry],tokens)[0].trad,'enviar');
 const locked={...entry,eTrad:true};
 assert.equal(contextRules.schoolGlosses([locked],tokens)[0],locked);
});
test('la edición griega requiere su contexto y el reconocimiento latino no fuerza una agrupación',()=>{
 assert.deepEqual(contextRules.editorialGreek('ἦν'),[]);
 assert.equal(suggestUnits('prima luce').automatic.length,0);
 assert.ok(suggestUnits('prima luce').suggestions.some(row=>row.id==='phrase:prima-luce'));
});
