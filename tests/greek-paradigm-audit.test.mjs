import assert from 'node:assert/strict';
import {test} from 'node:test';
import {decodeGreekTag} from '../lexicon-greek-tags.mjs';
import {inventory,principalSlots,parseEncoded,compareBaillyReading} from '../greek-paradigm-audit.mjs';
test('slot requires first singular indicative and one explicit voice',()=>{
 const s=tag=>principalSlots(decodeGreekTag(tag));
 assert.deepEqual(s('pres ind act 1st sg'),['present']);
 assert.deepEqual(s('aor ind mid 1st sg'),['aorist']);
 assert.deepEqual(s('aor ind pass 1st sg'),['aoristPassive']);
 assert.deepEqual(s('perf ind mp 1st sg'),['perfectMiddlePassive']);
 assert.deepEqual(s('fut ind pass 1st sg'),[]);
 assert.deepEqual(s('aor subj act 1st sg'),[]);
 assert.deepEqual(s('perf ind act 1st/3rd sg'),[]);
 assert.deepEqual(s('perf ind act/pass 1st sg'),[]);
});
test('inversion retains separate base and compound identities, counts duplicates',()=>{
 assert.deepEqual(parseEncoded('a)po-,pro-1.a'),{id:1,tagId:10,pre:'a)po-,pro',identity:'1|a)po-,pro'});
 const files=[
  {path:'data/morph.json',text:JSON.stringify(['pres ind act 1st sg','fut ind mid 1st sg','aor ind act 1st sg','perf ind act 1st sg','perf ind mp 1st sg','aor ind pass 1st sg','gen masc sg'])},
  {path:'data/l/1.txt',text:'1\tlu/w1\t\t\t0\t\t\n'},
  {path:'data/f/0.txt',text:'lu/w\t1.0;1.0;1.1;1.2;1.3;1.4;1.5;1.6;a)po-1.0;a)po-1.2\n'}
 ];
 const r=inventory(files);assert.equal(r.lemmaIds,1);assert.equal(r.completeSix.direct,1);assert.equal(r.completeSix.compound,0);assert.equal(r.coverage.compound[2],1);assert.equal(r.duplicateEncodedReadings,1);assert.equal(r.numberedLemmaIds,1);
});
test('compound and direct evidence are distinct; homograph IDs survive',()=>{
 const c={head:'συμβάλλω',value:'συνέβαλον',kind:'verb',tense:'aorist',voice:'active'};
 const r={forme:c.value,tag:'aor ind act 1st sg',tagId:2};
 const a={base:'βάλλω',preverbes:['σύν'],lid:'3|sun',homonyme:'1',formes:[r]};
 const b={...a,lid:'4|sun',homonyme:'2'};
 const result=compareBaillyReading(c,[a,b]);
 assert.equal(result.status,'compound-candidate-traits');assert.equal(result.compound.length,2);assert.equal(result.compound[0].homograph,'1');assert.equal(result.selected,null);assert.equal(result.certified,false);
 const direct=compareBaillyReading(c,[a,{...b,base:'συμβάλλω',preverbes:[]}]);
 assert.equal(direct.status,'direct-traits');assert.equal(direct.compound.length,1);
 const wrong=compareBaillyReading(c,[{...a,formes:[{...r,tag:'aor ind act 3rd pl'}]}]);assert.equal(wrong.status,'compound-candidate-only');
});
test('exact source form, raw nominal traits and perfect middle-passive',()=>{
 const c={head:'λόγος',value:'λόγου',kind:'genitive',genderNumber:['m.sg']};
 const a={base:'λόγος',lid:'5',formes:[{forme:'λόγου',tag:'gen masc sg'},{forme:'λόγου',tag:'gen neut sg'},{forme:'λογοῦ',tag:'gen masc sg'}]};
 const r=compareBaillyReading(c,[a]);assert.equal(r.direct.length,2);assert.equal(r.direct.filter(x=>x.traits).length,1);
});
