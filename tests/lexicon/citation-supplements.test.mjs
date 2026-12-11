import test from 'node:test';
import assert from 'node:assert/strict';
import {candidateKey} from '../../portable-identity.mjs';
import {explicitGenderField,proposeNativeCitationSupplement} from '../../experimental/lexicon/citation-supplements.mjs';
const base={sourceId:'28',identity:candidateKey({source:'Collatinus',sourceId:'28'}),status:'incomplete',selected:null,requiresConfirmation:true};
const form=(surface,sourceTagId)=>({surface,sourceTagId,sourceTag:'synthetic '+sourceTagId});
const v={...base,pos:'v',category:'verb',diagnostic:'present-perfect-without-supine-evidence',rawGrammar:'es, ere, horrui, -',entry:'abhorreo, abhorrui (2ª)',slots:{presentFirstActive:[form('ăbhōrrĕo',121)],perfectFirstActive:[form('ăbhōrrŭi',139)],supineInUm:[],perfectParticipleNomMasc:[]}};
test('only explicit source omission and exact native forms support a review-only dash',()=>{
 const before=structuredClone(v),p=proposeNativeCitationSupplement(v);
 assert.equal(p.entry,'abhorreo, abhorrui – (2ª)');assert.equal(p.kind,'explicit-source-supine-omission');
 assert.equal(p.certified,false);assert.equal(p.selected,null);assert.deepEqual(v,before);
 for(const d of [{...v,rawGrammar:'es, ere, horrui'},{...v,rawGrammar:'intr.'},{...v,entry:'abhorreo, abhorui (2ª)'},{...v,slots:{...v.slots,supineInUm:[form('abhorritum',265)]}},{...v,slots:{...v.slots,perfectFirstActive:[form('abhorrui',139),form('abhorri',139)]}},{...v,slots:{...v.slots,perfectFirstActive:[form('abhorrui',141)]}},{...v,identity:'other'}])assert.equal(proposeNativeCitationSupplement(d),null);
});
test('terminal explicit gender accepts exact grammar field, not proper-name or cross-reference shorthand',()=>{
 assert.deepEqual(explicitGenderField('absis (apsis), idis, f.'),{field:'f.',genders:['f']});
 assert.deepEqual(explicitGenderField('m. o f.'),{field:'m. o f.',genders:['m','f']});
 for(const s of ['n. pr.','cf. altare','idis, adj. m.','m., f.','n. pr. indecl.'])assert.equal(explicitGenderField(s),null);
});
test('nominal supplement does not combine mismatching number, identities, or variants',()=>{
 const d={...base,pos:'n',category:'third',diagnostic:'nom-gen-present-gender-not-parsed',rawGrammar:'absis (apsis), idis, f.',entry:'absis, absidis',slots:{nomSingular:[form('ābsĭs',1)],genSingular:[form('ābsĭdis',4)],nomPlural:[form('absides',7)],genPlural:[form('absidum',10)]}};
 assert.equal(proposeNativeCitationSupplement(d).entry,'absis, absidis (f.)');
 assert.equal(proposeNativeCitationSupplement({...d,slots:{...d.slots,genSingular:[]}}),null);
 assert.equal(proposeNativeCitationSupplement({...d,slots:{...d.slots,nomSingular:[...d.slots.nomSingular,form('apsis',1)]}}),null);
 assert.equal(proposeNativeCitationSupplement({...d,rawGrammar:'cf. altare'}),null);
});
