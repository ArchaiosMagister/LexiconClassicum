import {test} from 'node:test';
import assert from 'node:assert/strict';
import {candidateKey} from '../../portable-identity.mjs';
import {paradigmFeatureOptions} from '../../experimental/corrections/teacher-schema.mjs';
import {principalPresets,normalizeParadigmDraft,readOriginalParadigmPage} from '../../experimental/corrections/paradigm-editor.mjs';
const record=language=>({language,kind:'lemma',targetId:candidateKey({source:language==='la'?'Collatinus':'Eulexis',sourceId:42}),field:'paradigm',locale:null});
test('editor and schema use the same language-specific grammatical options; presets contain only features',()=>{
 const la=paradigmFeatureOptions('la'),gr=paradigmFeatureOptions('grc');
 assert.ok(la.case.includes('ablative'));assert.ok(!gr.case.includes('ablative'));assert.ok(!la.number.includes('dual'));assert.ok(gr.number.includes('dual'));
 assert.ok(!la.mood.includes('optative'));assert.ok(!gr.mood.includes('supine'));assert.ok(!la.voice.includes('middle'));
 for(const lang of ['la','grc'])for(const [,f] of principalPresets(lang)){
  assert.ok(Object.entries(f).every(([k,v])=>paradigmFeatureOptions(lang)[k].includes(v)));
  assert.ok(!Object.hasOwn(f,'surface'));
 }
});
test('manual draft preserves multiple variants per grammatical slot, exact spelling and explicit features',()=>{
 const features={tense:'perfect',mood:'indicative',person:'1',number:'singular',voice:'active',case:''};
 const forms=normalizeParadigmDraft(record('la'),[{surface:'  amāvi  ',features},{surface:'amavi',features}]).forms;
 assert.equal(forms.length,2);assert.ok(forms.some(f=>f.surface==='amāvi'));assert.ok(forms.every(f=>!Object.hasOwn(f.features,'case')));
 assert.throws(()=>normalizeParadigmDraft(record('la'),[{surface:'',features}]));
 assert.throws(()=>normalizeParadigmDraft(record('la'),[{surface:'ἔλαβον',features}]));
 assert.throws(()=>normalizeParadigmDraft(record('la'),[{surface:'amavi',features},{surface:'amavi',features}]));
 assert.throws(()=>normalizeParadigmDraft(record('grc'),[{surface:'λύω',features:{case:'ablative'}}]));
});
test('original engine view verifies source and identity and exposes bounded read-only variants',async()=>{
 const original={source:'Collatinus',sourceId:'42',status:'ok',total:3,readings:[{surface:'amo',raw:'raw',sourceTagId:121},{surface:'amavi',raw:'raw2'},{surface:'amatum'}]};
 const api={latin:async id=>{assert.equal(id,'42');return original;}};
 const p=await readOriginalParadigmPage(api,record('la'),{offset:1,limit:1});
 assert.equal(p.rows[0].surface,'amavi');assert.equal(p.nextOffset,2);assert.equal(p.certified,false);
 p.rows[0].surface='changed';assert.equal(original.readings[1].surface,'amavi');
 await assert.rejects(readOriginalParadigmPage({latin:async()=>({...original,sourceId:'99'})},record('la')),/identity mismatch/);
 const greek={source:'Eulexis',sourceId:'42',status:'ok',total:2,offset:1,nextOffset:null,readings:[{surface:'ἔλαβον',sourceTag:'v1saia---',sourceLocation:{shard:1,line:2}}]};
 const g=await readOriginalParadigmPage({greek:async(id,opts)=>{assert.deepEqual(opts,{offset:1,limit:1});return greek;}},record('grc'),{offset:1,limit:1});
 assert.equal(g.rows[0].sourceLocation.line,2);assert.equal(g.nextOffset,null);
 await assert.rejects(readOriginalParadigmPage({greek:async()=>({...greek,offset:0})},record('grc'),{offset:1,limit:1}));
});
