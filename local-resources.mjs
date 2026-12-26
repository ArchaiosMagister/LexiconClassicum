import {needsDictionary} from './dictionary-updates.mjs';
import {referenceURL,unpack} from './reference-assets.mjs';

const root='/__lexicon_local/';
const waits=new Map();
export function resourcesReady(language){return waits.get(language)??Promise.resolve();}

export function prepareLocalResources(core,{onProgress=()=>{},onReady=()=>{}}={}){
  const bundled=document.documentElement.dataset.reference==='bundled';
  const loopback=location.origin==='http://127.0.0.1:8765';
  if(!bundled&&!loopback)return Promise.resolve([]);
  const get=path=>fetch(root+path,{headers:{'X-Lexicon-Local':'1'},cache:'no-store',signal:AbortSignal.timeout(60000)});
  const manifest=bundled?null:get('manifest.json').then(r=>r.ok?r.json():null).catch(()=>null);
  const errors=[];
  async function prepare(language){
    const files=await manifest;
    if(!bundled&&(!files?.files?.length||files.version!==1))return;
    const latin=language==='la';
    const tasks=[
      [latin?'Gaffiot':'Bailly',latin?'gaffiot.json':'bailly.json',()=>core.dictionaryStatus(language),file=>core.installDictionary(language,{file})],
      [latin?'Collatinus':'Eulexis',latin?null:'eulexis-local.json',()=>core.morphologyStatus(language),file=>core.installMorphology(language,{file})]
    ];
    for(const [name,path,status,install] of tasks){
      try{
        const state=await status();
        if(state.installed&&(!bundled||!path||name==='Eulexis'||!needsDictionary(language,state)))continue;
        if(!bundled&&path&&!files.files.includes(path))continue;
        onProgress(name);
        let file;
        if(path){
          const response=bundled?await fetch(referenceURL(path+'.gz'),{cache:'no-store',signal:AbortSignal.timeout(120000)}):await get(path);
          file=await unpack(response);
        }
        await install(file);
        await onReady(name);
      }catch(error){errors.push({resource:name,message:String(error.message??error)});}
    }
  }
  for(const lang of ['la','grc']){
    const run=()=>prepare(lang);
    const task=navigator.locks?.request?navigator.locks.request('lexicon-classicum-install-'+lang,run):run();
    waits.set(lang,task.catch(e=>{errors.push({resource:lang,message:e.message});}));
  }
  return Promise.all([...waits.values()]).then(()=>errors);
}
