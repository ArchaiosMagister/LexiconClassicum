import test from 'node:test';
import assert from 'node:assert/strict';
import {createLexiconClassicum} from '../lexicon-classicum.mjs';
test('school citation requires an explicit original identity and does not require dictionary',async()=>{
 const requests=[];
 const lexicon=createLexiconClassicum({workerFactory:url=>{
  const listeners=new Map();
  return {addEventListener(key,fn){listeners.set(key,fn)},terminate(){},postMessage({id,method,args}){
   requests.push({worker:url.pathname.split('/').at(-1),method,args});
   queueMicrotask(()=>listeners.get('message')({data:{id,result:{source:'Collatinus',sourceId:String(args.sourceId),status:'candidate',certified:false,selected:null,citation:{entry:'mitto, misi, missum (3ª)',complete:true}}}}));
  }};
 }});
 try{
  await assert.rejects(lexicon.schoolCitation({source:'Eulexis',sourceId:5}),/Collatinus/);
  await assert.rejects(lexicon.schoolCitation({source:'Collatinus'}),/Collatinus/);
  const c=await lexicon.schoolCitation({source:'Collatinus',sourceId:'123'});
  assert.equal(c.citation.entry,'mitto, misi, missum (3ª)');assert.equal(c.certified,false);
  assert.deepEqual(requests,[{worker:'latin-paradigms-worker.js',method:'latinParadigm',args:{sourceId:'123',schoolOnly:true}}]);
 }finally{lexicon.close();}
});

test('school citations batch deduplicates identity requests and retains order',async()=>{
 const requests=[];
 const lexicon=createLexiconClassicum({workerFactory:()=>{
  const listeners=new Map();
  return {addEventListener(key,fn){listeners.set(key,fn)},terminate(){},postMessage({id,method,args}){
    requests.push({method,args});
    queueMicrotask(()=>listeners.get('message')({data:{id,result:args.sourceIds.map(sourceId=>({source:'Collatinus',sourceId,status:'incomplete',selected:null,certified:false,citation:null}))}}));
  }};
 }});
 const candidate=sourceId=>({source:'Collatinus',sourceId});
 try{
  const result=await lexicon.schoolCitations([candidate('12'),candidate('34'),candidate('12')]);
  assert.deepEqual(result.map(r=>r.sourceId),['12','34','12']);
  assert.deepEqual(requests,[{method:'latinParadigms',args:{sourceIds:['12','34'],schoolOnly:true}}]);
  await assert.rejects(lexicon.schoolCitations([candidate('12'),{source:'Eulexis',sourceId:'12'}]),/Collatinus/);
  assert.deepEqual(await lexicon.schoolCitations([]),[]);
 }finally{lexicon.close();}
});
