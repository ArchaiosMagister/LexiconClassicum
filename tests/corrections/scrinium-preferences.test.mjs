import {test} from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {candidateKey} from '../../portable-identity.mjs';
import {SCRINIUM_NOTEBOOK_KEY,SCRINIUM_EXAM_KEY,inspectScriniumPreferences,selectScriniumMappings} from '../../experimental/corrections/scrinium-preferences.mjs';
import {createLegacyMigration,readLegacySnapshot} from '../../experimental/corrections/legacy-migration.mjs';
import {createMemoryCorrectionBackend} from '../../experimental/corrections/local-backend.mjs';
import {createLocalCorrectionStore} from '../../experimental/corrections/local-store.mjs';
const opts={cryptoImpl:webcrypto};
const n=(lemma,headword,meaning,more={})=>({lemma,headword,meaning,note:'aclaración privada',glossesSeparated:true,...more});
const e=(lema,head,trad,more={})=>({lema,head,trad,note:'nota privada',formas:['accidit'],glosasSeparadas:true,...more});
const target=id=>candidateKey({source:'Collatinus',sourceId:id});
const candidate=(id,lemma='accido')=>({source:'Collatinus',sourceId:String(id),lemmaStatus:'engine-attested',lemma,rawLemma:lemma,homograph:String(id),readings:[{raw:'test'}],gloss:{resolved:{language:'es'},short:'fixture'}});
const calls=[];
const core={async analyzeMany(words,options){calls.push({words,options});return words.map(input=>({schema:'lexicon-core/1',language:'la',input,status:'ok',candidates:input==='accido'?[candidate(1),candidate(2),{...candidate(3),lemmaStatus:'decomposed'},candidate(4,'cado')]:[candidate(5,input)]}));}};
const phraseology={lookup(q){return {matches:q==='prima luce'?[{entry:{kind:'phrase',identity:JSON.stringify(['lexicon-phraseology/1','la','phrase:prima-luce']),headword:'prima luce',meaning:'al amanecer',review:'provisional'}}]:[]};}};
const snap=(notebook,examinator=null)=>({lexicon:[],generador:null,examinator,notebook});
async function store(){const s=createLocalCorrectionStore({backend:createMemoryCorrectionBackend(),...opts});await s.initialize();return s;}
function choice(r,targetId,fields=['translation']){return {source:r.source,key:r.key,rowHash:r.rowHash,targetId,fields};}
test('only explicitly selected Scrinium namespaced preference stores are read',()=>{
 const map=new Map([[SCRINIUM_NOTEBOOK_KEY,'[]'],[SCRINIUM_EXAM_KEY,'[]'],['cuaderno-examinator.vocabulario.v1','other app'],['atl-v1:examinator.current','private exam']]),read=[];
 const storage={getItem:k=>{read.push(k);return map.get(k)??null;}};
 assert.deepEqual(readLegacySnapshot({storage,apps:['notebook']}),snap('[]'));
 assert.deepEqual(read,['atl-v1:cuaderno-examinator.vocabulario.v1']);
 assert.deepEqual(readLegacySnapshot({storage,apps:['examinator']}),{lexicon:[],generador:null,examinator:'[]'});
 assert.deepEqual(read,[SCRINIUM_NOTEBOOK_KEY,SCRINIUM_EXAM_KEY]);
});
test('Scrinium preview presents all actual candidate identities and never auto selects even a unique head',async()=>{
 const source=snap(JSON.stringify([n('accido','accido, –ere','suceder'),n('sumo','sumo, sumpsi','tomar',{automaticHead:true})]),JSON.stringify([e('prima luce','prima luce','al amanecer')]));
 const review=await inspectScriniumPreferences({...source,core,latinPhraseology:phraseology,...opts});
 const a=review.rows.find(r=>r.data.lemma==='accido');
 assert.deepEqual(a.choices.map(c=>c.targetId).sort(),[target(1),target(2)].sort());
 assert.equal(review.rows.find(r=>r.data.lemma==='sumo').data.allowedFields.length,1);
 assert.equal(review.rows.find(r=>r.data.lemma==='prima luce').choices[0].kind,'phrase');
 assert.ok(calls.every(c=>c.options.resolveDictionary===false));
 const s=await store(),m=await createLegacyMigration({store:s,snapshot:source,core,latinPhraseology:phraseology,...opts});
 assert.equal(m.preview().summary.proposed,0);assert.equal(m.preview().summary.reviewRequired,3);assert.equal((await s.list()).length,0);
});
test('explicit selected mappings import only lexical fields, source forms and notes remain local',async()=>{
 const source=snap(JSON.stringify([n('accido','accido, accidi – (3ª)','suceder')]),JSON.stringify([e('prima luce','prima luce','al amanecer')]));
 const review=await inspectScriniumPreferences({...source,core,latinPhraseology:phraseology,...opts});
 const a=review.rows.find(r=>r.source==='notebook'),b=review.rows.find(r=>r.source==='examinator'),s=await store();
 const selections=[choice(a,target(2),['citation','translation']),choice(b,b.choices[0].targetId)];
 const m=await createLegacyMigration({store:s,snapshot:source,core,latinPhraseology:phraseology,scriniumSelections:selections,...opts}),p=m.preview();
 assert.equal(p.summary.proposed,3);assert.equal(p.summary.reviewRequired,0);
 assert.ok(p.rows.filter(r=>r.source==='notebook').every(r=>r.record.targetId===target(2)));
 await m.apply({approvedPlanHash:p.planHash,approveGeneralScope:true,rowIds:p.rows.map(r=>r.rowId)});
 const backup=await s.exportBackup();assert.equal(backup.includes('aclaración privada'),false);assert.equal(backup.includes('nota privada'),false);assert.equal(backup.includes('accidit'),false);
 assert.equal(JSON.parse(m.exportLegacySnapshot()).notebook,source.notebook);
 const again=await createLegacyMigration({store:s,snapshot:source,core,latinPhraseology:phraseology,scriniumSelections:selections,...opts});assert.equal(again.preview().summary.alreadyImported,3);
});
test('stale row hashes, invented mapping, generated citation and unknown fields cannot migrate',async()=>{
 const source=snap(JSON.stringify([n('sumo','sumo, sumpsi','tomar',{automaticHead:true})]));
 const review=await inspectScriniumPreferences({...source,core,...opts}),r=review.rows[0];
 for(const invalid of [choice(r,target(9)),choice(r,target(5),['citation']),choice(r,target(5),['translation','note']),{...choice(r,target(5)),rowHash:'0'.repeat(64)}])assert.throws(()=>selectScriniumMappings(review,[invalid]));
 const changed=snap(JSON.stringify([n('sumo','sumo, sumpsi','coger',{automaticHead:true})]));
 const s=await store();await assert.rejects(createLegacyMigration({store:s,snapshot:changed,core,scriniumSelections:[choice(r,target(5))],...opts}));
 assert.equal((await s.list()).length,0);
});
test('duplicate old spelling, unavailable engine and malformed rows remain in local review',async()=>{
 const raw=JSON.stringify([n('accido1','accido','caer'),n('accido2','accido','suceder'),n('sumo','sumo','tomar'),{lemma:'bad'}]);
 const x=await inspectScriniumPreferences({notebook:raw,...opts});
 assert.equal(x.rows.filter(r=>r.reason==='duplicate-legacy-spelling-retained').length,2);
 assert.equal(x.rows.filter(r=>r.reason==='no-verified-local-target-retained').length,1);
 assert.equal(x.rows.filter(r=>r.reason==='malformed-preference-retained').length,1);
 assert.ok(x.rows.every(r=>r.choices.length===0));
 const s=await store(),m=await createLegacyMigration({store:s,snapshot:snap(raw),...opts});
 assert.equal(m.preview().summary.reviewRequired,4);
});
test('mapping provenance is stable across row order and independent stores',async()=>{
 const a=n('sumo','sumo','tomar'),b=n('accido','accido','caer');
 const make=async raw=>{
  const snapshot=snap(JSON.stringify(raw)),review=await inspectScriniumPreferences({...snapshot,core,...opts}),s=await store();
  const selections=review.rows.map(r=>choice(r,r.choices[0].targetId));
  const m=await createLegacyMigration({store:s,snapshot,core,scriniumSelections:selections,...opts}),p=m.preview();
  await m.apply({approvedPlanHash:p.planHash,approveGeneralScope:true,rowIds:p.rows.map(r=>r.rowId)});
  return (await s.read()).state.envelope.journal;
 };
 assert.deepEqual(await make([a,b]),await make([b,a]));
});
