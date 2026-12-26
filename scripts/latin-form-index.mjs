// A reverse index of complete Collatinus paradigms. No suffix guesses at query time.
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import vm from 'node:vm';
import {verifyCollatinus,COLL_PINNED} from './collatinus-assets.mjs';
import {adaptLatinMotor} from '../latin-paradigms-adapter.mjs';
import {paradigmFile} from '../reference-assets.mjs';
import {fold} from '../core.mjs';
import {collatinusMeaning} from '../vocabulary.mjs';

export async function latinFormIndex(root,write){
  const vendor=await verifyCollatinus(root);
  const box=vm.createContext({setTimeout:queueMicrotask,TextEncoder,TextDecoder,atob,btoa});
  box.window=box;box.self=box;
  vm.runInContext(await readFile(join(root,'collatinus-gloss.js'),'utf8'),box);
  for(const [name] of COLL_PINNED.filter(([f])=>f.endsWith('.js'))){
    let source=await readFile(join(vendor,name),'utf8');
    if(name==='motor.js'){
      source=adaptLatinMotor(source).replace('const api = {',`const api = {
        indexGloss({id}){
          const c=prepareParadigmIds();
          return globalThis.lexiconCollatinusGloss(c,paradigmIds.get(Number(id)),X.shortGloss);
        },`);
    }
    vm.runInContext(source,box,{filename:name});
  }
  const api=box.api;
  await api.call('warm');
  const parts=new Map(),tags={};
  let offset=0;
  do{
    const page=await api.call('latinCatalogue',{offset,limit:1000});
    for(let i=0;i<page.rows.length;i+=100){
      const sourceIds=page.rows.slice(i,i+100).map(row=>row.sourceId);
      const full=await api.call('latinParadigms',{sourceIds});
      const school=await api.call('latinParadigms',{sourceIds,schoolOnly:true});
      for(const [j,p] of full.entries()){
        const id=p.sourceId,gloss=await api.call('indexGloss',{id});
        const lemma=p.rawLemma.split(',')[0].normalize('NFD').replace(/\p{M}/gu,'');
        // The pinned morphology index must not depend on editorial presentation.
        const summary=[lemma,p.partOfSpeech,p.model,p.rawGrammar,school[j].citation,collatinusMeaning(gloss,{editorial:false}),gloss?.resolved?.languageCode==='ia'];
        for(const {surface,sourceTagId,raw} of p.readings){
          const form=fold(surface);
          if(!/^[a-z]+$/u.test(form)||!raw)continue;
          tags[sourceTagId]=raw;
          const name=paradigmFile(form);
          if(!name)throw Error('Missing partition '+form);
          if(!parts.has(name))parts.set(name,{heads:{},buckets:Object.create(null)});
          const {heads,buckets}=parts.get(name);
          heads[id]=summary;
          const prefix=form.slice(0,3);
          const bucket=buckets[prefix]??=new Map();
          const item=id+':'+sourceTagId;
          const prev=bucket.get(form);
          bucket.set(form,prev?prev+','+item:item);
        }
      }
    }
    offset=page.nextOffset;
  }while(offset!=null);
  // One short string per prefix keeps a large JS object graph off mobile devices.
  for(const [name,{heads,buckets}] of parts){
    for(const [prefix,bucket] of Object.entries(buckets)){
      let text='\n';
      for(const [form,ids] of bucket)text+=form+'\t'+ids+'\n';
      buckets[prefix]=text;
    }
    await write(name,Buffer.from(JSON.stringify({heads,tags,buckets})));
    parts.delete(name);
  }
}
