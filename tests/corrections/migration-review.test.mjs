import {test} from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {candidateKey} from '../../portable-identity.mjs';
import {createMigrationReviewController} from '../../experimental/corrections/migration-review.mjs';
import {createLocalCorrectionStore} from '../../experimental/corrections/local-store.mjs';
import {createMemoryCorrectionBackend} from '../../experimental/corrections/local-backend.mjs';
const opts={cryptoImpl:webcrypto},uid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const key=n=>candidateKey({source:'Collatinus',sourceId:n});
const pref=n=>'magistergaffiot:collatinus:teacher:'+key(n);
const fixture=()=>({lexicon:[[pref(1),'tomar'],[pref(2),'asir']],generador:null,examinator:null});
async function setup({snapshot=fixture(),migrationOptions={}}={}){
 const store=createLocalCorrectionStore({backend:createMemoryCorrectionBackend(),...opts});await store.initialize({datasetId:uid(999)});
 let reads=0;
 const controller=createMigrationReviewController({store,loadSnapshot:async apps=>{reads++;assert.ok(apps.length);return snapshot;},migrationOptions:{...opts,...migrationOptions}});
 return {store,controller,reads:()=>reads};
}
const record=n=>({language:'la',kind:'lemma',targetId:key(n),field:'translation',locale:'es'});
const edit=(n,value)=>({id:uid(100+n),record:record(n),operation:'set',value,origin:{app:'lexicon',deviceId:uid(777)},at:'2026-12-11T00:00:00.000Z',expectedHeads:[]});
test('review opens without reading; capture and simulation never write, explicit field selection and scope are required',async()=>{
 const {store,controller:c,reads}=await setup(),before=await store.read();
 assert.equal(reads(),0);assert.equal(c.view().stage,'source');
 await assert.rejects(c.capture([]));assert.equal(reads(),0);
 await c.capture(['lexicon']);assert.equal(reads(),1);assert.equal(c.view().stage,'mapping');
 await c.prepare();assert.equal(c.view().selected.length,0);
 assert.throws(()=>c.simulate());await assert.rejects(c.apply({approveGeneralScope:true}));
 const id=c.view().preview.rows[0].rowId;c.select(id,true);
 assert.equal(c.simulate().simulation.selectedFields,1);assert.deepEqual(await store.read(),before);
 await assert.rejects(c.apply());const result=await c.apply({approveGeneralScope:true});
 assert.equal(result.imported,1);assert.equal(c.view().stage,'complete');assert.equal((await store.list()).length,1);
 assert.equal(JSON.parse(c.exportSnapshot()).lexicon.length,2);
});
test('changing selection or mappings invalidates prior simulation and prevents hidden extra import',async()=>{
 const {controller:c,store}=await setup();await c.capture(['lexicon']);await c.prepare();
 const ids=c.view().preview.rows.map(r=>r.rowId);c.selectPage(ids,true);c.simulate();
 c.select(ids[1],false);assert.equal(c.view().simulation,null);
 await assert.rejects(c.apply({approveGeneralScope:true}));
 c.simulate();assert.equal((await c.apply({approveGeneralScope:true})).imported,1);
 assert.equal((await store.list()).length,1);
});
test('stale preview cannot write; refresh retains exact captured snapshot and requires new simulation',async()=>{
 const {controller:c,store,reads}=await setup();await c.capture(['lexicon']);await c.prepare();c.select('r1',true);c.simulate();
 await store.edit(edit(1,'coger'));
 await assert.rejects(c.apply({approveGeneralScope:true}),/repeat migration/);assert.equal(c.view().stage,'stale');assert.equal(c.view().selected.length,0);
 assert.equal((await store.list())[0].value,'coger');
 await c.refreshPlan();assert.equal(reads(),1);c.select('r1',true);
 const s=c.simulate().simulation;assert.equal(s.affectedConflicts,1);assert.equal(s.effects[0].after.state,'conflict');
 await c.apply({approveGeneralScope:true});assert.equal((await store.list())[0].state,'conflict');
});
test('only captured Scrinium row candidate and eligible fields can become proposals',async()=>{
 const snapshot={lexicon:[],generador:null,examinator:null,notebook:JSON.stringify([{lemma:'sumo',headword:'sumo',meaning:'tomar',automaticHead:true}])};
 const candidate={source:'Collatinus',sourceId:1,lemmaStatus:'engine-attested',lemma:'sumo',rawLemma:'sumo',readings:[{raw:'test'}]};
 const core={analyzeMany:async words=>words.map(input=>({schema:'lexicon-core/1',language:'la',input,status:'ok',candidates:[candidate]}))};
 const {controller:c,store}=await setup({snapshot,migrationOptions:{core}});
 await c.capture(['notebook']);const r=c.view().original.rows[0];assert.equal(r.review.choices.length,1);
 assert.throws(()=>c.setMapping({rowId:r.rowId,targetId:key(2),fields:['translation']}));
 assert.throws(()=>c.setMapping({rowId:r.rowId,targetId:key(1),fields:['citation']}));
 c.setMapping({rowId:r.rowId,targetId:key(1),fields:['translation']});
 await c.prepare();assert.equal(c.view().preview.summary.proposed,1);assert.equal(c.view().selected.length,0);
 c.reviewMappings();c.setMapping({rowId:r.rowId,targetId:null});await c.prepare();
 assert.equal(c.view().preview.summary.proposed,0);assert.equal((await store.list()).length,0);
});
test('capture is immutable and returned view cannot change its source or approval',async()=>{
 const source=fixture(),{controller:c}=await setup({snapshot:source});await c.capture(['lexicon']);
 source.lexicon[0][1]='changed';const v=c.view();v.original.rows[0].value='another';
 await c.prepare();assert.equal(c.view().preview.rows[0].value,'tomar');
 assert.equal(JSON.parse(c.exportSnapshot()).lexicon[0][1],'tomar');c.reset();assert.throws(()=>c.exportSnapshot());
});

test('a broad host loader cannot import unselected sources',async()=>{
 const snapshot={...fixture(),notebook:JSON.stringify([{lemma:'sumo',headword:'sumo',meaning:'tomar'}]),generador:'{"unselected":{"meaning":"no"}}'};
 const {controller:c}=await setup({snapshot});
 const view=await c.capture(['lexicon']);assert.equal(view.busy,false);
 assert.equal(view.original.rows.length,2);
 const prepared=await c.prepare();assert.equal(prepared.busy,false);
 const exported=JSON.parse(c.exportSnapshot());assert.equal(exported.generador,null);assert.equal(Object.hasOwn(exported,'notebook'),false);
});
