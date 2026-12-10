import test from 'node:test';
import assert from 'node:assert/strict';
import {latinIdentity,greekIdentity,latinParts,compareCollatinus,compareMorpheusLatin,compareEulexis,compareMorpheusGreek,agreement} from '../morph-evidence.mjs';
test('identity preserves homograph labels and Greek accents',()=>{
 assert.deepEqual(latinIdentity('sum#1'),{raw:'sum#1',lemma:'sum',number:'1'});
 assert.equal(latinIdentity('1 prŏjĭcĭō').lemma,'proiicio');
 assert.equal(greekIdentity('ἐπιϐάλλω'),greekIdentity('ἐπιβάλλω'));
 assert.notEqual(greekIdentity('λογός'),greekIdentity('λόγος'));
});
test('Latin agreement requires explicit traits, not a homographic token',()=>{
 const perfect={lemma:'amo',morphos:['1ª singular perfecto de indicativo activo']};
 const m={lemma:'amo',tense:'perfect',mood:'indicative',person:'first',grammaticalNumber:'singular',voices:['active']};
 const a=compareCollatinus('amo','perfect',[perfect]),b=compareMorpheusLatin('amo','perfect',[m]);
 assert.equal(agreement(a,b),'both-traits');
 assert.equal(compareCollatinus('amo','supine',[perfect]).status,'lemma-only');
 assert.equal(compareMorpheusLatin('amo','perfect',[{...m,tense:'pluperfect'}]).status,'lemma-only');
 assert.deepEqual(latinParts({perfect:'profectus sum',supine:null}),[{kind:'deponent-perfect',value:'profectus',source:'profectus sum'}]);
});
test('Greek evidence checks exact accent, gender, number, case and tense',()=>{
 const n={kind:'genitive',head:'λόγος',value:'λόγου',genderNumber:['m.sg']};
 const e={base:'λόγος',preverbes:[],formes:[{forme:'λόγου',morpho:'genitivo masculino singular'}]};
 assert.equal(compareEulexis(n,[e]).status,'traits-match');
 assert.equal(compareEulexis(n,[{...e,formes:[{forme:'λογοῦ',morpho:'genitivo masculino singular'}]}]).status,'lemma-only');
 assert.equal(compareEulexis(n,[{...e,preverbes:['ἐπί']}]).status,'other-lemma');
 const g={lemma:'lo/gos',grammaticalCases:['genitive'],genders:['masculine'],grammaticalNumber:'singular',mood:null};
 assert.equal(compareMorpheusGreek(n,[g],()=> 'λόγος').status,'traits-match');
 const v={kind:'future',head:'λύω',value:'λύσω',tense:'future',voice:'active'};
 const x={base:'λύω',preverbes:[],formes:[{forme:'λύσω',morpho:'futuro de indicativo activo, 1ª pers. singular'}]};
 assert.equal(compareEulexis(v,[x]).status,'traits-match');
 assert.equal(compareEulexis({...v,voice:'passive'},[x]).status,'lemma-only');
});
