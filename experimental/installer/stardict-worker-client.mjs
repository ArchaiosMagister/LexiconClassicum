// One local worker per explicit conversion; terminate on abort or completion.
import {checkAbort} from './bounded-zip.mjs';
export function convertBaillyInWorker(file,{signal,onProgress,workerFactory=(url,options)=>new Worker(url,options),timeoutMs=300000}={}){
  checkAbort(signal);
  return new Promise((resolve,reject)=>{
    const worker=workerFactory(new URL('./stardict-worker.mjs',import.meta.url),{type:'module'}),id=crypto.randomUUID();
    let done=false,timer;
    function finish(error,value){if(done)return;done=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);worker.terminate();error?reject(error):resolve(value);}
    const abort=()=>finish(signal.reason??new DOMException('Aborted','AbortError'));
    signal?.addEventListener('abort',abort,{once:true});
    worker.addEventListener('error',()=>finish(Error('Bailly conversion worker failed')));
    worker.addEventListener('messageerror',()=>finish(Error('Bailly conversion worker message failed')));
    worker.addEventListener('message',({data})=>{
      if(done||data?.id!==id)return;
      if(data.type==='progress'){try{onProgress?.(data.progress);}catch{}return;}
      if(data.type==='result'&&data.file instanceof Blob)finish(null,data.file);
      else if(data.type==='error')finish(Error(data.error??'Conversion failed'));
      else finish(Error('Unexpected conversion worker response'));
    });
    timer=setTimeout(()=>finish(Error('Bailly conversion timed out')),timeoutMs);
    if(signal?.aborted){abort();return;}
    try{worker.postMessage({id,type:'convert',file});}catch(error){finish(error);}
  });
}
