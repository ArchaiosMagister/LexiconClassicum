// Prepare the optional PDF viewer from a pinned, integrity-checked npm release.
import {readFile,writeFile,mkdir,mkdtemp,readdir,rm} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {publishAssets} from './publish-assets.mjs';
import {PDFJS_VERSION as version,validatePdfManifest} from '../pdf-runtime.mjs';
const integrity='sha512-/P6M4SXw+70waMVLUM7rdRtvo+dEzqE1t6W/zQNvBETo2MaRa5rrvCcAYdfWGiUzadTgM0lJmRApUrW0d9zgKg==';
const out=resolve(process.argv[2]??'build/pdfjs');
const temp=await mkdtemp(join(tmpdir(),'gaffiot-pdfjs-')),staging=join(temp,'assets');
try{
  const result=JSON.parse(execFileSync('npm',['pack','pdfjs-dist@'+version,'--json','--ignore-scripts','--pack-destination',temp],{encoding:'utf8',timeout:120000}));
  if(result.length!==1||result[0].name!=='pdfjs-dist'||result[0].version!==version)throw Error('Paquete PDF.js inesperado.');
  const archive=join(temp,result[0].filename);
  if('sha512-'+createHash('sha512').update(await readFile(archive)).digest('base64')!==integrity)throw Error('Huella npm PDF.js incorrecta.');
  execFileSync('tar',['-xzf',archive,'-C',temp],{timeout:60000});
  const pkg=join(temp,'package');await mkdir(staging);
  const entries=[];
  async function add(src,path){
    const bytes=await readFile(src);
    await writeFile(join(staging,path),bytes);
    entries.push({path,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
  }
  for(const name of ['pdf.mjs','pdf.worker.mjs'])await add(join(pkg,'legacy','build',name),name);
  await add(join(pkg,'LICENSE'),'LICENSE');
  for(const dir of ['cmaps','standard_fonts','wasm','iccs']){
    let files;
    try{files=await readdir(join(pkg,dir),{withFileTypes:true});}catch(error){if(error.code==='ENOENT')continue;throw error;}
    await mkdir(join(staging,dir));
    for(const file of files.filter(x=>x.isFile()).sort((a,b)=>a.name.localeCompare(b.name)))await add(join(pkg,dir,file.name),dir+'/'+file.name);
  }
  await writeFile(join(staging,'assets.json'),JSON.stringify(validatePdfManifest({version,entries}),null,2));
  await publishAssets(staging,out);
  console.log('Prepared PDF.js '+version+'; '+entries.length+' verified resources; '+entries.reduce((n,e)=>n+e.bytes,0)+' bytes.');
}finally{await rm(temp,{recursive:true,force:true});}
