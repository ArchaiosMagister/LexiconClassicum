import assert from 'node:assert/strict';
import {test} from 'node:test';
import {compoundProposals} from '../lexicon-compounds-rho.mjs';
import {compoundProposals as original} from '../lexicon-compounds.mjs';
import {greekLookupKeys} from '../lexicon-normalizers.mjs';
const k=s=>greekLookupKeys(s).editorial;
test('experimental double rho proposals retain original candidates',()=>{
 for(const [b,p,expected] of [['ῥίπτω',['ἀπό'],'ἀπορρίπτω'],['ῥέω',['διά'],'διαρρέω'],['ῥήγνυμι',['κατά'],'καταρρήγνυμι']]){
  const values=compoundProposals(b,p);assert(values.some(x=>k(x)===k(expected)),expected);
  assert(original(b,p).every(x=>values.includes(x)));
 }
 assert(!compoundProposals('ῥίπτω',['πρός']).some(x=>k(x)===k('προσρρίπτω')));
});
