import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyJournal,appendCorrection,mergeJournals,readCorrection,listCorrections,correctionHistory,normalizeJournal,correctionKey} from '../../experimental/corrections/journal.mjs';
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const rec=(targetId='canonical:la:sumo:1',locale='es',field='translation',language='la',kind='lemma')=>({language,kind,targetId,field,locale});
const origin=(app='generador',device=100)=>({app,deviceId:id(device)});
const change=(j,n,record,value,opts={})=>appendCorrection(j,{id:id(n),record,operation:'set',value,origin:origin(),at:'2026-12-11T12:00:00.000Z',expectedHeads:readCorrection(j,record).heads,...opts});
const del=(j,n,r,opts={})=>change(j,n,r,undefined,{operation:'delete',...opts});

test('same canonical target may retain independent Spanish and Valencian corrections',()=>{
 const es=rec(),va=rec('canonical:la:sumo:1','ca-valencia'),base=emptyJournal();
 const a=change(base,1,es,'tomar'),b=change(base,2,va,'prendre',{origin:origin('scrinium',200)});
 const j=mergeJournals(a,b);assert.equal(readCorrection(j,es).value,'tomar');assert.equal(readCorrection(j,va).value,'prendre');
 assert.notEqual(correctionKey(es),correctionKey(va));assert.equal(listCorrections(j).length,2);
});
test('separate canonical homographs and languages never merge by spelling',()=>{
 const a=rec('canonical:la:sumo:1'),b=rec('canonical:la:sumo:2'),c=rec('canonical:la:sumo:1','es','translation','grc');
 const j=change(change(change(emptyJournal(),1,a,'A'),2,b,'B'),3,c,'C');
 assert.equal(listCorrections(j).length,3);assert.equal(readCorrection(j,b).value,'B');
});
test('citation and translation are distinct fields; no curricular fields allowed',()=>{
 const r=rec(),citation=rec(r.targetId,null,'citation');
 const j=change(change(emptyJournal(),1,r,'tomar'),2,citation,'sumo, sumpsi, sumptum (3ª)');
 assert.equal(listCorrections(j).length,2);
 assert.throws(()=>change(j,3,{...r,field:'unit'},'UD4'));
 assert.throws(()=>change(j,3,{...r,locale:'es',field:'citation'},'invalid'));
 assert.throws(()=>change(j,3,{...r,context:'exam-42'},'context'));
});
test('three-way causal merge retains competing values, not timestamp winner',()=>{
 const r=rec(),base=change(emptyJournal(),1,r,'tomar');
 const a=change(base,2,r,'asir',{at:'2026-12-11T12:30:00.000Z'}),b=change(base,3,r,'coger',{origin:origin('scrinium',200)});
 const j=mergeJournals(a,b),p=readCorrection(j,r);
 assert.equal(p.state,'conflict');assert.equal(p.value,undefined);
 assert.deepEqual(p.heads,[id(2),id(3)]);assert.equal(correctionHistory(j,r).length,3);
 assert.throws(()=>change(j,4,r,'elegir'));
 const resolved=change(j,4,r,'asir',{resolveConflict:true});
 assert.equal(readCorrection(resolved,r).value,'asir');assert.equal(correctionHistory(resolved,r).length,4);
 assert.deepEqual(mergeJournals(resolved,b),resolved);
});
test('tombstone wins over unchanged baseline but conflicts with concurrent edit',()=>{
 const r=rec(),base=change(emptyJournal(),1,r,'tomar'),a=del(base,2,r);
 assert.equal(readCorrection(mergeJournals(a,base),r).state,'deleted');
 const b=change(base,3,r,'coger'),conflict=mergeJournals(a,b);
 assert.equal(readCorrection(conflict,r).state,'conflict');
 const resolved=del(conflict,4,r,{resolveConflict:true});
 assert.equal(readCorrection(resolved,r).state,'deleted');
 assert.equal(correctionHistory(resolved,r).length,4);
 const restored=change(resolved,5,r,'tomar');assert.equal(readCorrection(restored,r).value,'tomar');
 assert.equal(correctionHistory(restored,r).length,5);
});
test('concurrent identical values retain both histories but have a single effective value',()=>{
 const r=rec(),base=emptyJournal(),a=change(base,1,r,'tomar'),b=change(base,2,r,'tomar');
 const j=mergeJournals(a,b),p=readCorrection(j,r);
 assert.equal(p.state,'active');assert.equal(p.value,'tomar');assert.equal(p.heads.length,2);
 assert.equal(readCorrection(change(j,3,r,'coger'),r).value,'coger');
});
test('merge is commutative, associative and idempotent for valid journals',()=>{
 const r=rec(),base=emptyJournal(),a=change(base,1,r,'A'),b=change(base,2,r,'B'),c=change(base,3,rec('other'),'C');
 assert.deepEqual(mergeJournals(a,b),mergeJournals(b,a));
 assert.deepEqual(mergeJournals(mergeJournals(a,b),c),mergeJournals(a,mergeJournals(b,c)));
 assert.deepEqual(mergeJournals(a,a),a);
});
test('stale editor and reused ID rejected without mutation',()=>{
 const r=rec(),base=change(emptyJournal(),1,r,'tomar'),next=change(base,2,r,'asir'),before=structuredClone(next);
 assert.throws(()=>change(next,3,r,'coger',{expectedHeads:[id(1)]}));
 assert.throws(()=>change(next,2,r,'coger'));
 assert.throws(()=>mergeJournals(base,change(emptyJournal(),1,r,'other')));
 assert.deepEqual(next,before);
});
test('malformed, incomplete, cross-record or cyclic history fails closed',()=>{
 const r=rec(),base=change(emptyJournal(),1,r,'tomar'),next=change(base,2,r,'asir');
 const missing=structuredClone(next);missing.events.shift();assert.throws(()=>normalizeJournal(missing));
 const wrong=structuredClone(next);wrong.events[0].record.targetId='other';assert.throws(()=>normalizeJournal(wrong));
 const cycle=structuredClone(next);cycle.events[0].parents=[id(2)];assert.throws(()=>normalizeJournal(cycle));
 assert.throws(()=>normalizeJournal({...next,schema:'future/2'}));
 assert.throws(()=>normalizeJournal({...next,exams:[]}));
});
test('merge preserves independent records and does not mutate either input',()=>{
 const a=change(emptyJournal(),1,rec('a'),'A'),b=change(emptyJournal(),2,rec('b'),'B'),aa=structuredClone(a),bb=structuredClone(b);
 assert.equal(listCorrections(mergeJournals(a,b)).length,2);assert.deepEqual(a,aa);assert.deepEqual(b,bb);
 const p=readCorrection(a,rec('a'));p.record.targetId='bad';assert.equal(readCorrection(a,rec('a')).value,'A');
});
