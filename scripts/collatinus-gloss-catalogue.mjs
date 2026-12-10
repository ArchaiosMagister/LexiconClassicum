import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import vm from 'node:vm';

export async function collatinusEngine(vendor, {adapter, motor='motor.js'}={}) {
  const box=vm.createContext({setTimeout:queueMicrotask});
  box.window=box;
  for(const name of ['datos.js','shim.js']) vm.runInContext(await readFile(join(vendor,name),'utf8'),box);
  let code=await readFile(join(vendor,motor),'utf8');
  if(adapter){
    vm.runInContext(await readFile(adapter,'utf8'),box);
    const anchor='const api = {';
    if(code.split(anchor).length!==2)throw Error('Unexpected Collatinus catalogue anchor');
    code=code.replace(anchor,`const api = {
      glossCatalogue(){
        const c=L(), identities=new Map();
        const add=l=>identities.set(l.uid,l);
        for(const l of c.lemmes.values())add(l);
        for(const rows of c.radicaux.values())for(const row of rows)add(row.lemme);
        for(const rows of c.irregs.values())for(const row of rows)add(row.lemme);
        return [...identities.values()].map(l=>globalThis.lexiconCollatinusGloss(c,l,X.shortGloss));
      },`);
  }
  vm.runInContext(code,box);
  return box.api;
}

export async function schoolGlossCatalogue(root){
  const api=await collatinusEngine(join(root,'vendor/collatinus'),{adapter:join(root,'collatinus-gloss.js')});
  const all=await api.call('glossCatalogue');
  const fingerprints=new Map();
  for(const item of all){
    const fingerprint=JSON.stringify([item.sourceKey,item.model,item.head]);
    if(fingerprints.has(fingerprint)){fingerprints.set(fingerprint,null);continue;}
    const {sourceId,resolved:{text,language},short,note}=item;
    fingerprints.set(fingerprint,language==='es'&&short?[fingerprint,sourceId,short,note,text]:null);
  }
  return JSON.stringify({schema:'collatinus-school-glosses/1',language:'es',rows:[...fingerprints.values()].filter(Boolean)})+'\n';
}
