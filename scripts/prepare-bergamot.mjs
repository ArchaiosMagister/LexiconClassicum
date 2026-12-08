// Optional experiment: produces locally packaged translation assets, no dictionary data.
import {readFile,writeFile,mkdir,mkdtemp,rm,cp} from 'node:fs/promises';
import {resolve,join,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
const spec=JSON.parse(await readFile(new URL('../experimental/bergamot-models.json',import.meta.url),'utf8'));
const hash=b=>createHash('sha256').update(b).digest('hex');
const out=resolve(process.argv[2]??'build/bergamot');
const temp=await mkdtemp(join(tmpdir(),'magistergaffiot-bergamot-'));
const staging=join(temp,'assets');
const engineFiles=['translator.js','worker/translator-worker.js','worker/bergamot-translator-worker.js','worker/bergamot-translator-worker.wasm'];
try{
  await mkdir(staging,{recursive:true});
  // npm verifies the tarball against the registry integrity. Explicit exact version;
  // no dependency lifecycle scripts or arbitrary package execution.
  const result=JSON.parse(execFileSync('npm',['pack',spec.packageName+'@'+spec.packageVersion,'--json','--ignore-scripts','--pack-destination',temp],{encoding:'utf8',timeout:120000}));
  if(result.length!==1||result[0].name!==spec.packageName||result[0].version!==spec.packageVersion)throw Error('Paquete inesperado.');
  const archive=join(temp,result[0].filename);
  const integrity='sha512-'+createHash('sha512').update(await readFile(archive)).digest('base64');
  if(integrity!==spec.packageIntegrity)throw Error('La huella del paquete npm no coincide.');
  execFileSync('tar',['-xzf',archive,'-C',temp,...engineFiles.map(p=>'package/'+p)],{timeout:30000});
  const entries=[];
  for(const path of engineFiles){
    const target=join(staging,path);await mkdir(dirname(target),{recursive:true});
    const bytes=await readFile(join(temp,'package',path));
    if(!bytes.length)throw Error('Recurso del motor vacío: '+path);
    if(path.endsWith('.wasm')&&bytes.subarray(0,4).toString('hex')!=='0061736d')throw Error('WASM inválido.');
    await writeFile(target,bytes);entries.push({path,bytes:bytes.length,sha256:hash(bytes)});
  }
  const registry={};
  for(const model of spec.models){
    const url='https://media.githubusercontent.com/media/mozilla/firefox-translations-models/'+spec.modelCommit+'/models/tiny/'+model.pair+'/'+model.name;
    const response=await fetch(url,{signal:AbortSignal.timeout(120000)});
    if(!response.ok)throw Error('HTTP '+response.status+' descargando '+model.name);
    const compressed=Buffer.from(await response.arrayBuffer());
    if(compressed.length!==model.bytes||hash(compressed)!==model.sha256)throw Error('Huella incorrecta: '+model.name);
    const bytes=gunzipSync(compressed,{maxOutputLength:64*1024*1024});
    const path='models/'+model.name.replace(/\.gz$/,'');
    await mkdir(dirname(join(staging,path)),{recursive:true});
    await writeFile(join(staging,path),bytes);
    const sha256=hash(bytes);
    entries.push({path,bytes:bytes.length,sha256});
    registry[model.pair]??={};
    registry[model.pair][model.part]={name:path,size:bytes.length,expectedSha256Hash:sha256};
  }
  const registryBytes=Buffer.from(JSON.stringify(registry,null,2));
  await writeFile(join(staging,'registry.json'),registryBytes);
  entries.push({path:'registry.json',bytes:registryBytes.length,sha256:hash(registryBytes)});
  await writeFile(join(staging,'assets.json'),JSON.stringify({version:spec.packageVersion,pivot:'en',modelCommit:spec.modelCommit,entries},null,2));
  const license=await readFile(new URL('../experimental/BERGAMOT-NOTICE.md',import.meta.url));
  await writeFile(join(staging,'NOTICE.md'),license);
  await mkdir(dirname(out),{recursive:true});
  // Refuse to overwrite an existing output, including incomplete earlier builds.
  await mkdir(out);
  try{await cp(staging,out,{recursive:true,force:false,errorOnExist:true});}catch(error){await rm(out,{recursive:true,force:true});throw error;}
  console.log('Prepared '+entries.length+' verified resources in '+out+'; model bytes: '+entries.filter(e=>e.path.startsWith('models/')).reduce((n,e)=>n+e.bytes,0));
}finally{await rm(temp,{recursive:true,force:true});}
