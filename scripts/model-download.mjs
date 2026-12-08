import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
export function verifiedModelBytes(bytes,model){
  let raw=Buffer.from(bytes);
  if(raw.length===model.bytes&&digest(raw)===model.sha256)raw=gunzipSync(raw,{maxOutputLength:64*1024*1024});
  if(raw.length!==model.rawBytes||digest(raw)!==model.rawSha256)throw Error('Huella incorrecta: '+model.name);
  return raw;
}
export async function downloadModel(model,spec,{fetcher=fetch,localDirectory}={}){
  if(localDirectory){
    // Accept the pinned compressed original or the independently pinned raw registry file.
    for(const name of new Set([model.name,model.legacyName,model.name.replace(/\.gz$/,'')])){
      for(const path of [join(localDirectory,model.pair,name),join(localDirectory,name)]){
        try{return verifiedModelBytes(await readFile(path),model);}catch{}
      }
    }
    throw Error('No se encuentra una copia local válida de '+model.name);
  }
  const bucket='https://storage.googleapis.com/bergamot-models-sandbox/'+spec.legacyRegistryVersion+'/';
  const lfs='https://media.githubusercontent.com/media/mozilla/firefox-translations-models/';
  const path='/models/tiny/'+model.pair+'/'+model.name;
  // This is the exact URL construction used by Firefox Translations' backgroundScript.js.
  const urls=[bucket+model.pair+'/'+model.legacyName,bucket+model.legacyName,bucket+'prod/'+model.legacyName,
    lfs+spec.modelCommit+path,lfs+'main'+path];
  const errors=[];
  for(const url of urls){
    try{
      const response=await fetcher(url,{signal:AbortSignal.timeout(45000)});
      if(!response.ok)throw Error('HTTP '+response.status);
      const raw=await response.arrayBuffer();
      return verifiedModelBytes(raw,model);
    }catch(error){errors.push(new URL(url).hostname+': '+String(error.message??error));}
  }
  throw Error('No se pudo obtener '+model.name+'. '+errors.join('; '));
}
