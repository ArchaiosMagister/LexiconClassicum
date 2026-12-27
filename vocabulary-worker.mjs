import {paradigmFile,referenceURL,supportPins,unpack} from './reference-assets.mjs';
import {sha256} from './bailly-install.mjs';
import {EULEXIS_PACK_PIN} from './eulexis-pack-pin.mjs';
import {compareIndex,indexVocabulary,resolveVocabulary} from './vocabulary.mjs';

const loaded=Object.create(null),pending=new Map();
const cacheName='lexicon-support:'+new URL('.',import.meta.url).pathname;
async function verified(name){
  const packed=name.startsWith('la-forms-')||name==='grc-citations'||name.endsWith('-logeion');
  const url=referenceURL(name+(name.endsWith('-logeion')?'.txt.gz':packed?'.json.gz':'.json'));
  const cache=await self.caches?.open(cacheName).catch(()=>null);
  const local=await cache?.match(url);
  if(local){
    const bytes=await (packed?await unpack(local):local).arrayBuffer();
    if(await sha256(bytes)===supportPins[name])return bytes;
    await cache.delete(url);
  }
  const response=await fetch(url,{signal:AbortSignal.timeout(60000),cache:'no-cache'});
  if(!response.ok)throw Error('HTTP '+response.status);
  const original=await response.arrayBuffer();
  const bytes=packed?await (await unpack(new Response(original))).arrayBuffer():original;
  if(await sha256(bytes)!==supportPins[name])throw Error('Huella incorrecta');
  if(cache)await cache.put(url,new Response(original)).catch(()=>{});
  return bytes;
}
async function load(name,installOnly){
  if(loaded[name])return;
  if(!pending.has(name))pending.set(name,verified(name).finally(()=>pending.delete(name)));
  const bytes=await pending.get(name);
  if(installOnly||loaded[name])return;
  const text=new TextDecoder().decode(bytes);
  if(name.endsWith('-logeion')){
    loaded[name]=indexVocabulary(name,text);
    return;
  }
  let data=JSON.parse(text);
  if(typeof data==='string'){
    const decoded=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
    data=JSON.parse(await (await unpack(new Response(decoded))).text());
  }
  if(name==='grc-lector'&&data.pin!==EULEXIS_PACK_PIN.sha256)throw Error('Revisión de Eulexis incompatible');
  loaded[name]=indexVocabulary(name,data);
}
import {schoolIndex} from './school-search.mjs';
let school;
const alphabetical=new Map();
async function handle({language,items,install,reverse,heads,compare}){
  const errors=[];
  async function ensure(names){
    await Promise.all(names.map(name=>load(name,install).catch(e=>errors.push(name+' · '+e.message))));
  }
  if(compare){
    const name=language+'-logeion';
    await load(name,false);
    if(!alphabetical.has(name))alphabetical.set(name,compareIndex(language,loaded[name]));
    return alphabetical.get(name)(compare);
  }
  if(reverse!==undefined||heads){
    if(!school){
      await ensure(['teacher-general','collatinus-school-glosses','grc-lector','grc-citations','grc-apoyo']);
      if(errors.length)throw Error(errors.join(' · '));
      school??=schoolIndex(loaded);
    }
    return heads?heads.map(h=>school.preview(language,h)):school.search(reverse);
  }
  if(install){
    const names=Object.keys(supportPins);
    for(let i=0;i<names.length;i+=3)await ensure(names.slice(i,i+3));
    return {errors};
  }
  const primary=language==='la'?['teacher-general','la-apoyo']:['teacher-general','grc-lector','grc-citations','grc-apoyo'];
  await ensure(primary);
  // Cached second-pass indices must not change the result of a later first pass.
  const first=Object.fromEntries(primary.map(name=>[name,loaded[name]]));
  const rows=items.map(item=>resolveVocabulary(item,first));
  const missing=rows.flatMap((list,i)=>list.some(r=>r.meaning&&r.index!=null&&items[i].candidates[r.index]?.exact!==false)?[]:[i]);
  if(missing.length){
    await ensure(language==='la'?['la-unimorph','collatinus-school-glosses','la-logeion']:['grc-glaux','grc-gorman','grc-unimorph','grc-morpheus','grc-logeion']);
    const groups=new Map();
    for(const i of missing){
      const name=language==='la'&&!items[i].candidates.length?paradigmFile(items[i].input):null;
      if(!groups.has(name))groups.set(name,[]);
      groups.get(name).push(i);
    }
    for(const [name,ids] of groups){
      if(name)await ensure([name]);
      for(const i of ids)rows[i]=resolveVocabulary(items[i],loaded);
      // A lookup only needs its own initial. Avoid keeping 2 million forms in RAM.
      if(name)for(const old of Object.keys(loaded))if(old.startsWith('la-forms-')&&old!==name)delete loaded[old];
    }
  }
  return {rows,errors};
}
self.onmessage=async({data})=>{
  try{self.postMessage({id:data.id,result:await handle(data)});}
  catch(error){self.postMessage({id:data.id,error:error.message});}
};
