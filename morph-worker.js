/* Collatinus on explicit request. Pinned assets are downloaded once per session, not installed. */
const base='https://raw.githubusercontent.com/ArchaiosMagister/ThesaurusScriptorumLatinorum/8061def707690189f1d3b5aa2f2c3cf1326ea182/vendor/examinator/js/';
const assets=[
  ['datos.js',9206101,'377828e406db28d3defd9a578a74aaec49c5c0dc'],
  ['incluidos.js',2058669,'911518ebdc1a3a236bdb6a548d497e5a9a4048c7'],
  ['shim.js',7741,'23c94d691337d50a420e8cf5d3c5b64a5bc8139d'],
  ['motor.js',75456,'7985143ca8cc5480ebac752db6ab1df9aa1e85ea']
];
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
async function loadOnline(){
  if(engineReady)return;
  const files=[];
  for(const [name] of assets){
    const response=await fetch(base+name,{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(40000)});
    if(!response.ok)throw Error('No se pudo descargar '+name+' (HTTP '+response.status+').');
    files.push(await response.arrayBuffer());
  }
  await boot(files);
}
async function handle(method,args){
  if(method==='analyze'){
    const text=String(args.query).normalize('NFC').replaceAll('æ','ae').replaceAll('œ','oe').replaceAll('Æ','Ae').replaceAll('Œ','Oe');
    if(!/^\p{L}[\p{L}\p{M}]*$/u.test(text))return [];
    await loadOnline();
    const tokens=await self.api.call('analyze',{text,noModel:true});
    if(!Array.isArray(tokens)||tokens.length!==1)return [];
    return (tokens[0].cands??[]).filter(c=>typeof c.lemma==='string').map(c=>({lemma:c.lemma,morphos:c.morphos??[],pos:c.pos??''}));
  }
  throw Error('Operación no reconocida.');
}
self.addEventListener('message',({data:{id,method,args={}}})=>{tail=tail.then(async()=>{try{self.postMessage({id,result:await handle(method,args)});}catch(error){self.postMessage({id,error:String(error.message??error)});}});});
