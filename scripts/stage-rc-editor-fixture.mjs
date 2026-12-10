// Adapt only the staging fixture, never the source repo or the real editor.
import {readFile,writeFile,rm} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {LEXICON_VERSION,LEXICON_SCHEMA} from '../lexicon-classicum.mjs';
import assert from 'node:assert/strict';
const [hostArg,siteArg,coreArg,outArg]=process.argv.slice(2);
if(!hostArg||!siteArg||!coreArg||!outArg)throw Error('Usage: host fixture site core output');
const host=resolve(hostArg),site=resolve(siteArg),core=resolve(coreArg),out=resolve(outArg);
assert.equal(execFileSync('git',['rev-parse','HEAD'],{cwd:host,encoding:'utf8'}).trim(),'3835dbc755ce3688483caa8b4039fbfa3d351641');
const manifest=JSON.parse(await readFile(join(core,'core-assets.json'),'utf8'));
assert.equal(manifest.version,LEXICON_VERSION);assert.equal(manifest.schema,LEXICON_SCHEMA);
assert.equal(manifest.privateDataIncluded,false);
assert.equal(manifest.entry,'lexicon-classicum.mjs');
for(const f of ['lexicon-core.mjs','lexicon-paradigms.mjs','latin-paradigms-worker.js','greek-paradigms-worker.mjs','portable-analysis.mjs','portable-glosses.mjs'])assert(manifest.shell.includes(f),f);
const path=join(host,'pilots/lexicon-core'),target=join(path,'stage-rc-editor.mjs');
let source=await readFile(join(path,'stage-editor.mjs'),'utf8');
function replace(needle,value){
  assert.equal(source.split(needle).length,2,'Pinned fixture anchor changed: '+needle);
  source=source.replace(needle,value);
}
// Original stager retains all host-file pins and checks every package hash.
replace("if(digest(manifestBytes)!=='3a53ec7a6a8627098927223a88947657898712dcaaef96adec3b5682a496d542'||m.version!=='0.1.0'||m.files.length!==37)throw Error('Unexpected Core manifest');",
 "if(m.schema!=="+JSON.stringify(LEXICON_SCHEMA)+"||m.version!=="+JSON.stringify(LEXICON_VERSION)+"||m.privateDataIncluded!==false)throw Error('Unexpected complete Lexicon manifest');");
// Combined distribution already contains the paradigm add-on. Keep the
// existing read-only paradigm panel but do not copy any overlay or fake manifest.
replace("let addon=null,addonBytes=null;","let addon={files:[],shell:[]},addonBytes=null;");
replace("await writeFile(join(tmp,'lexicon-core/paradigms-assets.json'),addonBytes,{flag:'wx'});","if(addonBytes)await writeFile(join(tmp,'lexicon-core/paradigms-assets.json'),addonBytes,{flag:'wx'});");
await writeFile(target,source,{flag:'wx'});
try{
  execFileSync(process.execPath,[target,site,core,out],{cwd:host,stdio:'inherit',timeout:120000});
}finally{await rm(target,{force:true});}
