import test from 'node:test';
import assert from 'node:assert/strict';
import {auditLatinCitation,prepareGreekCitationCoverage} from '../../experimental/lexicon/citation-coverage-audit.mjs';
const row={sourceId:'12',rawLemma:'amo',sourceKey:'amo',model:'amo',partOfSpeech:'v'};
const result={...row,source:'Collatinus',selected:null,certified:false,status:'incomplete',citation:{entry:'amo (1ª)',category:'verb',complete:false,shortComplete:true,short:'amo (1ª)'}};
test('Latin incomplete full format is distinct from incomplete short format',()=>{
 assert.equal(auditLatinCitation(row,result).reason,'full-format-incomplete');
 assert.equal(auditLatinCitation(row,{...result,citation:{...result.citation,shortComplete:false}}).reason,'short-format-incomplete');
 assert.equal(auditLatinCitation(row,{...result,status:'unavailable',citation:null}).reason,'engine-unavailable');
 assert.equal(auditLatinCitation(row,{...result,status:'candidate',citation:{...result.citation,complete:true}}).reason,'format-candidate');
 assert.throws(()=>auditLatinCitation(row,{...result,sourceId:'13'}));
 assert.throws(()=>auditLatinCitation(row,{...result,certified:true}));
 assert.throws(()=>auditLatinCitation(row,{...result,model:'other'}));
});
const inspect=prepareGreekCitationCoverage(['pres ind act 1st sg','aor ind pass 1st sg','nom masc sg','gen masc pl','gen masc sg','pres part masc gen sg']);
const entry=tags=>({beta:'a)gaqo/s',rows:tags.map(t=>['a',t,0,1,1])});
test('Greek missing slots do not certify a paradigm or combine native identities',()=>{
 const x=inspect('1',entry([0,1,0]));assert.deepEqual(x.slots,['present','aoristPassive']);assert.equal(x.missingSlots.length,4);assert.equal(x.selected,null);
 assert.notEqual(x.identity,inspect('1|a)po/',entry([0])).identity);
 assert.equal(inspect('2',entry([])).verbal,false);
 assert.throws(()=>inspect('1',entry([99])));
});
test('Greek nominal genitive coverage distinguishes number and excludes participial tags',()=>{
 assert.deepEqual(inspect('1',entry([2,3,5])).nominativeWithoutMatchingGenitive,['singular']);
 assert.deepEqual(inspect('1',entry([2,4])).nominativeWithoutMatchingGenitive,[]);
 assert.equal(inspect('1',entry([2,5])).genitiveNumbers.length,0);
});
