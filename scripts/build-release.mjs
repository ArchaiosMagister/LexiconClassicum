// Construct a static site from an explicit allowlist. No source dictionaries or PDFs.
import {readFile,mkdir,copyFile} from 'node:fs/promises';
import {resolve,join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const root=fileURLToPath(new URL('..',import.meta.url));
const out=resolve(process.argv[2]??'site');
const shell=await readFile(join(root,'sw.js'),'utf8');
const list=shell.match(/const SHELL=(\[[^\]]+\])/);
if(!list)throw Error('No shell allowlist found');
const paths=[...list[1].matchAll(/'\.\/([^']+)'/g)].map(m=>m[1]).filter(Boolean);
const allowed=/^(?:[a-zA-Z0-9._-]+|fonts\/[a-zA-Z0-9._-]+)$/;
if(!paths.includes('index.html')||!paths.includes('app.mjs')||paths.some(p=>!allowed.test(p)||p.includes('..')))throw Error('Unsafe or incomplete shell list');
await mkdir(out);
for(const path of [...new Set([...paths,'sw.js'])]){
  await mkdir(dirname(join(out,path)),{recursive:true});
  await copyFile(join(root,path),join(out,path));
}
const morphManifest=JSON.parse(await readFile(join(root,'morph-assets/manifest.json'),'utf8'));
await mkdir(join(out,'morph-assets'));
const names=['datos.js','incluidos.js','shim.js','motor.js'];
if(JSON.stringify(morphManifest.files.map(f=>f.name))!==JSON.stringify(names))throw Error('Unexpected morphology manifest');
for(const {name,bytes:expectedBytes,gitBlobSha1} of morphManifest.files){
  const source=join(root,'morph-assets',name),bytes=await readFile(source);
  const sha=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
  if(bytes.length!==expectedBytes||sha!==gitBlobSha1)throw Error('Invalid morphology asset: '+name);
  await copyFile(source,join(out,'morph-assets',name));
}
await copyFile(join(root,'morph-assets/manifest.json'),join(out,'morph-assets/manifest.json'));
await copyFile(join(root,'morph-assets/PROVENANCE.md'),join(out,'morph-assets/PROVENANCE.md'));
await mkdir(join(out,'build'));
for(const [script,dir] of [['prepare-bergamot.mjs','bergamot'],['prepare-pdfjs.mjs','pdfjs']]){
  execFileSync(process.execPath,[join(root,'scripts',script),join(out,'build',dir)],{cwd:root,stdio:'inherit',timeout:600000});
}
console.log('Static release prepared in '+out+' with optional verified engines.');
