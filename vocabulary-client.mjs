import {resolveVocabulary} from './vocabulary.mjs';

let worker,sequence=0;
const pending=new Map();
function stop(){
  worker?.terminate();
  worker=null;
  for(const waiter of pending.values())waiter.reject(Error('No se pudieron consultar los índices de respaldo.'));
  pending.clear();
}
function request(args){
  if(!worker){
    worker=new Worker(new URL('./vocabulary-worker.mjs',import.meta.url),{type:'module'});
    worker.onerror=worker.onmessageerror=stop;
    worker.onmessage=({data})=>{
      const task=pending.get(data.id);
      if(!task)return;
      pending.delete(data.id);
      if(data.error)task.reject(Error(data.error));
      else task.resolve(data.result);
    };
  }
  return new Promise((resolve,reject)=>{
    const id=++sequence,timer=setTimeout(stop,90000);
    pending.set(id,{resolve:r=>{clearTimeout(timer);resolve(r);},reject:e=>{clearTimeout(timer);reject(e);}});
    worker.postMessage({id,...args});
  });
}
export async function cacheVocabulary(){
  if(!document.documentElement.dataset.reference)return [];
  try{return (await request({install:true})).errors;}
  catch(e){return [e.message];}
}
export async function vocabulary(items,language,{bundled=false}={}){
  if(!items.length)return {rows:[],errors:[]};
  const errors=[];
  if(bundled||document.documentElement.dataset.reference){
    try{return await request({language,items});}
    catch(e){errors.push(e.message);}
  }
  return {rows:items.map(item=>resolveVocabulary(item,{})),errors};
}
export const reverseSearch=query=>request({reverse:query});
export const spanishPreviews=(language,heads)=>request({language,heads});
export const compareHead=(language,compare)=>request({language,compare});
