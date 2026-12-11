// Audit harness: run the existing catalogue adapter on the exact vendor data.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {adaptLatinMotor} from '../latin-paradigms-adapter.mjs';
const pins=[['datos.js',9206101,'377828e406db28d3defd9a578a74aaec49c5c0dc'],['incluidos.js',2058669,'911518ebdc1a3a236bdb6a548d497e5a9a4048c7'],['shim.js',7741,'23c94d691337d50a420e8cf5d3c5b64a5bc8139d'],['motor.js',75456,'7985143ca8cc5480ebac752db6ab1df9aa1e85ea']];
// Audit-only instrumentation: remember which radical objects existed BEFORE
// the vendor's ajRadicaux inserts model-generated radicals. No vendor file or
// production worker changes. Compare all reconstructed slot rows to formsOf.
function instrumentPrincipalEvidence(source){
 const change=(s,a,b)=>{assert.equal(s.split(a).length,2,'Unexpected native audit anchor');return s.replace(a,()=>b);};
 let motor=change(source,'    ajRadicaux(l) {','    ajRadicaux(l) {\n      l.auditExplicitRadicals=new Set([...l.radicaux.values()].flat());');
 motor=adaptLatinMotor(motor);
 const needle='const api = {\n  latinCatalogue, latinParadigm, latinParadigms,';
 return change(motor,needle,String.raw`
function principalEvidence({sourceId}){
 const c=prepareParadigmIds(),l=paradigmIds.get(Number(sourceId));
 if(!l||l.pos!=='v')return null;
 const slots={};
 for(const id of [121,139,265]){
  const readings=new Map(),add=(surface,proof)=>{if(!readings.has(surface))readings.set(surface,[]);readings.get(surface).push(proof);};
  const irregs=(paradigmIrregRows.get(l)??[]).filter(r=>r.morphos.includes(id));
  for(const r of irregs)add(r.grq,{kind:'explicit-irregular',exclusive:r.excl});
  if(!irregs.some(r=>r.excl)&&!l.irrExcl.has(id))for(const ending of l.modele.desinences(id))for(const radical of l.radicaux.get(ending.numRad)??[]){
   const explicit=l.auditExplicitRadicals?.has(radical);
   add(radical.grq+ending.grq,{kind:explicit?'explicit-lexical-radical':'model-generated-radical',radical:radical.grq,radicalNumber:ending.numRad,ending:ending.grq,rank:ending.rarete,...(!explicit?{generator:l.modele.genRadical(ending.numRad)}:{})});
  }
  slots[id]={sourceTagId:id,sourceTag:c.morphosEn[id-1],readings:[...readings].map(([surface,proofs])=>({surface,proofs})),matchesOriginal:JSON.stringify([...readings.keys()].sort())===JSON.stringify([...new Set(X.formsOf(l,id))].sort())};
 }
 // For two disputed homographs only, expose the source gloss as a
 // separate audit witness, never as a selected dictionary identity.
 return {...paradigmSummary(l),slots,...(['4256','4257','2107','1415','19288','582','2056','4945','6337','6358','6522','6964','65585','4933','16355','4135','4139','11270'].includes(String(l.uid))?{sourceGloss:c.traduction(l),rawGloss:l.trad}: {})};
}
const api = {
  principalEvidence, latinCatalogue, latinParadigm, latinParadigms,`);
}
export async function openNativeLatinCatalogue({principalEvidence=false,queryEvidence=false}={}){
 const ctx=vm.createContext({console:{log(){},warn(){},error(){}},setTimeout,clearTimeout,TextEncoder,TextDecoder,URL,AbortController,atob,btoa});ctx.window=ctx;ctx.self=ctx;
 if(queryEvidence)vm.runInContext(await readFile(new URL('../collatinus-gloss.js',import.meta.url),'utf8'),ctx,{filename:'collatinus-gloss.js'});
 for(const [f,size,sha] of pins){
  const b=await readFile(new URL('../vendor/collatinus/'+f,import.meta.url));
  assert.equal(b.length,size);assert.equal(createHash('sha1').update('blob '+size+'\0').update(b).digest('hex'),sha);
  let code=b.toString('utf8');
  if(f==='motor.js'){
   if(queryEvidence){
    const tagNeedle='morphos, proper:',lemmaNeedle='trad: tr.text, lang: tr.lang, via: tr.via,';
    assert.equal(code.split(tagNeedle).length,2);assert.equal(code.split(lemmaNeedle).length,2);
    code=code.replace(tagNeedle,()=> "morphos, gloss: globalThis.lexiconCollatinusGloss(c,a.originalLemma,X.shortGloss), readings: a.formes.map(f=>({morpho:f.morpho,forme:f.forme,enclitic:f.enclitique,tagId:f.m,tag:c.morphosEn[f.m-1]||''})), proper:").replace(lemmaNeedle,()=>lemmaNeedle+" originalLemma:l,");
   }
   code=principalEvidence?instrumentPrincipalEvidence(code):adaptLatinMotor(code);
  }
  vm.runInContext(code,ctx,{filename:f});
 }
 await ctx.api.call('warm');
 return {latinCatalogue:options=>ctx.api.call('latinCatalogue',options),latin:sourceId=>ctx.api.call('latinParadigm',{sourceId}),schoolCitations:sourceIds=>ctx.api.call('latinParadigms',{sourceIds,schoolOnly:true}),...(principalEvidence?{principalEvidence:sourceId=>ctx.api.call('principalEvidence',{sourceId})}:{}),...(queryEvidence?{analyze:async text=>JSON.parse(JSON.stringify(await ctx.api.call('analyze',{text,noModel:true})))}:{})};
}
