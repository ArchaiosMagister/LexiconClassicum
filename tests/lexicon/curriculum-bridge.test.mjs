import {test} from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {candidateKey} from '../../portable-identity.mjs';
import {teacherIdentity} from '../../experimental/corrections/teacher-schema.mjs';
import {openRequiredExport,openPinnedRequiredBaseline,verifyRequiredSnapshot,createCurriculumIndex,compareRequired,defaultReviewPolicy,unitThreshold,spellingKey,prepareRequiredPromotion,verifyRequiredPromotion} from '../../experimental/lexicon/curriculum-bridge.mjs';
const opts={cryptoImpl:webcrypto},id=n=>candidateKey({source:'Collatinus',sourceId:n});
const target=(n,headword)=>({language:'la',kind:'lemma',targetId:id(n),headword});
const greek=(n,headword)=>({language:'grc',kind:'lemma',targetId:candidateKey({source:'Eulexis',sourceId:n}),headword});
const a=target(1,'accido'),b=target(2,'accido'),c=target(3,'prœlium'),d=target(4,'sumo'),g=greek(1,'ἤ'),h=greek(2,'ἦ');
const index=createCurriculumIndex([a,b,c,d,g,h]);
const row=(course,unit,entry,more={})=>({course,unit,entry,meaning:'fixture',...more});
const exportRows=rows=>openRequiredExport({format:'examina-required-v1',entries:rows},opts);
const baseline=[row('latin1','UD1','accido, –ere'),row('latin1','UD4','prœlium, –i'),row('latin1','UD6','sumo'),row('latin4','UD8–9','sumo'),row('latin4','UD10','sumo'),row('greek1','Básicas','ἤ (conj.)'),row('greek1','Preposiciones','ἤ'),row('greek1','UDs 1–4','ἦ'),row('greek1','UD8','ἤ')];
test('curricular source is explicit; empty personal export remains empty and snapshot integrity is checked',async()=>{
 const s=await exportRows([]);assert.equal(s.rows.length,0);assert.equal(compareRequired(s,{course:'latin1',index}).counts.rows,0);
 await assert.rejects(openRequiredExport({rows:[]},opts));await assert.rejects(openPinnedRequiredBaseline(new Uint8Array(10),opts));
 const x=await exportRows(baseline);assert.deepEqual(await verifyRequiredSnapshot(x,opts),x);
 x.rows[0].unit='UD9';await assert.rejects(verifyRequiredSnapshot(x,opts));
});
test('course/block/repetition boundaries and Latin reserve exclusion',async()=>{
 const s=await exportRows(baseline);
 assert.equal(compareRequired(s,{course:'latin1',throughUnit:'UD4',index}).counts.rows,2);
 assert.equal(compareRequired(s,{course:'latin4',index}).counts.rows,0);
 assert.equal(compareRequired(s,{course:'latin4',throughUnit:'UD8',includeReserve:true,index}).counts.rows,0);
 assert.equal(compareRequired(s,{course:'latin4',throughUnit:'UD9',includeReserve:true,index}).counts.rows,1);
 assert.equal(compareRequired(s,{course:'latin4',includeReserve:true,index}).counts.rows,2);
 assert.equal(compareRequired(s,{course:'greek1',throughUnit:'UD3',index}).counts.rows,1);
 assert.equal(compareRequired(s,{course:'greek1',throughUnit:'UD4',index}).counts.rows,3);
 assert.equal(compareRequired(s,{course:'greek1',unit:'UD8',index}).counts.rows,1);
 assert.equal(unitThreshold('latin4','UD8–9'),9);assert.equal(unitThreshold('greek1','UDs 1–4'),4);
});
test('spelling alone never confirms identity even with exactly one candidate; retain homographs',async()=>{
 const s=await exportRows(baseline),x=compareRequired(s,{course:'latin1',index});
 assert.equal(x.counts.confirmed,0);assert.equal(x.counts.multipleSpellings,1);assert.equal(x.counts.singleSpelling,2);
 assert.equal(x.rows[0].confirmed,null);assert.equal(x.rows[0].candidates.length,2);
 assert.equal(spellingKey('prœlium, –i','la'),spellingKey('prōelium','la'));
 assert.notEqual(spellingKey('ἤ','grc'),spellingKey('ἦ','grc'));
 assert.equal(spellingKey('ἤ','grc',{relaxed:true}),spellingKey('ἦ','grc',{relaxed:true}));
 assert.notEqual(spellingKey('ἥ','grc'),spellingKey('ἤ','grc'));
 assert.notEqual(spellingKey('οὐ μόνον','grc'),spellingKey('οὐμόνον','grc'));
});
test('explicit canonical identity confirms only existing exact target, legacy citation remains unresolved',async()=>{
 const s=await exportRows([row('latin1','UD1','accido',{canonicalIdentity:a.targetId}),row('latin1','UD2','accido',{canonicalIdentity:id(1000)}),row('latin1','UD3','sumo',{lexicalIdentity:JSON.stringify(['citation','la','verbs',['sumo']])}),row('latin1','UD4','prœlium',{lexicalIdentity:JSON.stringify(['Collatinus','999',JSON.stringify(['proelium','model','prœlium'])])})]);
 const x=compareRequired(s,{course:'latin1',index,collatinus:{lookup:()=>c}});
 assert.equal(x.counts.confirmed,2);assert.equal(x.counts.identityUnresolved,2);
 assert.equal(x.rows[0].confirmed.targetId,a.targetId);assert.equal(x.rows[1].confirmed,null);assert.equal(x.rows[3].identityBasis,'verified-legacy-identity');
});
test('same-block duplicate rows retain distinct row identities and unknown blocks fail closed',async()=>{
 const r=row('latin1','UD1','accido'),s=await exportRows([r,r,row('latin1','Other','sumo')]);
 assert.notEqual(s.rows[0].rowId,s.rows[1].rowId);
 const x=compareRequired(s,{course:'latin1',index});assert.equal(x.counts.rows,2);assert.equal(x.excluded.unknownUnit,1);
});
test('promotion is only a detached explicit host-review draft, never writes curriculum or journal',async()=>{
 const s=await exportRows(baseline),options={...opts,index,target:d,course:'latin1',unit:'UD7',entry:'sumo, sumpsi, sumptum (3ª)',translations:{es:'tomar','ca-valencia':'prendre'},approveSchoolCitation:true,approveCurricularScope:true,approveRepeat:true};
 const p=await prepareRequiredPromotion(s,options);assert.equal(p.commit,'host-review-required');assert.equal(p.existingRows.length,1);assert.deepEqual(p.translations,options.translations);assert.equal((await verifyRequiredPromotion(p,s,opts)).writes,0);
 assert.equal(s.rows.length,baseline.length);
 for(const bad of [{approveRepeat:false},{approveSchoolCitation:false},{approveCurricularScope:false},{unit:'UD6'},{course:'greek1'},{unit:'UD9'},{entry:'capio'},{translations:{fr:'prendre'}}])await assert.rejects(prepareRequiredPromotion(s,{...options,...bad}));
 assert.equal((await prepareRequiredPromotion(s,{...options,unit:'UD9',approveReserve:true})).reserve,true);
 await assert.rejects(verifyRequiredPromotion({...p,unit:'UD8'},s,opts));
 await assert.rejects(verifyRequiredPromotion(p,await exportRows([...baseline,row('latin1','UD8','amo')]),opts));
});

test('own senses are distinct targets and translations are compared only for confirmed identity',async()=>{
 const sense={language:'la',kind:'sense',targetId:teacherIdentity('sense','la','00000000-0000-4000-8000-000000000001'),headword:'sumo',translations:{es:'Adoptar','ca-valencia':'adoptar'}};
 const reg=createCurriculumIndex([sense,{...d,translations:{es:'tomar','ca-valencia':'prendre'}}]);
 const s=await exportRows([row('latin1','UD1','sumo',{canonicalIdentity:sense.targetId,meaning:' adoptar ',meaning_va:'triar'}),row('latin1','UD2','sumo',{meaning:'tomar'})]);
 const r=compareRequired(s,{course:'latin1',index:reg});
 assert.equal(r.rows[0].confirmed.kind,'sense');assert.equal(r.rows[0].glossComparison.es.status,'same-text');assert.equal(r.rows[0].glossComparison['ca-valencia'].status,'different-text');
 assert.equal(r.rows[1].glossComparison.es.status,'identity-unconfirmed');assert.equal(r.rows[1].glossComparison.es.source,null);
 assert.equal(r.rows[1].candidates.length,2);
});
test('legacy identity duplicate blocks a proposal even if citation spelling differs',async()=>{
 const legacy=JSON.stringify(['Collatinus','999',JSON.stringify(['sumo','model','sumo'])]);
 const s=await exportRows([row('latin1','UD1','different',{lexicalIdentity:legacy})]);
 await assert.rejects(prepareRequiredPromotion(s,{...opts,index,target:d,course:'latin1',unit:'UD1',entry:'sumo',approveSchoolCitation:true,approveCurricularScope:true,collatinus:{lookup:()=>d}}),/Existing same-unit/);
});
