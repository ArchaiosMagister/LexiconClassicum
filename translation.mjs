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
export async function translateLocal(api,texts,{signal,targetLanguage='es',onProgress=()=>{},onDownload=()=>{}}={}){
  const batch=translationBatch(texts);
  if(!api||typeof api.create!=='function')throw Error('Este navegador no dispone de traducción local.');
  signal?.throwIfAborted();
  // Call create directly from the user gesture, before awaiting availability.
  const engine=await api.create({...LANGUAGES,targetLanguage,signal,monitor(m){m.addEventListener('downloadprogress',e=>onDownload(e.loaded));}});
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

// Plain top-level dictionary text is a candidate, not an asserted translation
// alignment. Explicit Latin, Greek, and reference commands are never included.
export function candidateFrenchText(value){
  const text=String(value??'').trim();
  if(!text||text.length>MAX_TRANSLATION_CHARS||text.includes('\\')||/[\p{Script=Greek}]/u.test(text))return null;
  const words=text.match(/\p{L}+/gu)??[];
  if(!words.some(w=>w.length>=3))return null;
  const grammar=new Set(['adj','adv','conj','prep','pré','pron','nom','gen','gén','dat','acc','abl','voc','plur','sing','part','inf','pass','act','fig','abs','intr','trans','subst','cf','etc','de','du','des','par','en','et','ou','les','le','la','un','une','au','aux','sur','sous','avec','sans','pour']);
  if(words.every(w=>grammar.has(w.toLowerCase())||w.length<=2))return null;
  // Do not automatically translate a terse cross-reference instruction.
  if(/^(?:cf|v|comp|voy)\.\s*/iu.test(text))return null;
  return text;
}
export function partitionTranslation(texts){
  const groups=[];let current=[],length=0;
  for(let i=0;i<texts.length;i++){
    const text=String(texts[i]??'').trim();
    if(!text||text.length>MAX_TRANSLATION_CHARS)continue;
    if(current.length&&(current.length===MAX_GLOSSES||length+text.length>16000)){
      groups.push(current);current=[];length=0;
    }
    current.push(i);length+=text.length;
  }
  if(current.length)groups.push(current);
  return groups;
}
