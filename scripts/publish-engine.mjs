import {createHash} from 'node:crypto';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {join,dirname,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {RUNTIME} from './package-core.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
export async function publishEngine(out){
  const files=new Map(),hash=createHash('sha256');
  const shell=await readFile(join(root,'sw.js'),'utf8');
  const names=new Set([...RUNTIME,'school-engine.mjs','rank-order.mjs','rank-consensus.mjs','rank-reader.mjs','vocative-guard.mjs','rank-features.mjs','rank-la.mjs','rank-grc.mjs','school-context.mjs','probability.mjs','special-cases.mjs','special-weights.mjs','proiel-counts.mjs','context-counts.mjs','participle-counts.mjs','finite-counts.mjs','distance.mjs','clauses.mjs','dependencies.mjs','dependency-features.mjs','dependency-model.mjs','link-priors.mjs','link-extension.mjs','link-context.mjs','school-units.mjs','school-pau.mjs','school-recognizer.mjs','school-course.mjs',...[...shell.matchAll(/'\.\/([\w./-]+\.m?js)'/gu)].map(m=>m[1])]);
  for(const name of [...names].sort()){
    if(name.includes('..'))throw Error('Ruta del motor no válida');
    let source=await readFile(join(root,name),'utf8');
    // Keep a single set of large data files at the root of the PWA.
    if(name==='reference-assets.mjs')source=source.replace("'./build/reference/'","'../../build/reference/'");
    if(name.endsWith('worker.js'))source=source.replace("'./vendor/collatinus/'","'../../vendor/collatinus/'");
    if(name==='vocabulary-worker.mjs')source=source.replace("new URL('.',import.meta.url).pathname","new URL('../../',import.meta.url).pathname");
    hash.update(name+'\0'+source+'\0');
    files.set(name,source);
  }
  const revision=hash.digest('hex');
  for(const [name,source] of files){
    const file=join(out,'engine-v1',revision,name);
    await mkdir(dirname(file),{recursive:true});
    await writeFile(file,source);
  }
  await writeFile(join(out,'client-v1.mjs'),await readFile(join(root,'integraciones/v1/cliente.mjs')));
  await writeFile(join(out,'engine-v1.json'),JSON.stringify({schema:'lexicon-school/1',revision})+'\n');
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)await publishEngine(resolve(process.argv[2]));
