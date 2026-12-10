// Only the verified morphology package is needed. The report is aggregate.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {prepareEulexisData} from '../eulexis-data.mjs';
import {inventory} from '../greek-paradigm-audit.mjs';
import {EULEXIS_SOURCE,EULEXIS_PACK_PIN} from '../eulexis-pack-pin.mjs';
const data=await prepareEulexisData(await readFile(process.argv[2]??'.lexicon-local/eulexis-local.json'));
const stats=inventory(data.files);
assert.equal(stats.lemmaIds,98518);assert.equal(stats.formShards,128);assert.equal(stats.sourceTagUnknown,0);
console.log(JSON.stringify({sourceCommit:EULEXIS_SOURCE,packageSha256:EULEXIS_PACK_PIN.sha256,...stats,warning:'Morphological table evidence only. Six slots on one engine identity are not a Bailly paradigm; no candidate promoted.'},null,2));
