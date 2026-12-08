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
// A blank or punctuation-only response is not a translation of a lexical gloss.
export const usableTranslation=value=>typeof value==='string'&&/[\p{L}\p{N}]/u.test(value);
export function retryForms(text){
  const original=String(text).trim(),forms=[],seen=new Set([original]);
  const normalized=original.normalize('NFC').replace(/[\u00ad\u200b\u2060\ufeff]/gu,'').replace(/\s+/gu,' ').trim();
  const bare=normalized.replace(/^[\s,;:|‖–—]+|[\s,;:|‖–—]+$/gu,'').trim();
  function add(value,addedPeriod=false){
    if(value&&value.length<=MAX_TRANSLATION_CHARS&&/[\p{L}\p{N}]/u.test(value)&&!seen.has(value)){seen.add(value);forms.push({text:value,addedPeriod});}
  }
  add(normalized);add(bare);
  // Sentence segmentation can discard isolated lexicographic fragments.
  // A full stop is a formatting-only retry, not an invented context.
  if(bare&&!/[.!?…]$/u.test(bare))add(bare+'.',true);
  return forms;
}
export async function translateLocal(api,texts,{signal,targetLanguage='es',onProgress=()=>{},onDownload=()=>{},onResult=()=>{},allowPartial=false}={}){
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
        let result=await engine.translate(text,{signal});
        if(!usableTranslation(result)){
          for(const variant of retryForms(text)){
            signal?.throwIfAborted();
            result=await engine.translate(variant.text,{signal});
            if(usableTranslation(result)){
              if(variant.addedPeriod)result=result.trim().replace(/\.\s*$/u,'');
              break;
            }
          }
        }
        signal?.throwIfAborted();
        if(!usableTranslation(result)&&!allowPartial)throw Error('El traductor devolvió una respuesta vacía.');
        memo.set(text,usableTranslation(result)?result.trim():null);
      }
      const result=memo.get(text);out.push(result);
      if(result!==null)onResult(result,out.length-1);
      onProgress(out.length,batch.length);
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
export function partitionTranslation(texts,{maxItems=MAX_GLOSSES,maxChars=16000}={}){
  if(!Number.isInteger(maxItems)||maxItems<1||maxItems>MAX_GLOSSES||!Number.isInteger(maxChars)||maxChars<MAX_TRANSLATION_CHARS||maxChars>16000)throw Error('Límites de traducción inválidos.');
  const groups=[];let current=[],length=0;
  for(let i=0;i<texts.length;i++){
    const text=String(texts[i]??'').trim();
    if(!text||text.length>MAX_TRANSLATION_CHARS)continue;
    if(current.length&&(current.length===maxItems||length+text.length>maxChars)){
      groups.push(current);current=[];length=0;
    }
    current.push(i);length+=text.length;
  }
  if(current.length)groups.push(current);
  return groups;
}

// Preserve already translated fragments, and give the other available engine
// only the unresolved indices. Null is an explicit missing translation;
// never copy the French original into a Spanish result.
export async function translateWithFallback(texts,{nativeApi=null,localApi=null,prepareLocal=null,targetLanguage='es',signal,onEngine=()=>{},onResult=()=>{},onProgress=()=>{},...options}={}){
  const batch=translationBatch(texts);signal?.throwIfAborted();
  const output=Array(batch.length).fill(null),engines=new Set();
  let attempted=false,lastError=null,lastEngine=null;
  const pending=()=>output.flatMap((value,i)=>value===null?[i]:[]);
  async function run(api,name){
    const indices=pending();if(!indices.length||!api?.create)return;
    signal?.throwIfAborted();onEngine(name);lastEngine=name;
    try{
      await translateLocal(api,indices.map(i=>batch[i]),{
        ...options,targetLanguage,signal,allowPartial:true,
        onResult:(value,j)=>{const index=indices[j];output[index]=value;engines.add(name);onResult(value,index);},
        onProgress:done=>onProgress(batch.length-indices.length+done,batch.length)
      });
      attempted=true;
    }catch(error){signal?.throwIfAborted();lastError=error;}
  }
  if(targetLanguage==='es'&&localApi){
    await run(localApi,'bergamot');
    if(pending().length)await run(nativeApi,'native');
  }else{
    await run(nativeApi,'native');
    if(pending().length&&targetLanguage==='es'&&prepareLocal){
      signal?.throwIfAborted();onEngine('download');
      try{const api=await prepareLocal(signal);signal?.throwIfAborted();await run(api,'bergamot');}
      catch(error){signal?.throwIfAborted();lastError=error;}
    }
  }
  signal?.throwIfAborted();
  if(!attempted&&!engines.size)throw lastError??Error('Traductor no disponible para este idioma.');
  return {engine:engines.size>1?'mixed':engines.values().next().value??lastEngine,output};
}
