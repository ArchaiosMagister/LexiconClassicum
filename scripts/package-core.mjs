// Produce a portable, self-contained code distribution. No dictionaries or private data.
import {mkdir,mkdtemp,readFile,writeFile,copyFile,rename,rm,stat} from 'node:fs/promises';
import {resolve,dirname,join,basename} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {copyCollatinus,COLL_PINNED} from './collatinus-assets.mjs';
import {CORE_VERSION,CORE_SCHEMA} from '../lexicon-contract.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
export const RUNTIME=Object.freeze([
 'lexicon-core.mjs','lexicon-contract.mjs','lexicon-greek-tags.mjs','lexicon-compounds.mjs','lexicon-entry-evidence.mjs','lexicon-storage.mjs',
 'morph-worker.js','eulexis-worker.mjs','dictionary-worker.mjs','bailly-worker.mjs',
 'core.mjs','reading-tools.mjs','translation.mjs','page-index.mjs','lexicon-normalizers.mjs','latin-family-candidates.mjs',
 'bailly-install.mjs','bailly-store.mjs','bailly-editorial.mjs','bailly-candidates.mjs',
 'eulexis-data.mjs','eulexis-pack-pin.mjs','vendor/eulexis/greek.js','vendor/eulexis/greek-tagged.js'
]);
export const AUXILIARY=Object.freeze(['vendor/eulexis/GPL-3.txt','vendor/eulexis/PROVENANCE.md','vendor/eulexis/source-manifest.json','vendor/eulexis/worker.js','scripts/prepare-eulexis.mjs','scripts/pack-eulexis.mjs','docs/lexicon-core.md']);
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
export async function packCore(output){
 const out=resolve(output);
 if(basename(out)!=='lexicon-core')throw Error('Use a destination directory named lexicon-core');
 try{await stat(out);throw Error('Destination exists: '+out);}catch(e){if(e.code!=='ENOENT')throw e;}
 await mkdir(dirname(out),{recursive:true});
 const tmp=await mkdtemp(join(dirname(out),'.core-stage-'));
 try{
   for(const path of [...RUNTIME,...AUXILIARY]){
     const bytes=await readFile(join(root,path));
     if(path==='vendor/eulexis/greek.js'){
       const source=JSON.parse(await readFile(join(root,'vendor/eulexis/source-manifest.json'),'utf8')).files.find(f=>f.path==='greek.js');
       assert.equal(bytes.length,source.size);
       assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),source.gitSha);
     }
     if(path==='vendor/eulexis/greek-tagged.js'){
       const original=await readFile(join(root,'vendor/eulexis/greek.js'),'utf8');
       const needle="g.formes.push({ forme: fu, exact, morpho: mm.morpho, dial: mm.dial });";
       assert.equal(original.split(needle).length,2);
       assert.equal(bytes.toString('utf8'),"/* Lexicon Core adaptation: preserve raw Eulexis morphology tag and ID. GPL v3; upstream attribution below. */\n"+original.replace(needle,"g.formes.push({ forme: fu, exact, morpho: mm.morpho, dial: mm.dial, tagId: m, tag: this.morphs[m] || '' });"));
     }
     await mkdir(dirname(join(tmp,path)),{recursive:true});await writeFile(join(tmp,path),bytes);
   }
   await copyCollatinus(root,tmp);
   const names=[...RUNTIME,...AUXILIARY,...COLL_PINNED.map(([p])=>'vendor/collatinus/'+p)].sort();
   const files=[];
   for(const path of names){const bytes=await readFile(join(tmp,path));files.push({path,bytes:bytes.length,sha256:hash(bytes)});}
   const manifest={schema:CORE_SCHEMA,version:CORE_VERSION,entry:'lexicon-core.mjs',shell:[...RUNTIME,'core-assets.json'].sort(),files,privateDataIncluded:false};
   await writeFile(join(tmp,'core-assets.json'),JSON.stringify(manifest,null,2)+'\n');
   await rename(tmp,out);
   return {output:out,version:CORE_VERSION,files:files.length+1,bytes:files.reduce((n,f)=>n+f.bytes,0),shell:manifest.shell.length,privateDataIncluded:false};
 }catch(error){await rm(tmp,{recursive:true,force:true});throw error;}
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)console.log(JSON.stringify(await packCore(process.argv[2]??'build/lexicon-core'),null,2));
