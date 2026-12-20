/* The standalone document ships the same manifest-verified sources as the PWA. */
(() => {
 let loading;
 const virtual = new URL('https://lexicon-f04.invalid/');
 const entry = 'puente.mjs';

 async function standalone(packed) {
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',packed)),n=>n.toString(16).padStart(2,'0')).join('');
  if(digest!=='6d0751cc97cf34fd148959284f23440273a7489d5e1215f1fcc5cb2c025aacd0')throw Error('Lexicon incompleto');
  const decoded = new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'));
  const files = await new Response(decoded).json();
  const urls = new Map();
  const pathOf = url => {
   const resolved = new URL(url, virtual);
   if (resolved.origin !== virtual.origin) throw Error('Recurso ajeno al HTML autónomo');
   return resolved.pathname.slice(1);
  };
  const read = path => {
   if (!Object.hasOwn(files, path)) throw Error('Recurso F04 ausente: ' + path);
   return files[path];
  };
  globalThis.ExaminaF04EmbeddedFetch = async url => new Response(read(pathOf(url)));
  function source(path) {
   const original = new URL(path, virtual).href;
   return read(path)
    .replace(/\b(?:from\s+|import\s*)(['"])(\.[^'"\n]+)\1/gu, (match, quote, relative) =>
     match.replace(relative, moduleUrl(pathOf(new URL(relative, original)))))
    .replace(/\bimport\.meta\.url\b|\bself\.location\.href\b/gu, JSON.stringify(original))
    .replace(/\bfetch\(/gu, 'globalThis.ExaminaF04EmbeddedFetch(');
  }
  function moduleUrl(path) {
   if (!urls.has(path)) urls.set(path, URL.createObjectURL(new Blob([source(path)], {type:'text/javascript'})));
   return urls.get(path);
  }
  const greekPackage='lexicon-f04/engine/private/eulexis-local.json';
  function greekFile() {return new File([read(greekPackage)],'eulexis-local.json');}
  // These two fixed, manifest-verified worker graphs use only named imports
  // and declarations. Linking them into one classic worker avoids fetching
  // nested blob: modules from the file:// worker's opaque origin.
  function greekWorker(path){
   const linked=new Map(),parts=['"use strict";'];
   function link(file, code=read(file)){
    if(linked.has(file))return linked.get(file);
    const id='module'+linked.size;
    linked.set(file,id);
    const origin=new URL(file,virtual),exports=[];
    code=code.replace(/^import (?:\{([\w, ]+)\} from )?['"](\.[^'"\n]+)['"];\s*$/gmu,(_,bindings,relative)=>{
     const dependency=link(pathOf(new URL(relative,origin)));
     return bindings?'const {'+bindings+'}='+dependency+';':'';
    });
    code=code.replace(/^export (?=(?:(?:async )?function|const) (\w+))/gmu,(_,name)=>{exports.push(name);return '';});
    if(/^(?:import|export) /mu.test(code))throw Error('Módulo Eulexis autónomo incompatible: '+file);
    code=code.replace(/\bimport\.meta\.url\b|\bself\.location\.href\b/gu,JSON.stringify(origin.href));
    parts.push('const '+id+'=(()=>{\n'+code+'\nreturn {'+exports.join(',')+'};\n})();');
    return id;
   }
   const validation=link('lexicon-f04/engine/lexicon-core/eulexis-data.mjs');
   const bootstrap=`
const verifyBundle=${validation}.prepareEulexisData;
let bundle;
self.addEventListener('message',event=>{
 if(!event.data?.f04BundledGreek)return;
 event.stopImmediatePropagation();
 bundle=unpack(event.data.f04BundledGreek);
});
async function unpack(file){
 const bytes=file instanceof ArrayBuffer?file:await file.arrayBuffer();
 const {files,revision,lemmas}=await verifyBundle(bytes);
 return new Map([...files.map(({path,text})=>[path,text]),['metadata',{revision,lemmas}]]);
}
`;
   let code=read(path);
   if(path.endsWith('/eulexis-worker.mjs')){
    const start=code.indexOf('function open()'),end=code.indexOf('async function localEngine()');
    if(start<0||end<=start)throw Error('Transporte autónomo Eulexis incompatible');
    code=code.slice(0,start)+`
async function read(key){return (await bundle)?.get(key);}
async function install(file){
 const next=await unpack(file);
 bundle=Promise.resolve(next);
 engine=null;
 return {installed:true,...next.get('metadata')};
}
`+code.slice(end);
   }else{
    const start=code.indexOf('function open()'),end=code.indexOf('function remember(');
    if(start<0||end<=start)throw Error('Transporte autónomo de paradigmas incompatible');
    code=code.slice(0,start)+`
async function open(){return {table:await bundle,close(){}};}
async function read(db,keys){return keys.map(key=>db.table?.get(key));}
`+code.slice(end);
   }
   parts.push(bootstrap);
   link(path,code);
   const blob=URL.createObjectURL(new Blob(parts,{type:'text/javascript'}));
   const worker=new Worker(blob);
   urls.set(path+':greek-worker',blob);
   const bytes=new TextEncoder().encode(read(greekPackage)).buffer;
   worker.postMessage({f04BundledGreek:bytes},[bytes]);
   return worker;
  }
  function workerFactory(url, options) {
   const path = pathOf(url);
   if(path.endsWith('/eulexis-worker.mjs')||path.endsWith('/greek-batch-worker.mjs'))return greekWorker(path);
   if (options.type === 'module') return new Worker(moduleUrl(path), options);
   const getFile = relative => read(pathOf(new URL(relative, url)));
   const assets = Object.fromEntries(['datos.js','incluidos.js','shim.js','motor.js'].map(name =>
    [new URL('./vendor/collatinus/' + name, url).href, getFile('./vendor/collatinus/' + name)]));
   const bootstrap = 'globalThis.ExaminaF04EmbeddedFetch = async url => new Response((' +
    JSON.stringify(assets) + ')[String(url)]);\n';
   let code = source(path).replace(/importScripts\(new URL\('\.\/collatinus-gloss\.js'.*?\);/u,
    () => getFile('./collatinus-gloss.js'));
   if (location.protocol==='file:' && /AppleWebKit/u.test(navigator.userAgent) &&
       !/Chrome|Chromium/u.test(navigator.userAgent)) {
    // WebKit's file origin rejects importScripts(blob:). The worker still
    // verifies the source bytes and applies the same pinned runtime patches.
    const wire = "URL.createObjectURL(new Blob([i===2?isolated:i===3?tagged:bytes],{type:'text/javascript'}))";
    code = code.replace(wire, "('data:text/javascript;charset=utf-8,'+encodeURIComponent(i===2?isolated:i===3?tagged:new TextDecoder().decode(bytes)))");
   }
   const worker = URL.createObjectURL(new Blob([bootstrap, code], {type:'text/javascript'}));
   urls.set(path + ':worker', worker);
   return new Worker(worker, options);
  }
  const module = await import(moduleUrl(entry));
  module.init(workerFactory);return module;
 }

 const url=new URL('./lexicon-c27.bin',document.baseURI);
 globalThis.loadLexiconBackup=()=>loading??=(async()=>{
   const t=document.getElementById('lexicon-backup');
   if(t)return standalone(Uint8Array.from(atob(t.content.textContent.trim()),c=>c.charCodeAt(0)));
   const r=await fetch(url);
   if(!r.ok)throw Error('Lexicon no disponible');
   return standalone(await r.arrayBuffer());
 })().catch(e=>{loading=null;throw e});
})();
