// Qualification using the already-preserved host checkout. No upstream
// acquisition, remote runtime dependency or publication.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {recoverPackage} from './recover-eulexis-from-generador.mjs';
import {openPinnedLegacyGreekIndex} from '../experimental/corrections/eulexis-legacy-identities.mjs';
import {betaToUni} from '../experimental/corrections/eulexis-beta.mjs';
import {createLegacyMigration} from '../experimental/corrections/legacy-migration.mjs';
import {createLocalCorrectionStore} from '../experimental/corrections/local-store.mjs';
import {createMemoryCorrectionBackend} from '../experimental/corrections/local-backend.mjs';
import '../vendor/eulexis/greek.js';
import {candidateKey} from '../portable-identity.mjs';
if(!process.argv[2])throw Error('Provide local host checkout');
const {bytes,report}=await recoverPackage(process.argv[2]);
const index=await openPinnedLegacyGreekIndex(bytes);
const rows=index.entries(),legacy=(row)=>JSON.stringify(['Eulexis',row.id,row.head,row.head,[]]);
let checked=0;
for(const row of rows){
 assert.equal(betaToUni(row.beta),globalThis.GreekUtil.betaToUni(row.beta));
 const match=index.lookupLegacy(legacy(row));assert.equal(match.status,'verified');
 assert.equal(match.target.targetId,candidateKey({source:'Eulexis',sourceId:row.id}));
 checked++;
}
const groups=new Map();
for(const r of rows){const bucket=groups.get(r.head)??[];bucket.push(r);groups.set(r.head,bucket);}
const ids=[...groups.values()].find(group=>group.length>1&&group.every(r=>r.beta.match(/\d$/u)))??[...groups.values()].find(group=>group.length>1);
assert(ids&&ids.length>1,'Expected actual distinct homograph identities');
const group=ids[0];
const corrections={};
for(const row of ids.slice(0,3))corrections[legacy(row)]={meaning:'fixture español '+row.id,meaning_va:'fixture valencià '+row.id};
const s=createLocalCorrectionStore({backend:createMemoryCorrectionBackend()});await s.initialize();
const migration=await createLegacyMigration({store:s,snapshot:{lexicon:[],generador:JSON.stringify(corrections),examinator:null},eulexisPackageBytes:bytes});
const p=migration.preview();
assert.equal(p.summary.proposed,Math.min(ids.length,3)*2);
assert.equal(p.summary.reviewRequired,0);
await migration.apply({approvedPlanHash:p.planHash,approveGeneralScope:true,rowIds:p.rows.map(r=>r.rowId)});
assert.equal((await s.list()).length,p.summary.proposed);
console.log(JSON.stringify({...report,identityRowsChecked:checked,...index.stats,fixtureCorrections:p.summary.proposed,homographTestHead:group.head,homographIds:ids.map(r=>r.id)}));
