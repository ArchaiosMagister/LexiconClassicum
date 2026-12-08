// Explicit, direct French-Spanish translation. No remote request until
// the user selects the online option. No third-party scripts or proxy.
import {translationBatch,frenchTranslationInput,usableTranslation} from './translation.mjs';
export const APERTIUM_URL='https://www.apertium.org/apy/translate';
export const APERTIUM_BETA_URL='https://beta.apertium.org/apy/translate';
const languagePairs=Object.freeze({es:'fra|spa',ca:'fra|cat'});
const maxBytes=4500,maxSegments=12,maxRequests=80;
const byteLength=s=>new TextEncoder().encode(s).length;
export function onlineLanguage(language){return Object.hasOwn(languagePairs,language);}
export function onlineGroups(texts){
  const groups=[];let current=[],size=0;
  texts.forEach((text,index)=>{
    const input=frenchTranslationInput(text);
    const bytes=byteLength(input);
    if(!input||bytes>maxBytes)return;
    if(current.length&&(current.length>=maxSegments||size+bytes+2>maxBytes)){
      groups.push(current);current=[];size=0;
    }
    current.push({index,input});size+=bytes+2;
  });
  if(current.length)groups.push(current);
  return groups;
}
async function requestEndpoint(endpoint,text,language,{signal,fetcher,timeout}){
  const controller=new AbortController();
  const cancel=()=>controller.abort(signal?.reason);
  signal?.addEventListener('abort',cancel,{once:true});if(signal?.aborted)cancel();
  const timer=setTimeout(()=>controller.abort(Error('El servidor de traducción no responde.')),timeout);
  try{
    controller.signal.throwIfAborted();
    const params=new URLSearchParams({q:text,langpair:languagePairs[language],format:'txt',markUnknown:'yes'});
    const response=await fetcher(endpoint,{method:'POST',body:params,credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal,cache:'no-store'});
    if(!response.ok)throw Error('Apertium: HTTP '+response.status+'.');
    const data=await response.json();
    if(Number(data?.responseStatus)!==200||typeof data?.responseData?.translatedText!=='string')throw Error('Apertium no devolvió una traducción válida.');
    return data.responseData.translatedText;
  }catch(error){
    signal?.throwIfAborted();
    if(controller.signal.aborted)throw controller.signal.reason;
    throw error;
  }finally{clearTimeout(timer);signal?.removeEventListener('abort',cancel);}
}
// Both hosts are operated by Apertium. An explicit online request may
// use the alternate host when the stable endpoint is temporarily down.
async function request(text,language,options){
  let lastError;
  for(const endpoint of [APERTIUM_URL,APERTIUM_BETA_URL]){
    options.signal?.throwIfAborted();
    try{return await requestEndpoint(endpoint,text,language,options);}
    catch(error){options.signal?.throwIfAborted();lastError=error;}
  }
  throw lastError;
}
// A newline-separated text batch avoids making a request per dictionary
// fragment. If the server changes boundaries, split rather than misalign.
export async function translateOnline(texts,{targetLanguage='es',article=false,signal,onResult=()=>{},onProgress=()=>{},fetcher=globalThis.fetch,timeout=20000}={}){
  if(!onlineLanguage(targetLanguage))throw Error('Apertium no admite este idioma en MagisterGaffiot.');
  const cleaned=translationBatch(texts,{article}),groups=onlineGroups(cleaned),output=Array(cleaned.length).fill(null);
  let requests=0,done=cleaned.length-groups.reduce((n,g)=>n+g.length,0),lastError=null,consecutiveFailures=0;
  async function run(group){
    signal?.throwIfAborted();
    if(++requests>maxRequests)throw Error('Límite de peticiones por artículo.');
    let response;
    try{
      response=await request(group.map(x=>x.input).join('\n\n'),targetLanguage,{signal,fetcher,timeout});
      consecutiveFailures=0;
    }catch(error){
      signal?.throwIfAborted();lastError=error;consecutiveFailures++;
      done+=group.length;onProgress(done,cleaned.length);
      if(consecutiveFailures>=2)throw error;
      return;
    }
    const parts=group.length===1?[response.trim()]:response.trim().split(/\r?\n\s*\r?\n/u).map(s=>s.trim());
    if(parts.length!==group.length){
      if(group.length>1){
        const half=Math.floor(group.length/2);
        await run(group.slice(0,half));await run(group.slice(half));return;
      }
    }
    for(let i=0;i<group.length;i++){
      const index=group[i].index,value=parts[i]??'';
      // Apertium marks unknown tokens with an asterisk. Preserve the mark
      // in mixed output, but don't label a wholly unknown string translated.
      const lexical=value.match(/\*?[\p{L}\p{N}]+/gu)??[];
      const usable=usableTranslation(value)&&lexical.some(word=>!word.startsWith('*'));
      if(usable){output[index]=value;onResult(value,index);}
      done++;onProgress(done,cleaned.length);
    }
  }
  try{for(const group of groups)await run(group);}
  catch(error){signal?.throwIfAborted();lastError=error;}
  signal?.throwIfAborted();
  if(!output.some(x=>x!==null)&&lastError)throw lastError;
  return {engine:'apertium',output};
}
