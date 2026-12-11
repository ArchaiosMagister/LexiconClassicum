import {test} from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {emptyJournal,readCorrection,appendCorrection} from '../../experimental/corrections/journal.mjs';
import {makeEnvelope,parseEnvelope,verifyEnvelope,serializeEnvelope,journalForIds,containsJournal} from '../../experimental/corrections/envelope.mjs';
import {createLocalCorrectionStore,checkpointFor,pendingFor,LocalRevisionConflict} from '../../experimental/corrections/local-store.mjs';
import {createMemoryCorrectionBackend,openIndexedDbCorrectionBackend} from '../../experimental/corrections/local-backend.mjs';
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const opts={cryptoImpl:webcrypto},binding={clientId:'lexicon-test',accountId:'dbid:test'};
const rec=(targetId='canonical:la:sumo:1',locale='es')=>({language:'la',kind:'lemma',targetId,field:'translation',locale});
const change=(n,record,value,expectedHeads=[],more={})=>({id:id(n),record,operation:'set',value,origin:{app:'lexicon',deviceId:id(100)},at:'2026-12-11T12:00:00.000Z',expectedHeads,...more});
const create=(backend=createMemoryCorrectionBackend())=>createLocalCorrectionStore({backend,...opts,newId:()=>id(999)});
async function setup(backend){const s=create(backend);await s.initialize();return s;}
test('deterministic envelope hashes independent event order, validates shape and dataset identity',async()=>{
 const j=appendCorrection(appendCorrection(emptyJournal(),change(1,rec(),'tomar')),change(2,rec('other'),'otro'));
 const a=await makeEnvelope(id(999),j,opts),b=await makeEnvelope(id(999),{...j,events:[...j.events].reverse()},opts);
 assert.deepEqual(a,b);assert.equal((await parseEnvelope(serializeEnvelope(a),opts)).hash,a.hash);
 assert.notEqual((await makeEnvelope(id(998),j,opts)).hash,a.hash);
 await assert.rejects(verifyEnvelope({...a,hash:'0'.repeat(64)},opts));
 await assert.rejects(verifyEnvelope({...a,exams:[]},opts));
 await assert.rejects(parseEnvelope('not json',opts));
 assert.equal(containsJournal(j,journalForIds(j,[id(1)])),true);
});
test('offline reopen, separate locales, deletion and stale editor guards',async()=>{
 const backend=createMemoryCorrectionBackend(),a=await setup(backend);
 await a.edit(change(1,rec(),'tomar'));
 await a.edit(change(2,rec('canonical:la:sumo:1','ca-valencia'),'prendre'));
 const b=await setup(backend);assert.equal((await b.list()).length,2);
 await assert.rejects(b.edit(change(3,rec(),'coger')));
 await b.edit(change(4,rec(),undefined,[id(1)],{operation:'delete'}));
 assert.equal((await b.list()).find(r=>r.record.locale==='es').state,'deleted');
 assert.equal((await a.read()).state.envelope.journal.events.length,3);
});
test('concurrent local instances preserve independent edits and reject stale same-field edits',async()=>{
 const backend=createMemoryCorrectionBackend(),a=await setup(backend),b=await setup(backend);
 await Promise.all([a.edit(change(1,rec('a'),'A')),b.edit(change(2,rec('b'),'B'))]);
 assert.equal((await a.list()).length,2);
 const results=await Promise.allSettled([a.edit(change(3,rec('c'),'C')),b.edit(change(4,rec('c'),'D'))]);
 assert.equal(results.filter(x=>x.status==='fulfilled').length,1);
 assert.equal((await a.list()).length,3);
});
test('explicit account binding cannot be swapped, credentials are not accepted',async()=>{
 const s=await setup();await s.bind(binding);
 await assert.rejects(s.bind({...binding,accountId:'dbid:other'}));
 await assert.rejects(s.bind({...binding,token:'secret'}));
 assert.deepEqual((await s.read()).state.binding,binding);
});
test('backup import merges instead of replacing, rejects foreign dataset and requires consent',async()=>{
 const s=await setup();await s.edit(change(1,rec(),'tomar'));const old=await s.exportBackup();
 await s.edit(change(2,rec(),'coger',[id(1)]));
 await assert.rejects(s.importBackup(old));await s.importBackup(old,{approved:true});
 assert.equal((await s.list())[0].value,'coger');assert.equal((await s.read()).state.envelope.journal.events.length,2);
 const other=serializeEnvelope(await makeEnvelope(id(998),emptyJournal(),opts));
 await assert.rejects(s.importBackup(other,{approved:true}));
});
test('historical checkpoints are reconstructible and pending upload survives restart',async()=>{
 const backend=createMemoryCorrectionBackend(),s=await setup(backend);await s.bind(binding);
 await s.edit(change(1,rec(),'tomar'));let x=await s.read();
 await s.transition(x.version,{...x.state,checkpoint:checkpointFor(x.state.envelope,'r1')});
 await s.edit(change(2,rec(),'coger',[id(1)]));x=await s.read();
 await s.transition(x.version,{...x.state,pending:pendingFor(x.state.envelope,id(90),'r1')});
 const b=await setup(backend);
 assert.equal((await b.read()).state.pending.id,id(90));assert.equal((await parseEnvelope(await b.exportCheckpoint(),opts)).journal.events.length,1);
 assert.equal((await parseEnvelope(await b.exportCheckpoint('pending'),opts)).journal.events.length,2);
 await b.edit(change(3,rec('other'),'otro'));x=await b.read();
 assert.equal(x.state.envelope.journal.events.length,3);assert.equal(x.state.pending.eventIds.length,2);
});
test('reject stale compare-and-swap, local rollback, invalid stamps and silent dataset adoption',async()=>{
 const s=await setup();const old=await s.read();await s.bind(binding);await s.edit(change(1,rec(),'tomar'));
 await assert.rejects(s.transition(old.version,old.state),LocalRevisionConflict);
 const x=await s.read();
 await assert.rejects(s.transition(x.version,{...x.state,envelope:await makeEnvelope(id(999),emptyJournal(),opts)}));
 const alien=await makeEnvelope(id(998),x.state.envelope.journal,opts);
 await assert.rejects(s.transition(x.version,{...x.state,envelope:alien}));
 await s.transition(x.version,{...x.state,envelope:alien},{adoptDataset:true});
 let y=await s.read();await s.transition(y.version,{...y.state,checkpoint:checkpointFor(y.state.envelope,'r1')});
 y=await s.read();
 await assert.rejects(s.transition(y.version,{...y.state,checkpoint:null}));
 await assert.rejects(s.transition(y.version,{...y.state,checkpoint:{...y.state.checkpoint,hash:'0'.repeat(64)}}));
});
test('corrupt local state fails closed without initialization or overwriting',async()=>{
 const backend=createMemoryCorrectionBackend({version:0,state:{schema:'future/2'}});
 const s=create(backend);await assert.rejects(s.initialize());assert.deepEqual(await backend.read(),{version:0,state:{schema:'future/2'}});
 await assert.rejects(openIndexedDbCorrectionBackend({indexedDBImpl:null,namespace:'lexicon'}));
});
