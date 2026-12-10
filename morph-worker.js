/* Collatinus on demand, automatically for unmatched words. Verified local cache survives worker restarts. */
const base=new URL('./vendor/collatinus/',self.location.href).href;
const assets=[
  ['datos.js',9206101,'377828e406db28d3defd9a578a74aaec49c5c0dc'],
  ['incluidos.js',2058669,'911518ebdc1a3a236bdb6a548d497e5a9a4048c7'],
  ['shim.js',7741,'23c94d691337d50a420e8cf5d3c5b64a5bc8139d'],
  ['motor.js',75456,'7985143ca8cc5480ebac752db6ab1df9aa1e85ea']
];
const ENGINE_CACHE='lexicon-classicum-collatinus-377828e4';
const marker=new URL('installed-377828e4',base).href;
let engineReady=false,engineAttempted=false,tail=Promise.resolve();
async function hash(bytes){
  const p=new TextEncoder().encode('blob '+bytes.byteLength+'\0'),a=new Uint8Array(p.length+bytes.byteLength);
  a.set(p);a.set(new Uint8Array(bytes),p.length);
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-1',a)),x=>x.toString(16).padStart(2,'0')).join('');
}
async function verified(files){
  if(!Array.isArray(files)||files.length!==assets.length)throw Error('Motor incompleto.');
  for(let i=0;i<assets.length;i++)if(!(files[i] instanceof ArrayBuffer)||files[i].byteLength!==assets[i][1]||await hash(files[i])!==assets[i][2])throw Error('Huella incorrecta: '+assets[i][0]);
}
async function boot(files){
  if(engineReady)return;
  if(engineAttempted)throw Error('Reabre la aplicación para reintentar el arranque.');
  await verified(files);engineAttempted=true;
  self.window=self;
  const urls=files.map(bytes=>URL.createObjectURL(new Blob([bytes],{type:'text/javascript'})));
  try{importScripts(...urls);await self.api.call('warm');engineReady=true;}
  finally{urls.forEach(url=>URL.revokeObjectURL(url));}
}
async function loadLocal(){
  if(engineReady)return;
  let cache=null,files=null;
  try{
    cache=await caches.open(ENGINE_CACHE);
    if(await cache.match(marker)){
      const local=[];
      for(const [name] of assets){
        const hit=await cache.match(base+name);if(!hit)throw Error('Caché incompleta');
        local.push(await hit.arrayBuffer());
      }
      await verified(local);files=local;
    }
  }catch{if(cache)try{await cache.delete(marker);}catch{}}
  if(files){await boot(files);return;}
  files=[];
  for(const [name] of assets){
    const response=await fetch(base+name,{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(40000)});
    if(!response.ok)throw Error('No se pudo descargar '+name+' (HTTP '+response.status+').');
    files.push(await response.arrayBuffer());
  }
  await boot(files);
  // Only a completely verified and successfully initialized engine gets a marker.
  if(cache)try{
    await cache.delete(marker);
    for(let i=0;i<assets.length;i++)await cache.put(base+assets[i][0],new Response(files[i],{headers:{'Content-Type':'text/javascript'}}));
    await cache.put(marker,new Response('verified'));
  }catch{try{await cache.delete(marker);}catch{}}
}
async function handle(method,args){
  if(method==='analyze'){
    const text=String(args.query).normalize('NFC').replaceAll('æ','ae').replaceAll('œ','oe').replaceAll('Æ','Ae').replaceAll('Œ','Oe');
    if(!/^\p{L}[\p{L}\p{M}]*$/u.test(text))return [];
    await loadLocal();
    const tokens=await self.api.call('analyze',{text,noModel:true});
    if(!Array.isArray(tokens)||tokens.length!==1)return [];
    return (tokens[0].cands??[]).filter(c=>typeof c.lemma==='string').map(c=>({lemma:c.lemma,morphos:c.morphos??[],pos:c.pos??''}));
  }
  throw Error('Operación no reconocida.');
}
self.addEventListener('message',({data:{id,method,args={}}})=>{tail=tail.then(async()=>{try{self.postMessage({id,result:await handle(method,args)});}catch(error){self.postMessage({id,error:String(error.message??error)});}});});
