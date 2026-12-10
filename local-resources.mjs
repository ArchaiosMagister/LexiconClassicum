const root='/__lexicon_local/';

export async function prepareLocalResources(core,{onProgress=()=>{},onReady=()=>{}}={}){
  if(location.origin!=='http://127.0.0.1:8765')return [];
  const get=path=>fetch(root+path,{headers:{'X-Lexicon-Local':'1'},cache:'no-store',signal:AbortSignal.timeout(60000)});
  const tasks=[
    ['Gaffiot','gaffiot.json',()=>core.dictionaryStatus('la'),file=>core.installDictionary('la',{file})],
    ['Bailly','bailly.json',()=>core.dictionaryStatus('grc'),file=>core.installDictionary('grc',{file})],
    ['Collatinus',null,()=>core.morphologyStatus('la'),()=>core.installMorphology('la')],
    ['Eulexis','eulexis-local.json',()=>core.morphologyStatus('grc'),file=>core.installMorphology('grc',{file})]
  ];
  async function prepare(){
    let files;
    const errors=[];
    for(const [name,path,status,install] of tasks){
      try{
        if((await status()).installed)continue;
        if(!files){
          const response=await get('manifest.json').catch(()=>null);
          if(!response?.ok)return errors;
          const manifest=await response.json();
          if(manifest.version!==1||!Array.isArray(manifest.files))return errors;
          files=new Set(manifest.files);
        }
        if(path&&!files.has(path))continue;
        onProgress(name);
        if(path){
          const response=await get(path);
          if(!response.ok)throw Error('HTTP '+response.status);
          await install(await response.blob());
        }else await install();
        await onReady(name);
      }catch(error){errors.push({resource:name,message:String(error.message??error)});}
    }
    return errors;
  }
  return navigator.locks?.request?navigator.locks.request('lexicon-classicum-install',prepare):prepare();
}
