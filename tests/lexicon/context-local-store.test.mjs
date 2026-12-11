import test from 'node:test';
import assert from 'node:assert/strict';
import {createContextDecisionSession} from '../../experimental/lexicon/context-decisions.mjs';
import {createMemoryContextBackend,openContextLocalPersistence,ContextLocalConflict} from '../../experimental/lexicon/context-local-store.mjs';
const a={identity:'original-a',source:'Collatinus',sourceId:'1',candidateIndex:0,readingIndex:0,sourceTagId:1,sourceTag:'prep',lemma:'in'};
const b={identity:'original-b',source:'Collatinus',sourceId:'2',candidateIndex:0,readingIndex:0,sourceTagId:2,sourceTag:'acc',lemma:'summa'};
const hint=(c,d)=>({rule:'adjacent-preposition-case',expectedCase:c,allowedCases:['accusative','ablative'],governor:{start:0,end:2,exact:'in',readings:[a]},dependent:{start:3,end:8,exact:'summa',readings:[d]},selected:null,requiresConfirmation:true});
const review={language:'la',selected:null,hints:[hint('accusative',b),hint('ablative',{...b,readingIndex:1,sourceTagId:3,sourceTag:'abl'})]};
function session({text='in summa',revision='1',documentId='D',hints=review.hints}={}){
 const s=createContextDecisionSession({language:'la',documentId,revision,text,review:{...review,hints}});
 return {...s,contextSnapshot:s.snapshot,contextProposals:s.list,restoreContext:s.restore,choose(i){s.confirm({proposalId:s.list()[i].proposalId,confirmed:true,replace:true});}};
}
const open=(review,backend)=>openContextLocalPersistence({review,backend});
test('local save is explicit; only hashed identity, text and decision references reach backend',async()=>{
 const raw=createMemoryContextBackend(),writes=[];
 const backend={read:raw.read,async compareAndSwap(k,v,row){writes.push([k,row]);return raw.compareAndSwap(k,v,row);}};
 const s=session(),p=await open(s,backend);
 assert.deepEqual(await p.inspect(),{status:'empty',version:null,count:0});s.choose(0);
 await assert.rejects(p.save({expectedVersion:null}),/Explicit/);assert.equal(writes.length,0);
 assert.deepEqual(await p.save({expectedVersion:null,confirmed:true}),{status:'stored',version:1,count:1});
 assert.match(writes[0][0],/^[a-f0-9]{64}$/);assert.match(writes[0][1].textHash,/^[a-f0-9]{64}$/);
 assert.ok(!JSON.stringify(writes).includes('summa'));assert.ok(!JSON.stringify(writes).includes('original-b'));
 const next=session(),q=await open(next,backend);assert.equal(next.confirmed().length,0);
 await assert.rejects(q.restore({expectedVersion:1}),/Explicit/);
 await q.restore({expectedVersion:1,confirmed:true});assert.deepEqual(next.snapshot(),s.snapshot());
});
test('stale tab cannot overwrite or restore a superseded version; tombstone avoids ABA',async()=>{
 const backend=createMemoryContextBackend(),s=session(),t=session(),p=await open(s,backend),q=await open(t,backend);
 s.choose(0);t.choose(1);
 await p.save({expectedVersion:null,confirmed:true});
 await assert.rejects(q.save({expectedVersion:null,confirmed:true}),ContextLocalConflict);
 await q.save({expectedVersion:1,confirmed:true});
 await assert.rejects(p.restore({expectedVersion:1,confirmed:true}),ContextLocalConflict);
 assert.equal(s.confirmed()[0].traits.case,'accusative');
 await p.clear({expectedVersion:2,confirmed:true});
 assert.deepEqual(await q.inspect(),{status:'cleared',version:3,count:0});
 await assert.rejects(q.save({expectedVersion:null,confirmed:true}),ContextLocalConflict);
 assert.equal(t.confirmed()[0].traits.case,'ablative');
 await assert.rejects(q.restore({expectedVersion:3,confirmed:true}),/No saved/);
});
test('changed text or source reading cannot be silently rebound; another revision stays separate',async()=>{
 const backend=createMemoryContextBackend(),s=session(),p=await open(s,backend);s.choose(0);await p.save({expectedVersion:null,confirmed:true});
 const altered=session({text:'in summa.'}),q=await open(altered,backend);
 assert.equal((await q.inspect()).status,'stale-text');await assert.rejects(q.restore({expectedVersion:1,confirmed:true}),/text differs/);
 const changed=structuredClone(review.hints);changed[0].dependent.readings[0].sourceTag='changed';
 const r=session({hints:changed}),z=await open(r,backend);r.choose(1);
 await assert.rejects(z.restore({expectedVersion:1,confirmed:true}),/no longer available/);
 assert.equal(r.confirmed()[0].traits.case,'ablative');
 const next=await open(session({revision:'2'}),backend);assert.equal((await next.inspect()).status,'empty');
});
test('saved empty review is not absence and explicitly clears only that occurrence session',async()=>{
 const backend=createMemoryContextBackend(),s=session(),p=await open(s,backend);
 await p.save({expectedVersion:null,confirmed:true});
 const t=session(),q=await open(t,backend);t.choose(0);
 assert.deepEqual(await q.inspect(),{status:'stored',version:1,count:0});
 await q.restore({expectedVersion:1,confirmed:true});assert.equal(t.confirmed().length,0);
});
test('concurrent compare and swap permits exactly one local save',async()=>{
 const backend=createMemoryContextBackend(),s=session(),t=session(),p=await open(s,backend),q=await open(t,backend);s.choose(0);t.choose(1);
 const r=await Promise.allSettled([p.save({expectedVersion:null,confirmed:true}),q.save({expectedVersion:null,confirmed:true})]);
 assert.equal(r.filter(v=>v.status==='fulfilled').length,1);assert.equal(r.filter(v=>v.status==='rejected'&&v.reason instanceof ContextLocalConflict).length,1);
});
