// Construct a static site from an explicit allowlist. Keep code and lexical resources separate.
import {access,readFile,writeFile,mkdir,mkdtemp,copyFile,chmod,rename,rm} from 'node:fs/promises';
import {resolve,join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {publishEngine} from './publish-engine.mjs';
import {SOURCE,BAILLY_PIN} from '../dictionary-pins.mjs';
import {prepareReference} from './prepare-reference.mjs';
import {copyCollatinus} from './collatinus-assets.mjs';
const root=fileURLToPath(new URL('..',import.meta.url));
const out=resolve(process.argv[2]??'site');
const localInput=process.argv[3]==='--local-resources'?resolve(process.argv[4]??join(root,'.lexicon-local')):null;
const localFiles=['gaffiot.json','bailly.json','eulexis-local.json'];
const companion=out+'.resources';
if(localInput){
  if(await access(companion).then(()=>true,()=>false))throw Error('Local resource folder already exists: '+companion);
  await Promise.all(localFiles.map(name=>access(join(localInput,name))));
}
const shell=await readFile(join(root,'sw.js'),'utf8');
const list=shell.match(/const SHELL=(\[[^\]]+\])/);
if(!list)throw Error('No shell allowlist found');
const paths=[...list[1].matchAll(/'\.\/([^']+)'/g)].map(m=>m[1]).filter(Boolean);
const allowed=/^(?:[a-zA-Z0-9._-]+|fonts\/[a-zA-Z0-9._-]+|vendor\/eulexis\/(?:greek(?:-tagged)?\.js|GPL-3\.txt|PROVENANCE\.md)|vendor\/morpheus\/(?:Alpheios-UPSTREAM-LICENSE|libmorpheus-data-LICENSE|libmorpheus-data-NOTICE|MORPHEUS-DATA\.json))$/;
if(!paths.includes('index.html')||!paths.includes('app.mjs')||paths.some(p=>!allowed.test(p)||p.includes('..')))throw Error('Unsafe or incomplete shell list');
await mkdir(out);
for(const path of [...new Set([...paths,'sw.js'])]){
  await mkdir(dirname(join(out,path)),{recursive:true});
  await copyFile(join(root,path),join(out,path));
}
await copyCollatinus(root,out);
const launcher='Abrir Lexicon Classicum.command';
await copyFile(join(root,'scripts',launcher),join(out,launcher));
await copyFile(join(root,'scripts','serve-local.py'),join(out,'serve-local.py'));
await copyFile(join(root,'scripts','local-start.html'),join(out,'inicio.html'));
await chmod(join(out,launcher),0o755);
await mkdir(join(out,'build'));
await prepareReference(join(out,'build','reference'),{companion:localInput});
if(!localInput){
  await publishEngine(out);
  await writeFile(join(out,'dictionaries.json'),JSON.stringify({la:SOURCE.sha,grc:BAILLY_PIN.sha256}));
}
const html=await readFile(join(out,'index.html'),'utf8');
await writeFile(join(out,'index.html'),html.replace('<html ', '<html data-reference="'+(localInput?'companion':'bundled')+'" '));
for(const [script,dir] of [['prepare-bergamot.mjs','bergamot'],['prepare-pdfjs.mjs','pdfjs']]){
  execFileSync(process.execPath,[join(root,'scripts',script),join(out,'build',dir)],{cwd:root,stdio:'inherit',timeout:600000});
}
if(localInput){
  const stage=await mkdtemp(companion+'-');
  try{
    for(const name of localFiles)await copyFile(join(localInput,name),join(stage,name));
    await rename(stage,companion);
  }finally{await rm(stage,{recursive:true,force:true});}
}
console.log('Static release prepared in '+out+' with optional verified engines.');
