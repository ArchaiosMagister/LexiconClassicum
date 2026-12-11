import test from 'node:test';
import assert from 'node:assert/strict';
import {candidateKey} from '../../portable-identity.mjs';
import {proposePluralAdjective} from '../../experimental/lexicon/plural-adjective-review.mjs';
const id=candidateKey({source:'Collatinus',sourceId:'2783'});
const d={status:'incomplete',selected:null,requiresConfirmation:true,sourceId:'2783',identity:id,pos:'a',category:'genders',diagnostic:'restricted-or-missing-gender-evidence',model:'deni',head:'bīni',entry:'bini, binae',rawGrammar:'ae, a, pl.',slots:{adjectiveNomMasc:[{surface:'bīni',sourceTag:'masculine nominative plural',sourceTagId:19}],adjectiveNomFem:[{surface:'bīnae',sourceTag:'feminine nominative plural',sourceTagId:31}],adjectiveNomNeut:[]}};
test('only explicit plural source endings and exact native plural witnesses support a review candidate',()=>{
 const snapshot=structuredClone(d),r=proposePluralAdjective(d);assert.ok(r);assert.equal(r.entry,'bini, binae, bina');assert.equal(r.evidence.neuter.nativeReading,false);
 assert.equal(r.selected,null);assert.equal(r.certified,false);assert.deepEqual(d,snapshot);
 assert.equal(proposePluralAdjective({...d,rawGrammar:'ae, a pl.'}).entry,r.entry);
 const implicit=proposePluralAdjective({...d,rawGrammar:'ae, a'});assert.equal(implicit.entry,r.entry);assert.equal(implicit.evidence.numberEvidence,'native-plural-tags');
});
test('a different native head, model, number, missing declaration or competing form blocks the candidate',()=>{
 for(const patch of [{rawGrammar:'ae'},{rawGrammar:'ae, a, pl. et sg.'},{rawGrammar:'ae, um, pl.'},{model:'doctus'},{pos:'p'},{identity:'foreign'},{head:'terti'},{entry:'bini, binae, binum'},{slots:{...d.slots,adjectiveNomFem:[{surface:'bina',sourceTag:'feminine nominative singular',sourceTagId:25}]}},{slots:{...d.slots,adjectiveNomNeut:[{surface:'bina',sourceTagId:43}]}}])assert.equal(proposePluralAdjective({...d,...patch}),null);
});
