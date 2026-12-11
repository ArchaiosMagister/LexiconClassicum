// Worker-only private conversion; no network, disk export or storage mutation.
import {preparePinnedBaillyZip} from './stardict-converter.mjs';
let active=null;
self.addEventListener('message',async({data})=>{
  if(data?.type==='cancel'&&active?.id===data.id){active.controller.abort();return;}
  if(data?.type!=='convert'||active||typeof data.id!=='string')return;
  const controller=new AbortController();active={id:data.id,controller};
  try{const file=await preparePinnedBaillyZip(data.file,{signal:controller.signal,onProgress:progress=>self.postMessage({id:data.id,type:'progress',progress})});
    self.postMessage({id:data.id,type:'result',file});
  }catch(error){self.postMessage({id:data.id,type:'error',error:String(error?.message??error)});}
  finally{active=null;}
});
