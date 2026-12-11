import {test} from 'node:test';
import assert from 'node:assert/strict';
import {candidateKey} from '../../portable-identity.mjs';
import {emptyJournal,appendCorrection,mergeJournals,listCorrections} from '../../experimental/corrections/journal.mjs';
import {managerRows,filterManagerRows,displayCorrectionValue} from '../../experimental/corrections/manager-model.mjs';
const key=n=>candidateKey({source:'Collatinus',sourceId:n}),uid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const rec=(n,locale='es')=>({language:'la',kind:'lemma',targetId:key(n),field:'translation',locale});
const change=(j,n,record,value,expectedHeads=[],more={})=>appendCorrection(j,{record,id:uid(n),operation:'set',value,origin:{app:'lexicon',deviceId:uid(900)},at:'2026-12-11T12:00:00.000Z',expectedHeads,...more});
const targets=[{language:'la',kind:'lemma',targetId:key(1),headword:'accido'},{language:'la',kind:'lemma',targetId:key(2),headword:'accido'}];
test('manager retains identical head labels as separate stable records, conflicts first and locale filters',()=>{
 const a=change(emptyJournal(),1,rec(1),'caer'),b=change(emptyJournal(),2,rec(1),'suceder');
 let j=mergeJournals(a,b);j=change(j,3,rec(2,'ca-valencia'),'caure');const model=managerRows({corrections:listCorrections(j)},targets);
 assert.equal(model.counts.conflict,1);assert.equal(model.rows[0].projection.state,'conflict');assert.notEqual(model.rows[0].projection.key,model.rows[1].projection.key);
 assert.equal(filterManagerRows(model.rows,{locale:'ca-valencia'}).total,1);assert.equal(filterManagerRows(model.rows,{query:'suceder'}).total,1);
 assert.equal(filterManagerRows(model.rows,{language:'grc'}).total,0);
});
test('manager pagination clamps stale offset and returns independent copies',()=>{
 let j=emptyJournal();for(let i=1;i<=5;i++)j=change(j,i,rec(i),'valor '+i);
 const m=managerRows({corrections:listCorrections(j)},[]),a=filterManagerRows(m.rows,{limit:2,offset:99});
 assert.equal(a.offset,4);assert.equal(a.rows.length,1);assert.equal(a.hasNext,false);
 a.rows[0].projection.value='modified';assert.notEqual(m.rows.at(-1).projection.value,'modified');
 assert.throws(()=>filterManagerRows(m.rows,{limit:0}));
});
test('manager renders scalar strings as values and never exposes raw French legacy sense key',()=>{
 assert.equal(displayCorrectionValue('translation','<b>literal</b>'),'<b>literal</b>');
 assert.equal(displayCorrectionValue('sensePreference','ancienne source française'),'Referencia antigua sin verificar');
 assert.equal(displayCorrectionValue('translation',undefined),'Original / retirada');
});
