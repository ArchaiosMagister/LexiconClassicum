import {test} from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto,createHash} from 'node:crypto';
import {emptyJournal,appendCorrection,readCorrection} from '../../experimental/corrections/journal.mjs';
import {makeEnvelope,parseEnvelope,serializeEnvelope} from '../../experimental/corrections/envelope.mjs';
import {createLocalCorrectionStore} from '../../experimental/corrections/local-store.mjs';
import {createMemoryCorrectionBackend} from '../../experimental/corrections/local-backend.mjs';
import {createCorrectionSync,RemoteRevisionConflict} from '../../experimental/corrections/sync.mjs';
import {createDropboxCorrectionTransport,dropboxContentHash,CORRECTION_PATH,DropboxCorrectionError} from '../../experimental/corrections/dropbox-transport.mjs';
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0'),opts={cryptoImpl:webcrypto};
const binding={clientId:'pilot-test',accountId:'dbid:test'},record=(name='sumo',locale='es')=>({language:'la',kind:'lemma',targetId:'canonical:'+name,field:'translation',locale});
const change=(n,r,value,expectedHeads=[],more={})=>({id:id(n),record:r,operation:'set',value,origin:{app:'lexicon',deviceId:id(100)},at:'2026-12-11T12:00:00.000Z',expectedHeads,...more});
let seq=1000;
async function setup(dataset=999,backend=createMemoryCorrectionBackend()){
 const store=createLocalCorrectionStore({backend,...opts,newId:()=>id(dataset)});
 await store.initialize();await store.bind(binding);return store;
}
function fakeCloud(){
 let remote=null,rev=0;
 const archives=new Map(),log=[];
 const cloud={archives,log,beforeWrite:null,afterWrite:null,failArchive:false,
  set(value){remote=value;},get(){return structuredClone(remote);},
  async read({binding:b}){assert.deepEqual(b,binding);log.push('read');return structuredClone(remote);},
  async archive({binding:b,envelope}){assert.deepEqual(b,binding);log.push('archive');if(cloud.failArchive)throw Error('archive failure');archives.set(envelope.hash,structuredClone(envelope));return {hash:envelope.hash};},
  async write({binding:b,expectedRevision,text}){assert.deepEqual(b,binding);log.push('write');if(cloud.beforeWrite)await cloud.beforeWrite();if((remote?.revision??null)!==expectedRevision)throw new RemoteRevisionConflict();remote={revision:'r'+(++rev),text};if(cloud.afterWrite)await cloud.afterWrite();return {revision:remote.revision};}
 };return cloud;
}
const sync=(store,transport)=>createCorrectionSync({store,transport,...opts,newId:()=>id(++seq)}).synchronize;
test('first creation and joining a different local dataset require explicit exact consent',async()=>{
 const a=await setup(),b=await setup(998),cloud=fakeCloud(),sa=sync(a,cloud),sb=sync(b,cloud);
 await a.edit(change(1,record(),'tomar'));assert.equal((await sa()).status,'needs-create');assert.equal(cloud.get(),null);
 assert.equal((await sa({allowCreate:true})).status,'synced');
 await b.edit(change(2,record('capio'),'coger'));const ask=await sb();assert.equal(ask.status,'needs-adoption');
 assert.equal((await sb({adopt:{datasetId:ask.remoteDatasetId,hash:'0'.repeat(64)}})).status,'needs-adoption');
 assert.equal((await sb({adopt:{datasetId:ask.remoteDatasetId,hash:ask.remoteHash}})).status,'synced');
 assert.equal((await b.read()).state.envelope.datasetId,id(999));assert.equal((await sa()).status,'synced');
 assert.equal((await a.list()).length,2);assert.equal(cloud.archives.size,1);
});
test('independent edits merge; concurrent same record values remain conflicts until explicit resolution',async()=>{
 const a=await setup(),b=await setup(),cloud=fakeCloud(),sa=sync(a,cloud),sb=sync(b,cloud),r=record();
 await a.edit(change(1,r,'tomar'));await sa({allowCreate:true});await sb();
 await a.edit(change(2,r,'asir',[id(1)]));await b.edit(change(3,r,'coger',[id(1)]));
 await b.edit(change(4,record('sumo','ca-valencia'),'prendre'));await sa();
 const result=await sb();assert.equal(result.conflicts,1);await sa();assert.equal((await a.list()).find(x=>x.record.locale==='es').state,'conflict');
 await assert.rejects(a.edit(change(5,r,'asir',[id(2),id(3)])));
 await a.edit(change(5,r,'asir',[id(2),id(3)],{resolveConflict:true}));await sa();await sb();
 assert.equal((await b.list()).find(x=>x.record.locale==='es').value,'asir');assert.equal((await b.read()).state.envelope.journal.events.length,5);
});
test('verified remote archive precedes update and failure preserves pending without overwrite',async()=>{
 const a=await setup(),cloud=fakeCloud(),s=sync(a,cloud),r=record();
 await a.edit(change(1,r,'tomar'));await s({allowCreate:true});
 const old=cloud.get();await a.edit(change(2,r,'coger',[id(1)]));cloud.failArchive=true;
 await assert.rejects(s(),/archive failure/);assert.deepEqual(cloud.get(),old);
 assert.ok((await a.read()).state.pending);assert.equal((await s()).status,'pending-review');
 cloud.failArchive=false;assert.equal((await s({resumePending:true})).status,'synced');
 assert.equal(cloud.archives.size,1);assert.ok(cloud.log.lastIndexOf('archive')<cloud.log.lastIndexOf('write'));
});
test('network loss after successful upload leaves pending; next verified read finalizes without duplicate write',async()=>{
 const backend=createMemoryCorrectionBackend(),a=await setup(999,backend),cloud=fakeCloud(),s=sync(a,cloud);
 await a.edit(change(1,record(),'tomar'));
 cloud.afterWrite=async()=>{throw Error('lost response');};await assert.rejects(s({allowCreate:true}),/lost response/);
 assert.ok((await a.read()).state.pending);cloud.afterWrite=null;
 const reopened=await setup(999,backend);assert.equal((await sync(reopened,cloud)()).status,'synced');
 assert.equal(cloud.log.filter(x=>x==='write').length,1);assert.equal((await reopened.read()).state.pending,null);
});
test('local edit during upload is not lost and is explicitly still dirty after read-back',async()=>{
 const a=await setup(),cloud=fakeCloud(),s=sync(a,cloud);
 await a.edit(change(1,record(),'tomar'));
 cloud.afterWrite=async()=>{await a.edit(change(2,record('capio'),'coger'));};
 const result=await s({allowCreate:true});assert.equal(result.status,'local-changes-pending');assert.equal(result.dirty,true);
 assert.equal((await a.read()).state.envelope.journal.events.length,2);
 assert.equal((await parseEnvelope(cloud.get().text,opts)).journal.events.length,1);
 cloud.afterWrite=null;assert.equal((await s()).status,'synced');
});
test('revision conflict never overwrites; resume rereads and reconciles latest remote history',async()=>{
 const a=await setup(),b=await setup(),cloud=fakeCloud(),sa=sync(a,cloud),sb=sync(b,cloud);
 await a.edit(change(1,record(),'tomar'));await sa({allowCreate:true});await sb();
 await a.edit(change(2,record('a'),'A'));await b.edit(change(3,record('b'),'B'));
 cloud.beforeWrite=async()=>{cloud.beforeWrite=null;await sb();};
 assert.equal((await sa()).status,'remote-revision-conflict');assert.ok((await a.read()).state.pending);
 assert.equal((await sa({resumePending:true})).status,'synced');await sb();
 assert.equal((await b.list()).length,3);
});
test('remote removal and rollback are recovery conditions, not empty file or automatic re-creation',async()=>{
 const a=await setup(),cloud=fakeCloud(),s=sync(a,cloud);
 await a.edit(change(1,record(),'tomar'));await s({allowCreate:true});const old=cloud.get();
 await a.edit(change(2,record(),'coger',[id(1)]));await s();
 const before=(await a.read()).state;
 cloud.set(null);assert.equal((await s({allowCreate:true})).status,'remote-missing-recovery');
 cloud.set(old);assert.equal((await s()).status,'remote-history-recovery');
 assert.deepEqual((await a.read()).state,before);
});
test('corrupt remote file and unrelated account dataset cannot change local state',async()=>{
 const a=await setup(),cloud=fakeCloud(),s=sync(a,cloud);await a.edit(change(1,record(),'tomar'));
 await s({allowCreate:true});const before=(await a.read()).state;
 cloud.set({revision:'bad',text:'not json'});await assert.rejects(s());assert.deepEqual((await a.read()).state,before);
 const other=await makeEnvelope(id(998),emptyJournal(),opts);cloud.set({revision:'new',text:serializeEnvelope(other)});
 assert.equal((await s({adopt:{datasetId:other.datasetId,hash:other.hash}})).status,'remote-history-recovery');
 assert.deepEqual((await a.read()).state,before);
});
test('Dropbox content hash follows the documented block digest algorithm',async()=>{
 for(const bytes of [new Uint8Array(),new TextEncoder().encode('abc'),new Uint8Array(4*1024*1024+1).fill(17)]){
  const hashes=[];for(let i=0;i<bytes.length;i+=4*1024*1024)hashes.push(createHash('sha256').update(bytes.subarray(i,i+4*1024*1024)).digest());
  assert.equal(await dropboxContentHash(bytes,opts),createHash('sha256').update(Buffer.concat(hashes)).digest('hex'));
 }
});
function fakeHttp(){
 const files=new Map(),calls=[];let rev=0,mode='ok';
 const getSession=async()=>({clientId:binding.clientId,accountId:binding.accountId,accessToken:'test-token',scopes:['files.content.read','files.content.write']});
 async function fetchImpl(url,init){
  const arg=JSON.parse(init.headers['Dropbox-API-Arg']);calls.push({url,arg,auth:init.headers.Authorization});
  if(mode==='unauthorized')return new Response('{}',{status:401});
  const old=files.get(arg.path);
  if(url.endsWith('/download')){
   if(!old)return new Response(JSON.stringify({error:{'.tag':'path',path:{'.tag':'not_found'}}}),{status:409});
   const meta={...old.meta,...(mode==='bad-hash'?{content_hash:'0'.repeat(64)}:{})};
   return new Response(old.bytes,{headers:{'Dropbox-API-Result':JSON.stringify(meta)}});
  }
  if(arg.mode==='add'?old:old?.meta.rev!==arg.mode.update)
   return new Response(JSON.stringify({error:{'.tag':'path',reason:{'.tag':'conflict'}}}),{status:409});
  const bytes=new Uint8Array(init.body),meta={rev:'r'+(++rev),path_lower:arg.path.toLowerCase(),size:bytes.length,content_hash:await dropboxContentHash(bytes,opts)};
  assert.equal(meta.content_hash,arg.content_hash);files.set(arg.path,{meta,bytes});
  return new Response(JSON.stringify(meta),{headers:{'Content-Type':'application/json'}});
 }
 return {files,calls,getSession,fetchImpl,setMode:m=>mode=m};
}
test('Dropbox adapter uses exact path, strict conditional add/update and immutable verified recovery file',async()=>{
 const h=fakeHttp(),t=createDropboxCorrectionTransport({clientId:binding.clientId,...opts,getSession:h.getSession,fetchImpl:h.fetchImpl});
 assert.equal(await t.read({binding}),null);
 const j=appendCorrection(emptyJournal(),change(1,record(),'tomar')),a=await makeEnvelope(id(999),j,opts),text=serializeEnvelope(a);
 const first=await t.write({binding,expectedRevision:null,text});assert.equal((await t.read({binding})).revision,first.revision);
 await assert.rejects(t.write({binding,expectedRevision:null,text}),RemoteRevisionConflict);
 const archived=await t.archive({binding,envelope:a});assert.equal(archived.hash,a.hash);await t.archive({binding,envelope:a});
 const b=await makeEnvelope(id(999),appendCorrection(j,change(2,record(),'asir',[id(1)])),opts);
 await t.write({binding,expectedRevision:first.revision,text:serializeEnvelope(b)});
 const writes=h.calls.filter(x=>x.url.endsWith('/upload'));assert.ok(writes.every(x=>x.arg.strict_conflict===true&&x.arg.autorename===false));
 assert.deepEqual(writes.at(-1).arg.mode,{'.tag':'update',update:first.revision});
 assert.ok(h.files.has(CORRECTION_PATH));assert.ok(h.files.has('/lexicon-correcciones-v1-recovery-'+a.hash+'.json'));
});
test('Dropbox adapter checks exact account and scopes on each call, and does not treat other errors as missing',async()=>{
 const h=fakeHttp(),t=createDropboxCorrectionTransport({clientId:binding.clientId,...opts,getSession:h.getSession,fetchImpl:h.fetchImpl});
 await assert.rejects(t.read({binding:{...binding,accountId:'other'}}));assert.equal(h.calls.length,0);
 const a=await makeEnvelope(id(999),emptyJournal(),opts);await t.write({binding,expectedRevision:null,text:serializeEnvelope(a)});
 h.setMode('bad-hash');await assert.rejects(t.read({binding}),/hash mismatch/);
 h.setMode('unauthorized');await assert.rejects(t.read({binding}),DropboxCorrectionError);
 const wrong=createDropboxCorrectionTransport({clientId:binding.clientId,...opts,getSession:async()=>({...await h.getSession(),scopes:['files.content.read']}),fetchImpl:h.fetchImpl});
 await assert.rejects(wrong.read({binding}),/permissions/);
});
