// Audit harness: run the existing catalogue adapter on the exact vendor data.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {adaptLatinMotor} from '../latin-paradigms-adapter.mjs';
const pins=[['datos.js',9206101,'377828e406db28d3defd9a578a74aaec49c5c0dc'],['incluidos.js',2058669,'911518ebdc1a3a236bdb6a548d497e5a9a4048c7'],['shim.js',7741,'23c94d691337d50a420e8cf5d3c5b64a5bc8139d'],['motor.js',75456,'7985143ca8cc5480ebac752db6ab1df9aa1e85ea']];
export async function openNativeLatinCatalogue(){
 const ctx=vm.createContext({console:{log(){},warn(){},error(){}},setTimeout,clearTimeout,TextEncoder,TextDecoder,URL,AbortController,atob,btoa});ctx.window=ctx;ctx.self=ctx;
 for(const [f,size,sha] of pins){
  const b=await readFile(new URL('../vendor/collatinus/'+f,import.meta.url));
  assert.equal(b.length,size);assert.equal(createHash('sha1').update('blob '+size+'\0').update(b).digest('hex'),sha);
  vm.runInContext(f==='motor.js'?adaptLatinMotor(b.toString('utf8')):b.toString('utf8'),ctx,{filename:f});
 }
 await ctx.api.call('warm');
 return {latinCatalogue:options=>ctx.api.call('latinCatalogue',options),latin:sourceId=>ctx.api.call('latinParadigm',{sourceId}),schoolCitations:sourceIds=>ctx.api.call('latinParadigms',{sourceIds,schoolOnly:true})};
}
