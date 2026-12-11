// Optional, host-neutral first-use coordinator. No download before consent.
// Reuses the existing verified dictionary worker imports; never edits source data.
import {SOURCE,gitHash} from '../../core.mjs';
import {BAILLY_PIN,sha256} from '../../bailly-install.mjs';
import {collectStream,checkAbort,ZIP_LIMITS} from './bounded-zip.mjs';
import {convertBaillyInWorker} from './stardict-worker-client.mjs';
const require=(ok,msg)=>{if(!ok)throw Error(msg);};
const languagesAllowed=new Set(['la','grc']);
const GCOUNT=72163;
const BAILLY_ORIGINAL='https://chaerephon.e-monsite.com/medias/files/bailly.zip';
const copy=structuredClone;
function statusOf(resource,raw){
  if(!raw||raw.available===false||raw.error||typeof raw.installed!=='boolean')return {language:resource.language,state:'unavailable'};
  if(!raw.installed)return {language:resource.language,state:'missing'};
  if(raw.count!==resource.count||resource.revision!==undefined&&raw.revision!==resource.revision||resource.bibliographyCount!==undefined&&raw.bibliographyCount!==resource.bibliographyCount)
    return {language:resource.language,state:'inconsistent',count:raw.count??null};
  // This is the worker's installed metadata, not a fresh full-dictionary hash.
  return {language:resource.language,state:'reported-installed',count:raw.count,revision:raw.revision??null};
}
export function createInstallCoordinator({core,resources,fetchImpl=globalThis.fetch,storage=globalThis.navigator?.storage}={}){
  require(typeof core?.dictionaryStatus==='function'&&typeof core?.installDictionary==='function','Lexicon dictionary API required');
  require(Array.isArray(resources)&&resources.length>0&&resources.length<=2,'Invalid installer resources');
  const catalogue=new Map();
  for(const r of resources){
    require(languagesAllowed.has(r.language)&&!catalogue.has(r.language)&&Number.isSafeInteger(r.count)&&r.count>0&&Number.isSafeInteger(r.maxBytes)&&r.maxBytes>0&&typeof r.prepare==='function'&&typeof r.downloadEnabled==='boolean','Invalid resource descriptor');
    if(r.downloadEnabled)require(typeof r.sourceUrl==='string'&&r.sourceUrl.startsWith('https://')&&Number.isSafeInteger(r.downloadBytes)&&r.downloadBytes>0&&r.downloadBytes<=r.maxBytes,'Invalid pinned download descriptor');
    catalogue.set(r.language,Object.freeze({...r}));
  }
  let active=null,last={phase:'idle'},deferred=false;
  const listeners=new Set();
  function emit(value){
    last={...value};for(const fn of listeners)try{fn(copy(last));}catch{}
  }
  function descriptor(language){const r=catalogue.get(language);require(r,'Dictionary not offered by this application');return r;}
  function resourceView(r){return {language:r.language,name:r.name,edition:r.edition,sourcePage:r.sourcePage,originalUrl:r.originalUrl,license:r.license,attribution:r.attribution,downloadEnabled:r.downloadEnabled,downloadBytes:r.downloadBytes??null,localImport:true,downloadBlockReason:r.downloadBlockReason??null};}
  async function check(r){try{return statusOf(r,await core.dictionaryStatus(r.language));}catch(error){return {language:r.language,state:'unavailable',error:String(error?.message??error)};}}
  async function inspect(){
    return Promise.all([...catalogue.values()].map(async r=>({...resourceView(r),...await check(r)})));
  }
  async function firstUse(){
    const items=await inspect();return {show:!deferred&&items.some(r=>r.state==='missing'||r.state==='inconsistent'),items};
  }
  async function download(r,signal){
    require(r.downloadEnabled,r.downloadBlockReason??'Automatic download unavailable');
    require(typeof fetchImpl==='function','Browser download unavailable');
    emit({language:r.language,phase:'downloading',completed:0,total:r.downloadBytes,cancellable:true});
    const response=await fetchImpl(r.sourceUrl,{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',redirect:'error',signal});
    checkAbort(signal);
    require(response?.ok&&response.type!=='opaque'&&response.body&&(!response.url||response.url===r.sourceUrl),'Dictionary download failed; use the original local file');
    const bytes=await collectStream(response.body,{limit:r.downloadBytes,expected:r.downloadBytes,signal,onProgress:(completed,total)=>emit({language:r.language,phase:'downloading',completed,total,cancellable:true})});
    return new Blob([bytes],{type:'application/json'});
  }
  async function install({language,method,file,consent=false,replace=false}={}){
    const r=descriptor(language);
    require(consent===true,'Explicit installation consent required');
    require(['download','local'].includes(method),'Unknown installation method');
    require(!active,'Another installation is active');
    if(method==='download')require(file===undefined&&r.downloadEnabled,r.downloadBlockReason??'Automatic download unavailable');
    else require(file instanceof Blob&&file.size>0&&file.size<=r.maxBytes,'Invalid local dictionary file');
    const operation={controller:new AbortController(),committing:false},signal=operation.controller.signal;
    active=operation;deferred=false;
    emit({language,phase:'checking',cancellable:true});
    let prior;
    try{
      prior=await check(r);checkAbort(signal);
      if(prior.state==='reported-installed'&&!replace){emit({language,phase:'already-installed',cancellable:false});return {language,status:'already-installed',previous:prior};}
      require(prior.state!=='unavailable','Dictionary status unavailable; no replacement performed');
      require(prior.state!=='inconsistent'||replace===true,'Inconsistent installation; explicit repair consent required');
      const original=method==='download'?await download(r,signal):file;
      checkAbort(signal);emit({language,phase:'validating',cancellable:true});
      const prepared=await r.prepare(original,{signal,onProgress:details=>emit({language,phase:'converting',cancellable:true,details:copy(details)})});
      checkAbort(signal);require(prepared instanceof Blob&&prepared.size>0,'Invalid prepared dictionary');
      // Re-read metadata before committing, since another tab may have installed.
      const current=await check(r);checkAbort(signal);
      require(current.state!=='unavailable','Dictionary status unavailable before installation');
      if(!replace&&current.state==='reported-installed'){emit({language,phase:'already-installed',cancellable:false});return {language,status:'already-installed',previous:current};}
      require(current.state!=='inconsistent'||replace===true,'Inconsistent installation; explicit repair consent required');
      require(JSON.stringify(current)===JSON.stringify(prior)||!replace&&prior.state==='missing'&&current.state==='missing','Dictionary changed during preparation; inspect and retry explicitly');
      // The core importer owns the atomic write. Its existing API is not
      // cancellable after invocation; do not pretend cancellation is possible.
      operation.committing=true;emit({language,phase:'installing',cancellable:false});
      const result=await core.installDictionary(language,{file:prepared});
      require(result?.installed===true,'Dictionary worker did not confirm installation');
      emit({language,phase:'checking-result',cancellable:false});
      const after=await check(r);
      require(after.state==='reported-installed','Installation metadata could not be verified');
      emit({language,phase:'installed',cancellable:false});
      return {language,status:'installed',resource:after};
    }catch(error){
      const status=operation.committing?'verification-pending':signal.aborted?'cancelled':'error';
      const message=String(error?.message??error);
      emit({language,phase:status,cancellable:false,error:message});
      return {language,status,error:message,previous:prior??null};
    }finally{if(active===operation)active=null;}
  }
  return Object.freeze({
    inspect,firstUse,install,
    defer(){require(!active,'Cannot postpone active installation');deferred=true;emit({phase:'deferred',cancellable:false});},
    reopen(){deferred=false;},
    cancel(){if(!active||active.committing)return false;active.controller.abort();return true;},
    state(){return copy(last);},
    subscribe(listener){require(typeof listener==='function','Progress listener required');listeners.add(listener);return ()=>listeners.delete(listener);},
    async storageEstimate(){try{return typeof storage?.estimate==='function'?await storage.estimate():null;}catch{return null;}},
    async requestPersistence({consent=false}={}){require(consent===true,'Explicit storage persistence consent required');try{if(typeof storage?.persist!=='function')return {supported:false,granted:false};return {supported:true,granted:await storage.persist()===true};}catch{return {supported:true,granted:false};}}
  });
}
async function verifyGaffiot(blob,{signal}){
  require(blob.size===SOURCE.bytes,'Wrong Gaffiot JSON size');
  checkAbort(signal);const bytes=await blob.arrayBuffer();checkAbort(signal);
  require(await gitHash(bytes)===SOURCE.sha,'Gaffiot JSON does not match the pinned original');checkAbort(signal);return blob;
}
async function verifyBaillyJson(blob,signal){
  require(blob instanceof Blob&&blob.size===BAILLY_PIN.bytes,'Wrong Bailly JSON size');
  const bytes=await blob.arrayBuffer();checkAbort(signal);
  require(await sha256(bytes)===BAILLY_PIN.sha256,'Bailly JSON does not match the pinned conversion');checkAbort(signal);return blob;
}
export function createLexiconDictionaryInstaller({core,languages=['la','grc'],fetchImpl,storage,workerFactory}={}){
  require(Array.isArray(languages)&&languages.length>0&&new Set(languages).size===languages.length&&languages.every(x=>languagesAllowed.has(x)),'Invalid consumer languages');
  const resources=[
    {language:'la',name:'Gaffiot',edition:'2016 · komarov-1.1',count:GCOUNT,maxBytes:SOURCE.bytes,downloadBytes:SOURCE.bytes,
     sourceUrl:SOURCE.url,originalUrl:SOURCE.url,sourcePage:'https://github.com/Gaffiot/digital-gaffiot-json/blob/f88dc7480d44e6f3713e46770ef2c473fee77694/README.md',
     license:'CC BY-NC-ND 4.0; see exact edition notice',attribution:'Gérard Gréco, Mark De Wilde, Bernard Maréchal, Katsuhiko Ôkubo',
     downloadEnabled:true,prepare:verifyGaffiot},
    {language:'grc',name:'Bailly',edition:'2020 · StarDict 4.8',count:BAILLY_PIN.entries,bibliographyCount:BAILLY_PIN.bibliography,revision:BAILLY_PIN.sha256,maxBytes:ZIP_LIMITS.archive,
     originalUrl:BAILLY_ORIGINAL,sourcePage:'https://chaerephon.e-monsite.com/pages/litterature/grec-ancien/bailly2020.html',
     license:'Verify the exact 4.8 archive notice; no redistribution or derived publication',attribution:'Gérard Gréco, André Charbonnet, Mark De Wilde, Bernard Maréchal',
     downloadEnabled:false,downloadBlockReason:'Automatic Bailly acquisition awaits exact archive licence and browser CORS qualification; import the original ZIP or verified JSON.',
     async prepare(blob,{signal,onProgress}){
       checkAbort(signal);const magic=new Uint8Array(await blob.slice(0,4).arrayBuffer());checkAbort(signal);
       if(magic[0]===0x50&&magic[1]===0x4b&&magic[2]===3&&magic[3]===4){
         const converted=await convertBaillyInWorker(blob,{signal,onProgress,...(workerFactory?{workerFactory}:{})});
         return verifyBaillyJson(converted,signal);
       }
       return verifyBaillyJson(blob,signal);
     }}
  ].filter(r=>languages.includes(r.language));
  return createInstallCoordinator({core,resources,fetchImpl,storage});
}
