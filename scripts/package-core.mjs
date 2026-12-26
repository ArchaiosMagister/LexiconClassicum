// Produce a portable, self-contained code distribution. No dictionaries or private data.
import {mkdir,mkdtemp,readFile,writeFile,copyFile,rename,rm,stat} from 'node:fs/promises';
import {resolve,dirname,join,basename} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {copyCollatinus,COLL_PINNED} from './collatinus-assets.mjs';
import {CORE_VERSION,CORE_SCHEMA} from '../lexicon-contract.mjs';
import {LEXICON_VERSION,LEXICON_SCHEMA} from '../lexicon-classicum.mjs';
import {schoolGlossCatalogue} from './collatinus-gloss-catalogue.mjs';
import {adaptLatinWorker} from '../latin-paradigms-adapter.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
export const RUNTIME=Object.freeze([
 'lexicon-core.mjs','lexicon-contract.mjs','lexicon-greek-tags.mjs','lexicon-compounds.mjs','lexicon-compounds-rho.mjs','lexicon-entry-evidence.mjs','lexicon-storage.mjs',
 'morph-worker.js','collatinus-gloss.js','eulexis-worker.mjs','dictionary-worker.mjs','bailly-worker.mjs',
 'dictionary-pins.mjs','core.mjs','reading-tools.mjs','translation.mjs','page-index.mjs','lexicon-normalizers.mjs','latin-family-candidates.mjs','latin-enunciation.mjs',
 'bailly-install.mjs','bailly-store.mjs','bailly-editorial.mjs','bailly-candidates.mjs','bailly-meanings.mjs',
 'eulexis-data.mjs','eulexis-pack-pin.mjs','vendor/eulexis/greek.js','vendor/eulexis/greek-tagged.js'
]);
export const AUXILIARY=Object.freeze(['vendor/eulexis/GPL-3.txt','vendor/eulexis/PROVENANCE.md','vendor/eulexis/source-manifest.json','vendor/eulexis/worker.js','scripts/prepare-eulexis.mjs','scripts/pack-eulexis.mjs','docs/lexicon-core.md']);
const COMPLETE_RUNTIME=['portable-identity.mjs','portable-greek-citation.mjs','portable-analysis.mjs','portable-glosses.mjs','online-translation.mjs','bergamot.mjs','lexicon-classicum.mjs','lexicon-paradigms.mjs','latin-paradigms-worker.js','greek-paradigms.mjs','greek-paradigms-worker.mjs',
 'morpheus-pack.mjs','morpheus-reader.mjs','morpheus-store.mjs','morpheus-worker.mjs'];
const COMPLETE_DOCS=['experimental/BERGAMOT-NOTICE.md','experimental/BERGAMOT-LICENSE.txt','docs/consumer-compatibility.md','docs/lexicon-classicum.md','docs/lexicon-paradigms.md','docs/morpheus-local.md',
 'vendor/morpheus/Alpheios-UPSTREAM-LICENSE','vendor/morpheus/libmorpheus-data-LICENSE','vendor/morpheus/libmorpheus-data-NOTICE','vendor/morpheus/MORPHEUS-DATA.json'];
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
export async function packCore(output,{complete=false}={}){
 const out=resolve(output);
 if(basename(out)!=='lexicon-core')throw Error('Use a destination directory named lexicon-core');
 try{await stat(out);throw Error('Destination exists: '+out);}catch(e){if(e.code!=='ENOENT')throw e;}
 await mkdir(dirname(out),{recursive:true});
 const tmp=await mkdtemp(join(dirname(out),'.core-stage-'));
 try{
   const runtime=[...RUNTIME,...(complete?COMPLETE_RUNTIME:[])],auxiliary=[...AUXILIARY,...(complete?COMPLETE_DOCS:[])];
   for(const path of [...runtime,...auxiliary]){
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
     if(path==='latin-paradigms-worker.js')assert.equal(bytes.toString('utf8'),adaptLatinWorker(await readFile(join(root,'morph-worker.js'),'utf8')));
     await mkdir(dirname(join(tmp,path)),{recursive:true});await writeFile(join(tmp,path),bytes);
   }
   await copyCollatinus(root,tmp);
   const catalogue='collatinus-school-glosses.json';
   if(complete){
     await writeFile(join(tmp,catalogue),await schoolGlossCatalogue(root));
     runtime.push(catalogue);
   }
   const names=[...runtime,...auxiliary,...COLL_PINNED.map(([p])=>'vendor/collatinus/'+p)].sort();
   const files=[];
   for(const path of names){const bytes=await readFile(join(tmp,path));files.push({path,bytes:bytes.length,sha256:hash(bytes)});}
   const manifest={schema:complete?LEXICON_SCHEMA:CORE_SCHEMA,version:complete?LEXICON_VERSION:CORE_VERSION,
     entry:complete?'lexicon-classicum.mjs':'lexicon-core.mjs',shell:[...runtime,'core-assets.json'].sort(),files,privateDataIncluded:false};
   await writeFile(join(tmp,'core-assets.json'),JSON.stringify(manifest,null,2)+'\n');
   await rename(tmp,out);
   return {output:out,version:manifest.version,files:files.length+1,bytes:files.reduce((n,f)=>n+f.bytes,0),shell:manifest.shell.length,privateDataIncluded:false};
 }catch(error){await rm(tmp,{recursive:true,force:true});throw error;}
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const args=process.argv.slice(2),complete=args.includes('--complete');
 console.log(JSON.stringify(await packCore(args.find(arg=>arg!=='--complete')??'build/lexicon-core',{complete}),null,2));
}
