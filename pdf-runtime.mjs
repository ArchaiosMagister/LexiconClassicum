// The PDF.js distribution is prepared at build time, then cached only on request.
import {VERIFIED_PDF} from './page-index.mjs';
export const PDFJS_VERSION='6.0.227';
export const PDF_CACHE='magistergaffiot-pdfjs-'+PDFJS_VERSION;
const base=new URL('./build/pdfjs/',import.meta.url);
const url=path=>new URL(path,base).href;
const allowed=/^(?:pdf(?:\.worker)?\.mjs|LICENSE|(?:cmaps|standard_fonts|wasm|iccs)\/[a-zA-Z0-9_.-]+)$/u;
const required=['pdf.mjs','pdf.worker.mjs','LICENSE'];
export function validatePdfManifest(value){
  if(!value||value.version!==PDFJS_VERSION||!Array.isArray(value.entries)||value.entries.length<3||value.entries.length>500)throw Error('Visor PDF incompatible.');
  const seen=new Set();let total=0;
  for(const entry of value.entries){
    if(!entry||!allowed.test(entry.path)||entry.path.includes('..')||seen.has(entry.path)||!Number.isInteger(entry.bytes)||entry.bytes<1||entry.bytes>32*1024*1024||!/^[a-f0-9]{64}$/u.test(entry.sha256??''))throw Error('Recurso del visor inválido.');
    seen.add(entry.path);total+=entry.bytes;
  }
  if(!required.every(p=>seen.has(p))||total>64*1024*1024)throw Error('Paquete del visor incompleto.');
  return value;
}
async function sha256(bytes){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');}
function mime(p){return p.endsWith('.mjs')?'text/javascript':p.endsWith('.wasm')?'application/wasm':p==='LICENSE'?'text/plain':'application/octet-stream';}
async function cachedManifest(cache){
  try{const response=await cache.match(url('assets.json'));return response?validatePdfManifest(await response.json()):null;}catch{return null;}
}
async function verifyResponse(response,entry){
  if(!response?.ok)throw Error('No se pudo obtener '+entry.path);
  const bytes=await response.arrayBuffer();
  if(bytes.byteLength!==entry.bytes||await sha256(bytes)!==entry.sha256)throw Error('Huella incorrecta: '+entry.path);
  return bytes;
}
export async function ensurePdfRuntime({signal,onProgress=()=>{}}={}){
  if(!globalThis.navigator?.serviceWorker?.controller||typeof caches==='undefined')throw Error('Recarga la PWA una vez para activar el visor.');
  const cache=await caches.open(PDF_CACHE);
  let manifest=await cachedManifest(cache);
  if(manifest){
    let complete=true;
    for(const entry of manifest.entries)if(!await cache.match(url(entry.path))){complete=false;break;}
    if(complete)return;
  }
  const get=path=>fetch(url(path)+'?install=1',{cache:'no-store',credentials:'omit',signal});
  signal?.throwIfAborted();
  const response=await get('assets.json');
  if(!response.ok)throw Error('El visor PDF todavía no está disponible en este servidor.');
  manifest=validatePdfManifest(await response.json());
  const total=manifest.entries.reduce((n,e)=>n+e.bytes,0);let done=0;
  for(let i=0;i<manifest.entries.length;i+=6){
    signal?.throwIfAborted();
    await Promise.all(manifest.entries.slice(i,i+6).map(async entry=>{
      let bytes;
      try{bytes=await verifyResponse(await cache.match(url(entry.path)),entry);}
      catch{bytes=await verifyResponse(await get(entry.path),entry);await cache.put(url(entry.path),new Response(bytes,{headers:{'Content-Type':mime(entry.path)}}));}
      done+=entry.bytes;onProgress(done,total);
    }));
  }
  signal?.throwIfAborted();
  await cache.put(url('assets.json'),new Response(JSON.stringify(manifest),{headers:{'Content-Type':'application/json'}}));
}
export async function verifyKnownPdf(pdf){
  if(!(pdf instanceof Blob)||pdf.size!==VERIFIED_PDF.bytes||await pdf.slice(0,5).text()!=='%PDF-')throw Error('Selecciona el PDF Komarov 2016 de 44,4 MB enlazado en Ajustes.');
  if(await sha256(await pdf.arrayBuffer())!==VERIFIED_PDF.sha256)throw Error('El PDF no coincide con la copia 2016 cotejada. Puedes importar otro ejemplar con su índice.');
}
export async function openPdf(pdf,options={}){
  await ensurePdfRuntime(options);
  options.signal?.throwIfAborted();
  const api=await import(url('pdf.mjs'));
  if(api.version!==PDFJS_VERSION)throw Error('Versión inesperada del visor.');
  api.GlobalWorkerOptions.workerSrc=url('pdf.worker.mjs');
  const bytes=new Uint8Array(await pdf.arrayBuffer());
  options.signal?.throwIfAborted();
  const loading=api.getDocument({data:bytes,cMapUrl:url('cmaps/'),cMapPacked:true,
    standardFontDataUrl:url('standard_fonts/'),wasmUrl:url('wasm/'),iccUrl:url('iccs/'),
    useWasm:false,isEvalSupported:false,enableXfa:false,stopAtErrors:true,verbosity:0});
  const cancel=()=>{loading.destroy().catch(()=>{});};
  options.signal?.addEventListener('abort',cancel,{once:true});
  try{
    const doc=await loading.promise;
    options.signal?.throwIfAborted();
    return {doc,async close(){options.signal?.removeEventListener('abort',cancel);await loading.destroy();}};
  }catch(error){options.signal?.removeEventListener('abort',cancel);await loading.destroy().catch(()=>{});throw error;}
}
// Read via getReader instead of stream async iteration for older WebKit.
export async function extractPageText(page){
  const reader=page.streamTextContent().getReader();let text='';
  try{
    for(;;){
      const {done,value}=await reader.read();if(done)break;
      for(const item of value.items??[])if(typeof item.str==='string')text+=item.str+(item.hasEOL?'\n':'');
    }
    return text;
  }finally{reader.releaseLock();}
}
export async function extractPdfPages(pdf,{signal,onProgress=()=>{},onDownload=()=>{}}={}){
  await verifyKnownPdf(pdf);signal?.throwIfAborted();
  const opened=await openPdf(pdf,{signal,onProgress:onDownload});
  try{
    const {doc}=opened;if(doc.numPages!==VERIFIED_PDF.pageCount)throw Error('Número de páginas inesperado.');
    const texts=[];let size=0;
    for(let n=1;n<=doc.numPages;n++){
      signal?.throwIfAborted();
      const page=await doc.getPage(n);
      try{
        const text=await extractPageText(page);
        size+=text.length;if(size>45_000_000)throw Error('Capa de texto demasiado grande.');
        texts.push(text);
      }finally{page.cleanup();}
      if(n===doc.numPages||n%10===0)onProgress(n,doc.numPages);
      if(n%20===0)await new Promise(resolve=>setTimeout(resolve,0));
    }
    return texts;
  }finally{await opened.close().catch(()=>{});}
}
