// Optional local translation. No network translation provider, credentials or persisted output.
export const LANGUAGES=Object.freeze({sourceLanguage:'fr',targetLanguage:'es'});
export const MAX_TRANSLATION_CHARS=4000;
export const MAX_GLOSSES=60;
export function translationBatch(texts){
  if(!Array.isArray(texts)||!texts.length||texts.length>MAX_GLOSSES)throw Error('Selecciona menos glosas o un fragmento.');
  const cleaned=texts.map(text=>String(text).trim());
  if(cleaned.some(text=>!text||text.length>MAX_TRANSLATION_CHARS)||cleaned.reduce((n,t)=>n+t.length,0)>16000)
    throw Error('Selecciona un fragmento más breve.');
  return cleaned;
}
export async function translateLocal(api,texts,{signal,onProgress=()=>{},onDownload=()=>{}}={}){
  const batch=translationBatch(texts);
  if(!api||typeof api.create!=='function')throw Error('Este navegador no dispone de traducción local.');
  signal?.throwIfAborted();
  // Call create directly from the user gesture, before awaiting availability.
  const engine=await api.create({...LANGUAGES,signal,monitor(m){m.addEventListener('downloadprogress',e=>onDownload(e.loaded));}});
  try{
    const out=[];
    const memo=new Map();
    for(const text of batch){
      signal?.throwIfAborted();
      if(!memo.has(text)){
        const result=await engine.translate(text,{signal});
        if(typeof result!=='string'||!result.trim())throw Error('El traductor devolvió una respuesta vacía.');
        memo.set(text,result);
      }
      out.push(memo.get(text));onProgress(out.length,batch.length);
    }
    signal?.throwIfAborted();
    return out;
  }finally{engine.destroy?.();}
}
