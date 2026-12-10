// Independent IndexedDB database; never shares Gaffiot state.
import {BAILLY_STORAGE_SCHEMA,articleLocation} from './bailly-install.mjs';
import {buildBaillyLookup} from './bailly-editorial.mjs';
export const BAILLY_DB='lexicon-classicum-bailly-v1';
export function createBaillyStore({idb=globalThis.indexedDB,name=BAILLY_DB}={}){
  let loaded=null;
  function open(){
    return new Promise((resolve,reject)=>{
      if(!idb){reject(Error('IndexedDB no disponible.'));return;}
      const req=idb.open(name,1);
      req.onupgradeneeded=()=>req.result.createObjectStore('private');
      req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('Cierra otras pestañas del diccionario.'));
      req.onsuccess=()=>{req.result.onversionchange=()=>req.result.close();resolve(req.result);};
    });
  }
  async function read(key){
    const db=await open();
    try{return await new Promise((resolve,reject)=>{
      const req=db.transaction('private','readonly').objectStore('private').get(key);
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
    });}finally{db.close();}
  }
  async function replace(prepared){
    if(prepared?.meta?.schema!==BAILLY_STORAGE_SCHEMA)throw Error('Paquete privado inválido.');
    const db=await open();
    try{await new Promise((resolve,reject)=>{
      const tx=db.transaction('private','readwrite');tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error??Error('No se pudo guardar el Bailly.'));
      const s=tx.objectStore('private');
      try{
        s.clear();
        s.put(prepared.meta,'metadata');s.put({headers:prepared.headers,synonyms:prepared.synonyms},'headers');
        s.put({headers:prepared.bibliographyHeaders,synonyms:prepared.bibliographySynonyms},'bibliographyHeaders');
        for(const [key,block] of prepared.blocks)s.put(block,key);
      }catch(error){tx.abort();reject(error);}
    });}finally{db.close();}
    loaded=null;
    return {installed:true,count:prepared.meta.count,bibliographyCount:prepared.meta.bibliographyCount,revision:prepared.meta.revision};
  }
  async function status(){
    const meta=await read('metadata');
    return meta?.schema===BAILLY_STORAGE_SCHEMA?{installed:true,count:meta.count,bibliographyCount:meta.bibliographyCount,revision:meta.revision}:{installed:false};
  }
  async function load(){
    const meta=await read('metadata');
    if(meta?.schema!==BAILLY_STORAGE_SCHEMA)throw Error('Importa primero el Bailly 4.8.');
    if(loaded?.meta.revision===meta.revision)return loaded;
    const [main,biblio]=await Promise.all([read('headers'),read('bibliographyHeaders')]);
    if(main?.headers?.length!==meta.count||biblio?.headers?.length!==meta.bibliographyCount)throw Error('Índice privado incompleto.');
    loaded={meta,main:buildBaillyLookup(main.headers,main.synonyms),biblio:buildBaillyLookup(biblio.headers,biblio.synonyms)};
    return loaded;
  }
  async function entry(ordinal,bibliography=false){
    const state=await load(),count=bibliography?state.meta.bibliographyCount:state.meta.count;
    const {key,index}=articleLocation(ordinal,count,bibliography);
    const e=(await read(key))?.[index];
    if(e?.ordinal!==ordinal)throw Error('Artículo local incompleto.');
    return e;
  }
  async function search(query,candidates=[],{exactOnly=false,bibliography=false}={}){
    const state=await load(),index=bibliography?state.biblio:state.main;
    const found=index.search(String(query??'').trim()),hits=new Map(),unmatched=[];
    for(const e of found.entries)hits.set(e.ordinal,{...e,kind:found.kind,readings:[]});
    if(!exactOnly&&!bibliography)for(const c of candidates){
      // A decomposed preverb + root is not the compound lemma.
      const lemma=typeof c?.lemma==='string'&&!c.lemma.includes(' + ')?c.lemma:null;
      const rows=lemma?index.search(lemma).entries:[];
      if(!rows.length)unmatched.push(c);
      for(const e of rows){if(!hits.has(e.ordinal))hits.set(e.ordinal,{...e,kind:'forma',readings:[]});hits.get(e.ordinal).readings.push(c);}
    }
    const all=[...hits.values()];
    return {hits:all.slice(0,70),unmatched,exactCount:found.entries.length,truncated:all.length>70};
  }
  return {replace,status,entry,search};
}
