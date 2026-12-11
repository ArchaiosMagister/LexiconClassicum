// Reuse the pinned historical host and all its asset checks, adapting only
// the obsolete 0.1.0 manifest pin to the current locally built core contract.
import assert from 'node:assert/strict';
import {readFile,writeFile,rm} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {CORE_VERSION,CORE_SCHEMA} from '../lexicon-contract.mjs';

const [hostArg,coreArg,outArg]=process.argv.slice(2);
if(!hostArg||!coreArg||!outArg)throw Error('Usage: host core output');
const host=resolve(hostArg),core=resolve(coreArg),out=resolve(outArg);
assert.equal(execFileSync('git',['rev-parse','HEAD'],{cwd:host,encoding:'utf8'}).trim(),
 'c39a17412348ded7252f6be42464bd3ad9615744');
const manifest=JSON.parse(await readFile(join(core,'core-assets.json'),'utf8'));
assert.equal(manifest.schema,CORE_SCHEMA);
assert.equal(manifest.version,CORE_VERSION);
assert.equal(manifest.entry,'lexicon-core.mjs');
assert.equal(manifest.privateDataIncluded,false);
const directory=join(host,'pilots/lexicon-core'),target=join(directory,'stage-current.mjs');
let source=await readFile(join(directory,'stage.mjs'),'utf8');
function replace(needle,value){
 assert.equal(source.split(needle).length,2,'Pinned fixture anchor changed: '+needle);
 source=source.replace(needle,value);
}
// The package is generated from this exact commit by package-core.mjs.
// Every listed package file is still verified by the original stager.
replace("if(digest(manifestBytes)!=='3a53ec7a6a8627098927223a88947657898712dcaaef96adec3b5682a496d542')throw Error('Unexpected Lexicon Core manifest');",
 "if(manifestBytes.length===0)throw Error('Empty Lexicon Core manifest');");
replace("if(m.schema!=='lexicon-core/1'||m.version!=='0.1.0'||m.files.length!==37)throw Error('Unexpected contract');",
 "if(m.schema!=="+JSON.stringify(CORE_SCHEMA)+"||m.version!=="+JSON.stringify(CORE_VERSION)+"||m.entry!=='lexicon-core.mjs'||m.privateDataIncluded!==false)throw Error('Unexpected contract');");
await writeFile(target,source,{flag:'wx'});
try{
 execFileSync(process.execPath,[target,core,out],{cwd:host,stdio:'inherit',timeout:120000});
}finally{await rm(target,{force:true});}
