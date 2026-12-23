import test from 'node:test';
import assert from 'node:assert/strict';
import {arbitrateSentence,rankSentence,orderEntries} from './rank-order.mjs';

const phrase='ad urbem';
const raw=[{w:'ad',s:0,e:2,cands:[]},{w:'urbem',s:3,e:8,cands:[{lemma:'urbs',lid:1,morphos:['acusativo singular','nominativo singular']}]}];
test('la ordenación conserva candidatos y no toca las correcciones',()=>{
 const original=structuredClone(raw);
 const [h]=rankSentence(raw,phrase);
 assert.equal(h.case,'Acc');
 assert.equal(h.certified,false);
 assert.deepEqual(raw,original);
 for(const flag of ['teacherEdited','manual','locked','lexLocked','atlManualReading','preferred','confirmed','eHead','eTrad','eNote']){
  const t={...raw[1],[flag]:true};
  assert.deepEqual(rankSentence([raw[0],t],phrase),[]);
  assert.deepEqual(rankSentence([raw[0],{...raw[1],cands:[{...raw[1].cands[0],[flag]:true}]}],phrase),[]);
 }
 assert.deepEqual(rankSentence([raw[0],{...raw[1],sel:{lid:1,morpho:'nominativo singular'}}],phrase),[]);
 assert.deepEqual(rankSentence(raw,'ad urbēs'),[]);
});
test('las alternativas griegas conservan identidad, no se reescriben los objetos',()=>{
 const candidates=[{lemma:'ἀνήρ',lid:5},{lemma:'ὁ',lid:3}];
 const sorted=orderEntries(candidates,'τῷ','grc',{profile:'guarded'});
 assert.equal(sorted[0],candidates[1]);
 assert.equal(sorted[1],candidates[0]);
 assert.deepEqual(candidates.map(x=>x.lid),[5,3]);
 candidates[0].manual=true;
 assert.equal(orderEntries(candidates,'τῷ','grc'),candidates);
});

test('el consenso de frecuencia no desplaza un lema que admite el mismo caso',()=>{
 const rows=['ἥμερος','ἡμέρα'].map((lemma,lid)=>({lemma,lid,morphos:['genitivo singular']}));
 assert.equal(orderEntries(rows,'ἡμέρας','grc',{profile:'guarded'})[0],rows[1]);
 assert.equal(orderEntries(rows,'ἡμέρας','grc')[0],rows[0]);
});

test('un neutro plural en -a conserva el acusativo inicial ante una propuesta de nominativo',()=>{
 const token={s:0,e:3,w:'tua',cands:[{lemma:'tuus',lid:1,morphos:['acusativo plural neutro','nominativo plural neutro']}]};
 assert.notEqual(rankSentence([token],'tua')[0]?.case,'Nom');
});

test('un voto externo nunca reemplaza una lectura docente ni modifica ranking',()=>{
 const votes=[{start:3,end:8,word:'urbem',lemma:'urbs',case:'Nom'}];
 const fixed=[raw[0],{...raw[1],teacherEdited:true}];
 assert.deepEqual(arbitrateSentence(fixed,phrase,[],votes),{ranking:[],review:[]});
 assert.deepEqual(arbitrateSentence(raw,phrase,[],votes.concat(votes)),{ranking:rankSentence(raw,phrase),review:[]});
});

test('el régimen no inventa casos ausentes de los candidatos',()=>{
 const token={...raw[1],cands:[{lemma:'urbs',lid:1,morphos:['genitivo singular','dativo singular']}]};
 assert.notEqual(rankSentence([raw[0],token],phrase)[0]?.case,'Acc');
});
