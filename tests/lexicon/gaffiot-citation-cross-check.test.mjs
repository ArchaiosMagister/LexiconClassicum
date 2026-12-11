import test from 'node:test';
import assert from 'node:assert/strict';
import {buildIndex} from '../../core.mjs';
import {candidateKey} from '../../portable-identity.mjs';
import {compareGaffiotCitation,prepareGaffiotCrossCheck} from '../../experimental/lexicon/gaffiot-citation-cross-check.mjs';
const identity=candidateKey({source:'Collatinus',sourceId:'12'});
const form=(surface,sourceTagId)=>({surface,sourceTagId,sourceTag:'original tag '+sourceTagId});
const common={sourceId:'12',identity,status:'incomplete',selected:null,requiresConfirmation:true};
const verb={...common,pos:'v',diagnostic:'present-perfect-without-supine-evidence',entry:'abhorreo, abhorrui (2ª)',slots:{presentFirstActive:[form('ăbhōrrĕo',121)],perfectFirstActive:[form('abhorrui',139)],supineInUm:[],perfectParticipleNomMasc:[]}};
const row=(latin_raw,latin,french,id=1)=>({latin_raw,latin,french,id});
const index=(...rows)=>buildIndex(rows);
test('full source parts must agree with exact native head, perfect and conjugation',()=>{
 const d=structuredClone(verb),g=row('abhorreo','ăbhorrĕo','\\des{abhorrui, abhorritum, ēre} definition');
 const result=compareGaffiotCitation(d,index(g));
 assert.equal(result.status,'review-candidate');assert.equal(result.proposals[0].entry,'abhorreo, abhorrui, abhorritum (2ª)');
 assert.equal(result.proposals[0].method,'full-printed-form');assert.equal(result.proposals[0].selected,null);assert.equal(result.proposals[0].certified,false);
 assert.equal(result.proposals[0].originalIdentity,identity);assert.notEqual(result.proposals[0].dictionaryIdentity,identity);assert.deepEqual(d,verb);
 for(const wrong of ['\\des{abhorri, abhorritum, ēre} def','\\des{abhorrui, abhorritum, ĕre} def','\\des{abhorrui, ēre} def','\\latv{abhorritum} def'])assert.equal(compareGaffiotCitation(d,index(row('abhorreo','abhorreo',wrong))).proposals.length,0);
});
test('bounded suffix reconstruction has an explicit source signature, never an invented supine',()=>{
 const d={...verb,entry:'moneo, monui (2ª)',slots:{...verb.slots,presentFirstActive:[form('moneo',121)],perfectFirstActive:[form('monui',139)]}};
 const r=compareGaffiotCitation(d,index(row('moneo','moneo','\\des{ui, itum, ēre} def')));
 assert.equal(r.proposals[0].entry,'moneo, monui, monitum (2ª)');assert.equal(r.proposals[0].method,'bounded-source-suffix');
 assert.equal(compareGaffiotCitation(d,index(row('moneo','moneo','\\des{ui, ēre} def'))).proposals.length,0);
});
test('homographs remain distinct; relaxed spelling is not accepted as identity',()=>{
 const d={...verb,entry:'video, vidi (2ª)',slots:{...verb.slots,presentFirstActive:[form('video',121)],perfectFirstActive:[form('vidi',139)]}};
 const a=compareGaffiotCitation(d,index(row('1 video','video','\\des{vidi, visum, ēre} def'),row('2 video','video','\\des{vidi, visum, ēre} def',2),row('uideo','uideo','\\des{uidi, uisum, ēre} def',3)));
 assert.equal(a.status,'multiple-dictionary-identities');assert.equal(a.matches.length,3);assert.equal(a.proposals.length,2);
 assert.notEqual(a.proposals[0].dictionaryIdentity,a.proposals[1].dictionaryIdentity);assert.equal(a.matches[2].relation,'relaxed-spelling-only');
});
test('nominal source gender requires exact native genitive and explicit gender field',()=>{
 const d={...common,pos:'n',category:'third',diagnostic:'nom-gen-present-gender-not-parsed',entry:'absis, absidis',slots:{nomSingular:[form('absis',1)],genSingular:[form('absidis',4)]}};
 const r=compareGaffiotCitation(d,index(row('absis','absis','\\des{idis}, \\gen{f.} def')));
 assert.equal(r.proposals[0].entry,'absis, absidis (f.)');assert.equal(r.proposals[0].method,'native-genitive-matches-source-suffix');
 assert.equal(compareGaffiotCitation(d,index(row('absis','absis','\\des{oris}, \\gen{f.} def'))).proposals.length,0);
 assert.equal(compareGaffiotCitation(d,index(row('absis','absis','\\des{idis}, \\gen{n. pr.} def'))).proposals.length,0);
 assert.throws(()=>compareGaffiotCitation({...d,identity:'other'},index(row('absis','absis','x'))));
});
test('original dictionary pin fails closed before parsing',async()=>{
 await assert.rejects(prepareGaffiotCrossCheck(new Uint8Array([91,93])),/Wrong Gaffiot/);
});
