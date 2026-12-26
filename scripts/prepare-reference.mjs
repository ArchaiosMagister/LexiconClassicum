// The web edition ships the dictionaries separately from the portable code package.
import {mkdir,readFile,writeFile,copyFile,mkdtemp,rm} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {gzipSync,gunzipSync} from 'node:zlib';
import {setTimeout as delay} from 'node:timers/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {BAILLY_PIN} from '../bailly-install.mjs';
import {EULEXIS_PACK_PIN} from '../eulexis-pack-pin.mjs';
import {SOURCE} from '../core.mjs';
import {latinFormIndex} from './latin-form-index.mjs';
import {greekCitations} from './greek-citations.mjs';
import {supportPins,supportRevision,logeionFiles,logeionRevision} from '../reference-assets.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const upstream='https://raw.githubusercontent.com/ArchaiosMagister/ThesaurusScriptorumLatinorum/'+supportRevision+'/lexicon-backup/lexicon-f04/engine/';
const licenses=join(root,'integraciones/c32/scrinium/lexicon-backup/licenses');
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
async function acquire(local,url,hash){
  let bytes=await readFile(local).catch(error=>{if(error.code!=='ENOENT')throw error;});
  if(!bytes){
    for(let attempt=1;attempt<=3;attempt++){
      try{
        const res=await fetch(url,{signal:AbortSignal.timeout(120000)});
        if(!res.ok)throw Error(url+' · HTTP '+res.status);
        bytes=Buffer.from(await res.arrayBuffer());
        break;
      }catch(error){
        if(attempt===3||/HTTP 4(?!29)/u.test(error.message))throw error;
        await delay(attempt*2000);
      }
    }
  }
  if(digest(bytes)!==hash)throw Error('Revisión inesperada de '+url+'. Comprueba la edición antes de actualizar la huella.');
  return bytes;
}
export async function prepareReference(out,{companion=false}={}){
  const local=process.env.LEXICON_RESOURCE_DIR||join(root,'.lexicon-local');
  const engine=process.env.SCRINIUM_ENGINE||join(local,'scrinium');
  await mkdir(out,{recursive:true});
  const eulexis=await acquire(join(companion||local,'eulexis-local.json'),upstream+'private/eulexis-local.json',EULEXIS_PACK_PIN.sha256);
  const citations=Buffer.from(JSON.stringify(greekCitations(JSON.parse(eulexis).files)));
  if(digest(citations)!==supportPins['grc-citations'])throw Error('Índice de enunciados griegos no reproducible.');
  await writeFile(join(out,'grc-citations.json.gz'),gzipSync(citations));
  if(!companion){
    const gaffiot=await acquire(join(local,'gaffiot.json'),SOURCE.url,SOURCE.sha256);
    const archive=await acquire(join(local,'bailly.zip'),'https://chaerephon.e-monsite.com/medias/files/bailly.zip',BAILLY_PIN.archiveSha256).catch(error=>{
      if(!/HTTP (403|429|5\d\d)|Revisión inesperada|fetch failed|timeout/iu.test(error.message))throw error;
      console.warn('Origen de Bailly no disponible. Verificando la edición publicada.');
      return null;
    });
    const tmp=await mkdtemp(join(out,'.stardict-'));
    try{
      let bailly,license;
      const licenseHash='774dfdc6224f6f8f5c2281c9d6f22a5662e5348dd2c783c00507cc1d6db9957b';
      if(!archive){
        const base='https://archaiosmagister.github.io/LexiconClassicum/build/reference/';
        const res=await fetch(base+'bailly.json.gz',{signal:AbortSignal.timeout(120000)});
        if(!res.ok)throw Error('Copia de Bailly no disponible · HTTP '+res.status);
        bailly=gunzipSync(Buffer.from(await res.arrayBuffer()),{maxOutputLength:BAILLY_PIN.bytes});
        license=await acquire(join(tmp,'Bailly-LICENCE.txt'),base+'Bailly-LICENCE.txt',licenseHash);
      }else{
        await writeFile(join(tmp,'bailly.zip'),archive);
        // Lossless format conversion. Every index and article is reconstructed and checked.
        execFileSync('python3',[join(root,'scripts/convert-bailly.py'),join(tmp,'bailly.zip'),join(tmp,'bailly.json')]);
        bailly=await readFile(join(tmp,'bailly.json'));
        license=execFileSync('unzip',['-p',join(tmp,'bailly.zip'),'*LICENCE.txt']);
      }
      if(digest(license)!==licenseHash)throw Error('Licencia de Bailly no verificada.');
      if(digest(bailly)!==BAILLY_PIN.sha256)throw Error('Conversión de Bailly distinta de la verificada.');
      for(const [name,bytes] of Object.entries({gaffiot,bailly,'eulexis-local':eulexis})){
        await writeFile(join(out,name+'.json.gz'),gzipSync(bytes));
      }
      await writeFile(join(out,'Bailly-LICENCE.txt'),license);
    }finally{await rm(tmp,{recursive:true,force:true});}
  }
  const generated=new Set();
  await latinFormIndex(root,async(name,bytes)=>{
    if(digest(bytes)!==supportPins[name])throw Error('Índice latino no reproducible · '+name);
    generated.add(name);
    await writeFile(join(out,name+'.json.gz'),gzipSync(bytes));
  });
  for(const [name,hash] of Object.entries(supportPins)){
    if(name.startsWith('la-forms-')){
      if(!generated.has(name))throw Error('Falta el índice '+name);
      continue;
    }
    if(name==='grc-citations')continue;
    if(logeionFiles[name]){
      const file=logeionFiles[name];
      const bytes=await acquire(join(local,file),'https://raw.githubusercontent.com/helmadik/shortdefs/'+logeionRevision+'/'+file,hash);
      await writeFile(join(out,name+'.txt.gz'),gzipSync(bytes));
      continue;
    }
    const file=name+'.json',path=(name==='collatinus-school-glosses'?'lexicon-core/':'')+file;
    await writeFile(join(out,file),await acquire(join(engine,path),upstream+path,hash));
  }
  for(const file of ['Lexicon.txt','glaux-12.csv','GPL-3.0.txt'])await copyFile(join(licenses,file),join(out,file));
  console.log('Diccionarios e índices verificados en '+out);
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)
  await prepareReference(resolve(process.argv[2]??'build/reference'));
