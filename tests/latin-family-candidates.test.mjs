import test from 'node:test';
import assert from 'node:assert/strict';
import {latinFamilyCandidates} from '../latin-family-candidates.mjs';
const fixtures=[
 ['abduco','abdūcō,','dūxī, ductum, ĕre','abduco, abduxi, abductum','3ª'],
 ['2 abdico','2 abdīcō,','dīxī, dictum, ĕre','abdico, abdixi, abdictum','3ª'],
 ['abigo','ăbĭgō,','ēgī, āctum, ĕre','abigo, abegi, abactum','3ª'],
 ['abdo','ăbdō,','dĭdī, dĭtum, ĕre','abdo, abdidi, abditum','3ª'],
 ['abjicio','ăbjĭcĭō,','jēcī, jectum, ĕre','abjicio, abjeci, abjectum','mx.'],
 ['afficio','affĭcĭō,','fēcī, fectum, ĕre','afficio, affeci, affectum','mx.'],
 ['recipio','rĕcĭpĭō,','cēpī, ceptum, ĕre','recipio, recepi, receptum','mx.'],
 ['colligo','collĭgō,','lēgī, lectum, ĕre','colligo, collegi, collectum','3ª'],
 ['abeo','ăbĕō,','ĭī, ĭtum, īre','abeo, abii, abitum','irr.'],
 ['proficiscor','prŏfĭcīscor,','fectus sum, ī','proficiscor, profectus sum','3ª'],
 ['congredior','congrĕdĭor,','gressus sum, ī','congredior, congressus sum','mx.'],
 ['confero','confĕrō,','contŭlī, collātum, conferre','confero, contuli, collatum','irr.']
];
test('family signatures require explicit quantities, correct prefix and source principal parts',()=>{
 for(const [rawHead,head,d,latin,conj] of fixtures){
  const r=latinFamilyCandidates({rawHead,head,des:[d],genders:[]});
  assert.ok(r.some(c=>c.teacher?.latin===latin&&c.teacher.meta==='('+conj+')'),rawHead+JSON.stringify(r));
  assert.ok(r.every(c=>c.status==='candidate-needs-check'));
 }
});
test('no arbitrary prefix, missing supine, wrong conjugation or homograph inference',()=>{
 assert.deepEqual(latinFamilyCandidates({rawHead:'xyzduco',head:'xyzduco',des:['dūxī, ductum, ĕre']}),[]);
 assert.deepEqual(latinFamilyCandidates({rawHead:'abdico',head:'abdico',des:['dīxī, dictum, āre']}),[]);
 assert.deepEqual(latinFamilyCandidates({rawHead:'capio',head:'capio',des:['cēpī, captum, ĕre'],genders:['f.']}),[]);
 const p=latinFamilyCandidates({rawHead:'abduco',head:'abduco',des:['dūxī, ĕre']});
 assert.equal(p[0].partial,true);assert.equal(p[0].teacher,undefined);
 assert.deepEqual(latinFamilyCandidates({rawHead:'confero',head:'confero',des:['tŭlī, lātum, ferre']}),[]);
});
