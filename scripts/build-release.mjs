// Construct a static site from an explicit allowlist. No source dictionaries or PDFs.
import {readFile,mkdir,copyFile,chmod} from 'node:fs/promises';
import {resolve,join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {copyCollatinus} from './collatinus-assets.mjs';
const root=fileURLToPath(new URL('..',import.meta.url));
const out=resolve(process.argv[2]??'site');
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
await chmod(join(out,launcher),0o755);
await mkdir(join(out,'build'));
for(const [script,dir] of [['prepare-bergamot.mjs','bergamot'],['prepare-pdfjs.mjs','pdfjs']]){
  execFileSync(process.execPath,[join(root,'scripts',script),join(out,'build',dir)],{cwd:root,stdio:'inherit',timeout:600000});
}
console.log('Static release prepared in '+out+' with optional verified engines.');
