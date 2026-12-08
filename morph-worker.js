/* Optional, isolated Collatinus browser engine. Original assets remain at source. */
const base='https://raw.githubusercontent.com/ArchaiosMagister/ThesaurusScriptorumLatinorum/8061def707690189f1d3b5aa2f2c3cf1326ea182/vendor/examinator/js/';
const assets=[
  ['datos.js',9206101,'377828e406db28d3defd9a578a74aaec49c5c0dc'],
  ['incluidos.js',2058669,'911518ebdc1a3a236bdb6a548d497e5a9a4048c7'],
  ['shim.js',7741,'23c94d691337d50a420e8cf5d3c5b64a5bc8139d'],
  ['motor.js',75456,'7985143ca8cc5480ebac752db6ab1df9aa1e85ea']
];
const version=assets.map(a=>a[2]).join(':');
let engineReady=false,engineAttempted=false,tail=Promise.resolve();
function open(){return new Promise((resolve,reject)=>{
  const req=indexedDB.open('magistergaffiot-morph-v1',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('data');
  req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('Cierra otras pestañas.'));
  req.onsuccess=()=>{req.result.onversionchange=()=>req.result.close();resolve(req.result);};
});}
async function stored(key='engine'){const db=await open();try{return await new Promise((resolve,reject)=>{const r=db.transaction('data').objectStore('data').get(key);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}finally{db.close();}}
async function save(value){const db=await open();try{await new Promise((resolve,reject)=>{const tx=db.transaction('data','readwrite');tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error??Error('No se pudo guardar el motor.'));const store=tx.objectStore('data');store.put(value,'engine');store.put({version:value.version},'metadata');});}finally{db.close();}}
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
async function handle(method,args){
  if(method==='status'){const value=await stored('metadata')??await stored();return {installed:value?.version===version};}
  if(method==='install'){
    const previous=await stored();
    if(previous?.version===version){await boot(previous.files);return {installed:true};}
    const files=[];
    for(const [name] of assets){
      const response=await fetch(base+name,{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(120000)});
      if(!response.ok)throw Error('No se pudo descargar '+name);
      files.push(await response.arrayBuffer());
    }
    await boot(files);await save({version,files});return {installed:true};
  }
  if(method==='analyze'){
    if(!engineReady){const value=await stored();if(value?.version!==version)throw Error('Instala Collatinus.');await boot(value.files);}
    const text=String(args.query).normalize('NFC').replaceAll('æ','ae').replaceAll('œ','oe').replaceAll('Æ','Ae').replaceAll('Œ','Oe');
    if(!/^\p{L}[\p{L}\p{M}]*$/u.test(text))return [];
    const tokens=await self.api.call('analyze',{text,noModel:true});
    if(!Array.isArray(tokens)||tokens.length!==1)return [];
    return (tokens[0].cands??[]).filter(c=>typeof c.lemma==='string').map(c=>({lemma:c.lemma,morphos:c.morphos??[],pos:c.pos??''}));
  }
  throw Error('Operación no reconocida.');
}
self.addEventListener('message',({data:{id,method,args={}}})=>{tail=tail.then(async()=>{try{self.postMessage({id,result:await handle(method,args)});}catch(error){self.postMessage({id,error:String(error.message??error)});}});});
