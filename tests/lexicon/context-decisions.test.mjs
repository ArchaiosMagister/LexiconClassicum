import test from 'node:test';
import assert from 'node:assert/strict';
import {createContextDecisionSession} from '../../experimental/lexicon/context-decisions.mjs';
const a={identity:'original-a',source:'Collatinus',sourceId:'1',candidateIndex:0,readingIndex:0,sourceTagId:1,sourceTag:'prep',lemma:'in'};
const b={identity:'original-b',source:'Collatinus',sourceId:'2',candidateIndex:0,readingIndex:0,sourceTagId:2,sourceTag:'acc',lemma:'summus'};
const hint=(c,d)=>({rule:'adjacent-preposition-case',expectedCase:c,allowedCases:['accusative','ablative'],governor:{start:0,end:2,exact:'in',readings:[a]},dependent:{start:3,end:8,exact:'summa',readings:[d]},selected:null,requiresConfirmation:true});
const review={language:'la',selected:null,hints:[hint('accusative',b),hint('ablative',{...b,readingIndex:1,sourceTagId:3,sourceTag:'abl'})]};
const make=(r=review,revision='1')=>createContextDecisionSession({language:'la',documentId:'D',revision,text:'in summa',review:r});
test('confirmation is explicit and original alternatives survive',()=>{
 const s=make(),p=s.list();assert.equal(p.length,2);assert.equal(s.confirmed().length,0);
 assert.throws(()=>s.confirm({proposalId:p[0].proposalId}),/Explicit/);
 s.confirm({proposalId:p[0].proposalId,confirmed:true});
 assert.equal(s.confirmed().length,1);assert.equal(s.list().length,2);
 assert.throws(()=>s.confirm({proposalId:p[1].proposalId,confirmed:true}),/replacement/);
 s.confirm({proposalId:p[1].proposalId,confirmed:true,replace:true});
 assert.equal(s.confirmed()[0].traits.case,'ablative');
 assert.throws(()=>s.revoke({proposalId:p[1].proposalId}),/Explicit/);
 s.revoke({proposalId:p[1].proposalId,confirmed:true});assert.equal(s.confirmed().length,0);
});
test('exact revision snapshots reject stale IDs and conflicts atomically',()=>{
 const s=make(),p=s.list();s.confirm({proposalId:p[0].proposalId,confirmed:true});
 const saved=s.snapshot(),other=make();other.restore(saved);assert.deepEqual(other.snapshot(),saved);
 assert.throws(()=>make(review,'2').restore(saved),/another/);
 assert.throws(()=>s.restore({...saved,proposalIds:[p[0].proposalId,p[1].proposalId]}),/conflicting/);
 assert.throws(()=>s.restore({...saved,proposalIds:['changed']}),/stale/);assert.deepEqual(s.snapshot(),saved);
 const changed=structuredClone(review);changed.hints[0].dependent.readings[0].sourceTag='changed';assert.throws(()=>make(changed).restore(saved),/stale/);
 s.close();assert.throws(()=>s.list(),/Closed/);
});
