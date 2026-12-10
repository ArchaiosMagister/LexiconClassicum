// Non-destructive overlay for standalone Core installations.
import {readFile,mkdir,mkdtemp,writeFile,rename,rm,access} from 'node:fs/promises';import {join,resolve,dirname} from 'node:path';import {createHash} from 'node:crypto';import {fileURLToPath} from 'node:url';
import {adaptLatinWorker} from '../latin-paradigms-adapter.mjs';
const [coreArg,outArg]=process.argv.slice(2);if(!coreArg||!outArg)throw Error('Usage: node scripts/package-paradigms.mjs /verified/core /new/overlay');
const core=resolve(coreArg),out=resolve(outArg),root=fileURLToPath(new URL('../',import.meta.url)),digest=b=>createHash('sha256').update(b).digest('hex');
if(await access(out).then(()=>true,()=>false))throw Error('Output exists');
const manifestBytes=await readFile(join(core,'core-assets.json')),m=JSON.parse(manifestBytes),pin=digest(manifestBytes);
const legacy=m.version==='0.1.0'&&pin==='3a53ec7a6a8627098927223a88947657898712dcaaef96adec3b5682a496d542';
if(m.schema!=='lexicon-core/1'||m.privateDataIncluded!==false||(!legacy&&m.version!=='0.2.0'))throw Error('Wrong Core');
for(const f of m.files){const b=await readFile(join(core,f.path));if(b.length!==f.bytes||digest(b)!==f.sha256)throw Error('Core integrity: '+f.path);}
await mkdir(dirname(out),{recursive:true});const tmp=await mkdtemp(join(dirname(out),'.paradigms-'));
try{
 const paths=['greek-paradigms.mjs','greek-paradigms-worker.mjs','lexicon-paradigms.mjs','latin-paradigms-adapter.mjs','docs/lexicon-paradigms.md','scripts/package-paradigms.mjs','scripts/audit-greek-paradigms.mjs','scripts/audit-latin-paradigms.mjs'];
 const files=[];
 for(const path of [...paths,'latin-paradigms-worker.js']){const b=path==='latin-paradigms-worker.js'?Buffer.from(adaptLatinWorker(await readFile(join(core,'morph-worker.js'),'utf8'))):await readFile(join(root,path));if(await access(join(core,path)).then(()=>true,()=>false))throw Error('Overlay would overwrite Core: '+path);await mkdir(dirname(join(tmp,path)),{recursive:true});await writeFile(join(tmp,path),b);files.push({path,bytes:b.length,sha256:digest(b)});}
 const metadata={schema:'lexicon-paradigms/1',version:'0.1.0',requiresCoreManifestSha256:pin,shell:['lexicon-paradigms.mjs','greek-paradigms.mjs','greek-paradigms-worker.mjs','latin-paradigms-worker.js','paradigms-assets.json'],files,privateDataIncluded:false};
 await writeFile(join(tmp,'paradigms-assets.json'),JSON.stringify(metadata,null,2)+'\n');await rename(tmp,out);console.log(JSON.stringify(metadata,null,2));
}catch(e){await rm(tmp,{recursive:true,force:true});throw e;}
