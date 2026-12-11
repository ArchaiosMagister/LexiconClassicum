import test from 'node:test';
import assert from 'node:assert/strict';
import {diagnoseIncompleteLatin,prepareGreekSlotDiagnostics} from '../../experimental/lexicon/citation-slot-diagnostics.mjs';
const row={sourceId:'12',sourceKey:'test',rawLemma:'testo',model:'lego',partOfSpeech:'v',rawGrammar:'v.'};
const common={...row,source:'Collatinus',selected:null,certified:false};
const result={...common,status:'incomplete',citation:{entry:'testo (3ª)',category:'verb',complete:false,shortComplete:true,short:'testo (3ª)'}};
const form=(surface,sourceTagId)=>({surface,sourceTagId,sourceTag:'synthetic native tag '+sourceTagId});
const paradigm=readings=>({...common,status:readings.length?'ok':'no-readings',readings,total:readings.length});
test('native gap audit does not infer a supine from present or perfect',()=>{
 const p=paradigm([form('testo',121),form('testi',139)]),before=structuredClone(p);
 const a=diagnoseIncompleteLatin(row,result,p);
 assert.equal(a.diagnostic,'present-perfect-without-supine-evidence');assert.deepEqual(a.slots.supineInUm,[]);assert.equal(a.selected,null);
 assert.deepEqual(p,before);assert.equal(a.slots.perfectFirstActive[0].sourceTagId,139);
 assert.equal(diagnoseIncompleteLatin(row,result,paradigm([...p.readings,form('testum',265)])).diagnostic,'present-perfect-supine-evidence-format-review');
});
test('native audit rejects mismatched fingerprints and partial results',()=>{
 const p=paradigm([form('testo',121)]);
 for(const field of ['sourceId','sourceKey','rawLemma','model','rawGrammar','partOfSpeech'])assert.throws(()=>diagnoseIncompleteLatin(row,result,{...p,[field]:'changed'}));
 assert.throws(()=>diagnoseIncompleteLatin(row,result,{...p,total:2}));
 assert.equal(diagnoseIncompleteLatin(row,result,paradigm([])).diagnostic,'no-native-forms');
});
const diag=prepareGreekSlotDiagnostics(['pres ind act 1st sg','fut inf mid','aor part pass masc nom sg','perf ind mp 3rd sg','aor ind act 1st sg','masc nom sg','masc gen pl','masc gen sg','masc nom dual','masc gen dual']);
const entry=tags=>({beta:'x',rows:tags.map(t=>['x',t,0,1,1])});
test('Greek coverage distinguishes recorded first-person parts from other tense-voice evidence',()=>{
 const a=diag(entry([0,1,2,3,4]));
 assert.deepEqual(a.slots.map(v=>v.status),['principal-part-recorded','other-tense-voice-evidence','principal-part-recorded','no-matching-tense-voice-evidence','other-tense-voice-evidence','other-tense-voice-evidence']);
 assert.equal(a.selected,null);assert.throws(()=>diag(entry([99])));
});
test('Greek genitive diagnostic distinguishes singular, dual and participial evidence',()=>{
 const a=diag(entry([2,5,6,8]));
 assert.equal(a.singularNomGenGap,true);assert.equal(a.dualNomGenGap,true);assert.equal(a.pluralNomGenGap,false);
 assert.equal(diag(entry([5,7,8,9])).singularNomGenGap,false);
});
