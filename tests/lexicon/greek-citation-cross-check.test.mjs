import test from 'node:test';
import assert from 'node:assert/strict';
import {compareGreekSources,greekEvidenceKey,openPrivateBaillyComparison,openPrivateMorpheusComparison} from '../../experimental/lexicon/greek-citation-cross-check.mjs';
import {EULEXIS_PACK_PIN} from '../../eulexis-pack-pin.mjs';
import {MORPHEUS_PACK_PIN} from '../../morpheus-pack.mjs';
import {CITATION_SLOTS} from '../../portable-greek-citation.mjs';
const parts=(x={})=>Object.fromEntries(CITATION_SLOTS.map(s=>[s,x[s]??[]]));
const native=(x={})=>({source:'Eulexis',sourceId:'12',sourceRevision:EULEXIS_PACK_PIN.sha256,rawLemma:'lu/w',lemma:'λύω',homograph:null,lemmaStatus:'engine-attested',selected:null,certified:false,status:'ok',principalParts:parts(x),genitives:[]});
const generatedRow=surface=>({surface,evidence:'engine-generated',certified:false,voices:['active'],dialects:[]});
const generated=(groups)=>({source:'Morpheus-Alpheios',sourceRevision:MORPHEUS_PACK_PIN.sourceRevision,sourceId:'12',requestedIdentity:{sourceId:'12'},identityRelation:'eulexis-query-spelling-only',status:'ok',selected:null,certified:false,groups});
const group=(lemma,rawLemma,strictSpelling,slots)=>({lemma,rawLemma,strictSpelling,principalParts:parts(slots)});
const article=(ordinal,head,text)=>({ordinal,head,fields:[{type:'h',text}]});
const slot=(r,name)=>r.slots.find(s=>s.slot===name);
test('native Greek source identity is unchanged and generated homographs remain distinct',()=>{
 const n=native({present:[{surface:'λύω',sourceTagId:126,sourceTag:'pres ind act 1st sg'}]});
 const g=generated([group('λύω','lu/w',true,{future:[generatedRow('λύσω')]}),group('λύω','lu/w2',true,{future:[generatedRow('λύσομαι')]}),group('λῦω','lu=w',false,{future:[generatedRow('λύσω')]})]);
 const snapshot=structuredClone({n,g}),r=compareGreekSources(n,{generated:g});
 assert.equal(r.generatedGroups.length,3);assert.equal(slot(r,'future').morpheus.length,2);
 assert.deepEqual(slot(r,'future').morpheus.map(x=>x.rawLemma),['lu/w','lu/w2']);
 assert.equal(slot(r,'future').native.length,0);assert.equal(slot(r,'future').status,'generated-review-available');
 assert.equal(slot(r,'present').status,'native-recorded');
 assert.equal(r.selected,null);assert.equal(r.certified,false);assert.deepEqual({n,g},snapshot);
});
test('Bailly labels without explicit voice require a matching source form; explicit labels remain notation',()=>{
 const n=native(),g=generated([group('λύω','lu/w',true,{future:[generatedRow('λύσω')]})]);
 const a=article(12,'λύω','<font color="darkgreen"><i>f.</i> λύσω; <i>pf.</i> λέλυκα</font>');
 const b=article(13,'λύω ²','<font color="darkgreen"><i>ao. pass.</i> ἐλύθην</font>');
 const c=article(14,'λῦω','<font color="darkgreen"><i>f.</i> λύσω</font>');
 const r=compareGreekSources(n,{generated:g,articles:[a,b,c]});
 assert.equal(r.dictionaryMatches.length,3);assert.equal(slot(r,'future').bailly.length,1);
 assert.equal(slot(r,'future').bailly[0].relation,'same-generated-form');
 assert.equal(slot(r,'future').bailly[0].explicitVoice,null);
 assert.equal(slot(r,'perfectActive').bailly.length,0);assert.ok(r.unresolvedDictionaryForms.some(f=>f.form.value==='λέλυκα'));
 assert.equal(slot(r,'aoristPassive').status,'dictionary-notation-review-available');
 assert.equal(slot(r,'aoristPassive').bailly[0].ordinal,13);
 assert.equal(slot(r,'aoristPassive').native.length,0);
});
test('unverified abbreviation remains unresolved; exact generated corroboration is still not native evidence',()=>{
 const n={...native(),lemma:'τιμάω',rawLemma:'tima/w'};
 const a=article(21,'τιμάω','<font color="darkgreen"><i>f.</i> -ήσω</font>');
 const r=compareGreekSources(n,{articles:[a]});assert.equal(slot(r,'future').bailly.length,0);
 assert.ok(r.unresolvedDictionaryForms.length);
 const g=generated([group('τιμάω','tima/w',true,{future:[generatedRow('τιμήσω')]})]);
 const c=compareGreekSources(n,{articles:[a],generated:g});
 assert.equal(slot(c,'future').bailly.length,1);assert.equal(slot(c,'future').native.length,0);
});
test('Bailly nominal candidates and written genitives remain separate, with source ordinals and spans',()=>{
 const n={...native(),lemma:'λόγος',rawLemma:'lo/gos',genitives:[]};
 const a=article(30,'λόγος','<b style="color:red">ου (ὁ)</b> texte');
 const b=article(31,'λόγος ²','<i>gén.</i> <b>λόγου (ὁ)</b>');
 const r=compareGreekSources(n,{articles:[a,b]});
 assert.equal(r.genitives.native.length,0);
 assert.ok(r.genitives.bailly.some(x=>x.ordinal===30&&x.form.value==='λόγου'));
 assert.ok(r.genitives.bailly.some(x=>x.ordinal===31&&x.form.value==='λόγου'&&x.kind==='printed-genitive'));
 assert.equal(new Set(r.genitives.bailly.map(x=>x.dictionaryIdentity)).size,2);
});
test('private input pins fail closed; foreign original identities cannot be compared',async()=>{
 await assert.rejects(openPrivateBaillyComparison(new Uint8Array([91,93])),/ne correspond pas|does not match|Wrong|File does not match/i);
 await assert.rejects(openPrivateMorpheusComparison(new Blob(['bad'])),/paquete/i);
 assert.throws(()=>compareGreekSources({...native(),sourceId:'12|apo',lemmaStatus:'decomposed'}));
 assert.throws(()=>compareGreekSources({...native(),sourceRevision:'foreign'}));
 assert.throws(()=>compareGreekSources(native(),{generated:{...generated([]),sourceId:'13'}}));
 assert.throws(()=>compareGreekSources(native(),{generated:{...generated([]),requestedIdentity:{sourceId:'13'}}}));
 assert.notEqual(greekEvidenceKey('ἀποθνῄσκω'),greekEvidenceKey('ἀποθνήσκω'));
 assert.notEqual(greekEvidenceKey('ὅρος'),greekEvidenceKey('ὄρος'));
 assert.equal(greekEvidenceKey('λογὸς'),greekEvidenceKey('λογός'));
});

test('native tagged non-single-word forms are not confused with absence or renderable school principal parts',()=>{
 const n=native({perfectMiddlePassive:[{surface:'λελυμένος εἰμί',sourceTagId:500,sourceTag:'synthetic native multiword'}]});
 const r=compareGreekSources(n);assert.equal(slot(r,'perfectMiddlePassive').status,'native-non-single-word');assert.equal(slot(r,'perfectMiddlePassive').nativeRenderableCount,0);assert.equal(slot(r,'perfectMiddlePassive').native.length,1);
 assert.equal(slot(r,'present').status,'no-native-principal-part');
 const g=generated([group('λύω','lu/w',true,{perfectMiddlePassive:[generatedRow('λέλυμαι')]})]);const c=compareGreekSources(n,{generated:g});assert.equal(slot(c,'perfectMiddlePassive').status,'generated-review-available');assert.equal(slot(c,'perfectMiddlePassive').native.length,1);
});
