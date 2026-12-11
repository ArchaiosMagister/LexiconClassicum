import {test} from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {candidateKey,glossKey,dictionaryKey} from '../../portable-identity.mjs';
import {pinnedCandidateIdentity,pinnedGlossIdentity,pinnedDictionaryIdentity,makeSenseReference,resolveSenseReference,parseSenseReference,indexCollatinusFingerprints,openPinnedGeneradorCatalogue,describeGeneradorLegacyId} from '../../experimental/corrections/migration-identities.mjs';
import {createLegacyMigration,readLegacySnapshot} from '../../experimental/corrections/legacy-migration.mjs';
import {createLocalCorrectionStore} from '../../experimental/corrections/local-store.mjs';
import {createMemoryCorrectionBackend} from '../../experimental/corrections/local-backend.mjs';
const opts={cryptoImpl:webcrypto},uid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const key=n=>candidateKey({source:'Collatinus',sourceId:n,lemmaStatus:'engine-attested'});
const pref=n=>'magistergaffiot:collatinus:teacher:'+key(n);
const snap=(lexicon=[],generador=null,examinator=null)=>({lexicon,generador,examinator});
async function store(dataset=999){const s=createLocalCorrectionStore({backend:createMemoryCorrectionBackend(),...opts});await s.initialize({datasetId:uid(dataset)});return s;}
function edit(n,targetId,value,expectedHeads=[]){return {id:uid(n),record:{language:'la',kind:'lemma',targetId,field:'translation',locale:'es'},operation:'set',value,origin:{app:'lexicon',deviceId:uid(777)},at:'2026-12-11T00:00:00.000Z',expectedHeads};}
test('source identity exact roundtrip and decomposed/obsolete identities cannot become global targets',()=>{
 const a=pinnedCandidateIdentity(key(23));assert.equal(a.sourceId,'23');assert.equal(a.language,'la');
 assert.equal(pinnedCandidateIdentity(key(23).replace('377828e4','00000000')),null);
 const decomposed=candidateKey({source:'Eulexis',sourceId:'13|prefix',lemmaStatus:'decomposed'});
 assert.equal(pinnedCandidateIdentity(decomposed),null);
 assert.equal(pinnedCandidateIdentity('sumo'),null);
 const d=dictionaryKey({authority:'Gaffiot 2016',ordinal:3});assert.equal(pinnedDictionaryIdentity(d).ordinal,3);
 assert.equal(pinnedDictionaryIdentity(d.replace('Gaffiot 2016','Bailly 2020 4.8')),null);
});
test('sense reference preserves exact edition/ordinal/index, without including French text',async()=>{
 const r={authority:'Gaffiot 2016',language:'la',ordinal:3,index:1,senseId:'s1',kind:'source-extract',source:'prendre une chose',label:'1',qualifier:'',path:['1'],span:[0,12]};
 const k=glossKey(r),ref=await makeSenseReference(k,opts);assert.ok(pinnedGlossIdentity(k));
 assert.equal(ref.includes(r.source),false);assert.equal(parseSenseReference(ref).ordinal,3);
 assert.equal((await resolveSenseReference(ref,[r],opts)).status,'verified');
 assert.equal((await resolveSenseReference(ref,[{...r,source:'prendre autre chose'}],opts)).status,'unresolved');
 assert.equal((await resolveSenseReference(ref,[r,r],opts)).status,'ambiguous');
 assert.equal(await makeSenseReference(k,opts),ref);
});
test('legacy fingerprint index uses original key, model and head, not old numeric reader ID',async()=>{
 const fp=JSON.stringify(['sumo','lego','sūmo']),other=JSON.stringify(['sumo2','lego','sūmo']);
 const data={schema:'collatinus-school-glosses/1',language:'es',rows:[[fp,42,'tomar','','tomar'],[other,43,'otro','','otro']]};
 const i=indexCollatinusFingerprints(data);
 assert.equal(i.lookup(fp).targetId,key(42));assert.equal(i.lookup(other).targetId,key(43));
 assert.equal(i.lookup(JSON.stringify(['sumo','amo','sūmo'])),null);
 assert.equal(indexCollatinusFingerprints({...data,rows:[...data.rows,data.rows[0]]}).lookup(fp),null);
 const old=JSON.stringify(['Collatinus','999',fp]);assert.equal(describeGeneradorLegacyId(old).fingerprint,fp);
 await assert.rejects(openPinnedGeneradorCatalogue(new TextEncoder().encode(JSON.stringify(data))),/pin mismatch/);
});
test('legacy snapshot reads only explicitly selected keys and never writes or enumerates unrelated content',()=>{
 const data=new Map([[pref(1),'tomar'],['private-exam','never-read'],['examina_lexical_corrections_v1','{}'],['atl-v1:examinator.vocabulario','[]']]);
 const read=[];const storage={length:data.size,key:i=>[...data.keys()][i],getItem:k=>{read.push(k);return data.get(k)??null;}};
 assert.deepEqual(readLegacySnapshot({storage,apps:['lexicon']}),snap([[pref(1),'tomar']]));
 assert.deepEqual(read,[pref(1)]);
 assert.deepEqual(readLegacySnapshot({storage,apps:['generador']}),snap([],'{}'));
});
test('preview never mutates stores; exact approval and explicit scope required',async()=>{
 const s=await store(),before=await s.read(),source=snap([[pref(1),'tomar'],[pref(2),'otro']]);
 const m=await createLegacyMigration({store:s,snapshot:source,...opts}),p=m.preview();
 assert.equal(p.summary.proposed,2);assert.deepEqual(await s.read(),before);
 p.rows[0].value='changed';assert.equal(m.preview().rows[0].value,'tomar');
 await assert.rejects(m.apply({rowIds:['r1'],approvedPlanHash:p.planHash}));
 await assert.rejects(m.apply({rowIds:['r1'],approvedPlanHash:'bad',approveGeneralScope:true}));
 await assert.rejects(m.apply({rowIds:['missing'],approvedPlanHash:p.planHash,approveGeneralScope:true}));
 const result=await m.apply({rowIds:['r1'],approvedPlanHash:p.planHash,approveGeneralScope:true});
 assert.equal(result.imported,1);assert.equal((await s.list())[0].value,'tomar');
 assert.equal(JSON.parse(m.exportLegacySnapshot()).lexicon.length,2);
});
test('repeat migration on same or different device yields identical root event; deletion does not resurrect',async()=>{
 const a=await store(),b=await store(998),source=snap([[pref(3),'tomar']]);
 async function importOne(s){const m=await createLegacyMigration({store:s,snapshot:source,...opts}),p=m.preview();await m.apply({rowIds:[p.rows[0].rowId],approvedPlanHash:p.planHash,approveGeneralScope:true});}
 await importOne(a);await importOne(b);
 assert.deepEqual((await a.read()).state.envelope.journal,(await b.read()).state.envelope.journal);
 const x=(await a.list())[0];await a.edit({...edit(2,key(3),undefined,x.heads),operation:'delete'});
 const m=await createLegacyMigration({store:a,snapshot:source,...opts});
 assert.equal(m.preview().summary.alreadyImported,1);assert.equal(m.preview().summary.proposed,0);assert.equal((await a.list())[0].state,'deleted');
});
test('existing contradictory correction is not silently overridden; simulate before apply',async()=>{
 const s=await store();await s.edit(edit(1,key(3),'asir'));
 const m=await createLegacyMigration({store:s,snapshot:snap([[pref(3),'tomar']]),...opts}),p=m.preview();
 assert.equal(m.simulate(['r1'])[0].state,'conflict');assert.equal((await s.list())[0].value,'asir');
 const result=await m.apply({rowIds:['r1'],approvedPlanHash:p.planHash,approveGeneralScope:true});
 assert.equal(result.conflicts,1);assert.equal((await s.list())[0].state,'conflict');
});
test('document and spelling identities, generated citation, unverified sense and unknown fields are retained for review',async()=>{
 const s=await store(),legacy=JSON.stringify({[JSON.stringify(['citation','la','verbs',['sumo']])]:{entry:'sumo, sumpsi',meaning:'tomar',meaning_va:'prendre',sense_es:'invalid',unit:'UD1'}});
 const m=await createLegacyMigration({store:s,snapshot:snap([[pref(4),'']],legacy,'[{"lema":"sumo","trad":"tomar"}]'),...opts});
 const p=m.preview();assert.equal(p.summary.proposed,0);assert.equal(p.summary.reviewRequired,7);assert.equal(p.rows.find(r=>r.field==='citation').record,null);
 assert.equal(JSON.parse(m.exportLegacySnapshot()).generador,legacy);
});
test('concurrent local edit invalidates exact preview and malformed snapshots fail closed',async()=>{
 const s=await store(),m=await createLegacyMigration({store:s,snapshot:snap([[pref(2),'tomar']]),...opts}),p=m.preview();
 await s.edit(edit(1,key(2),'coger'));await assert.rejects(m.apply({rowIds:['r1'],approvedPlanHash:p.planHash,approveGeneralScope:true}),/repeat migration/);
 const broken=await createLegacyMigration({store:s,snapshot:snap([],'{broken','bad'),...opts});assert.equal(broken.preview().summary.issues,2);
 await assert.rejects(createLegacyMigration({store:s,snapshot:snap([[pref(1),'a'],[pref(1),'b']]),...opts}));
});
