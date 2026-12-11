// Real vendored Collatinus data; no private Gaffiot/Bailly resources.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {webcrypto} from 'node:crypto';
import {schoolGlossCatalogue} from '../../scripts/collatinus-gloss-catalogue.mjs';
import {openPinnedGeneradorCatalogue,GENERADOR_CATALOGUE_PIN,makeSenseReference} from '../../experimental/corrections/migration-identities.mjs';
import {createLegacyMigration} from '../../experimental/corrections/legacy-migration.mjs';
import {createLocalCorrectionStore} from '../../experimental/corrections/local-store.mjs';
import {createMemoryCorrectionBackend} from '../../experimental/corrections/local-backend.mjs';
import {candidateKey,glossKey} from '../../portable-identity.mjs';
const uid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
let ready;
const actual=()=>ready??=(async()=>{
 const bytes=new TextEncoder().encode(await schoolGlossCatalogue(resolve('.')));
 const catalogue=await openPinnedGeneradorCatalogue(bytes);
 return {bytes,catalogue};
})();
test('actual native Collatinus regeneration matches the exact Generador catalogue pin',async()=>{
 const {bytes,catalogue}=await actual();
 assert.equal(bytes.length,GENERADOR_CATALOGUE_PIN.bytes);
 assert.equal(catalogue.size,10504);
 for(const [fp,id] of catalogue.rows())assert.equal(catalogue.lookup(fp).targetId,candidateKey({source:'Collatinus',sourceId:id}));
 console.log('verified actual school gloss mappings: '+catalogue.size);
});
test('real legacy fingerprint migration keeps separate locale fields and checks exact original sense',async()=>{
 const {bytes,catalogue}=await actual(),row=catalogue.rows().find(r=>JSON.parse(r[0])[0]==='sumo');
 assert.ok(row);
 const legacyId=JSON.stringify(['Collatinus','999999',row[0]]);
 const synthetic={language:'la',authority:'Gaffiot 2016',ordinal:3,index:1,senseId:'fixture',kind:'source-extract',source:'fixture français',label:'',qualifier:'',path:[],span:null};
 const sourceKey=glossKey(synthetic);
 const snapshot={lexicon:[],examinator:null,generador:JSON.stringify({[legacyId]:{entry:'sumo, sumpsi, sumptum (3ª)',meaning:'tomar',meaning_va:'prendre',sense_es:sourceKey}})};
 const store=createLocalCorrectionStore({backend:createMemoryCorrectionBackend(),cryptoImpl:webcrypto});await store.initialize({datasetId:uid(1)});
 const m=await createLegacyMigration({store,snapshot,generadorCatalogueBytes:bytes,loadGlosses:async()=>[synthetic],cryptoImpl:webcrypto}),p=m.preview();
 assert.equal(p.summary.proposed,3);assert.equal(p.summary.reviewRequired,1);
 const fields=p.rows.filter(r=>r.status==='proposed');
 assert.ok(fields.every(r=>r.record.targetId===candidateKey({source:'Collatinus',sourceId:row[1]})));
 const sense=fields.find(r=>r.field==='sensePreference');assert.equal(sense.value,await makeSenseReference(sourceKey,{cryptoImpl:webcrypto}));
 await m.apply({approvedPlanHash:p.planHash,approveGeneralScope:true,rowIds:fields.map(r=>r.rowId)});
 assert.equal((await store.list()).length,3);assert.equal((await store.exportBackup()).includes(synthetic.source),false);
});

test('reverse index on the actual 10,504 pinned native Spanish glosses preserves homographs',async()=>{
 const {bytes}=await actual();
 const {buildReverseRows,createReverseLexicon}=await import('../../experimental/lexicon/reverse-search.mjs');
 const rows=await buildReverseRows({collatinusCatalogueBytes:bytes});
 assert.equal(rows.length,10504);
 const x=createReverseLexicon(rows),result=x.search('tomar',{mode:'phrase',limit:100});
 assert.ok(result.matches.some(m=>m.provenance.sourceId==='21486'));
 assert.equal(x.search('tomar',{locale:'ca-valencia'}).total,0);
 assert.equal(result.selected,null);assert.equal(new Set(rows.map(r=>r.targetId)).size,rows.length);
 console.log('verified reverse native rows: '+rows.length);
});
