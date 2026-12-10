// Run on pinned public Gaffiot and local, separately installed engines. Aggregate output only.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {SOURCE,inspect} from '../core.mjs';
import {leadingGrammar,normalizedHead} from '../reading-tools.mjs';
import {normalizeLatinEvidence} from '../lexicon-normalizers.mjs';
import {latinFamilyCandidates} from '../latin-family-candidates.mjs';
import {latinParts,compareMorpheusLatin,compareCollatinus,agreement,latinIdentity} from '../morph-evidence.mjs';
const dir=resolve(process.argv[2]??'.lexicon-local/morpheus');
const bytes=Buffer.from(await (async()=>{if(process.argv[3])return readFile(process.argv[3]);const r=await fetch(SOURCE.url,{signal:AbortSignal.timeout(120000)});if(!r.ok)throw Error('Gaffiot '+r.status);return r.arrayBuffer();})());
assert.equal(bytes.length,SOURCE.bytes);assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),SOURCE.sha);
const rows=JSON.parse(bytes.toString('utf8'));inspect(rows);
const context=vm.createContext({console:{log(){},warn(){},error(){}},setTimeout:(fn)=>setTimeout(fn,0),clearTimeout,TextEncoder,TextDecoder,URL,AbortController,atob,btoa});
context.window=context;context.self=context;
for(const f of ['datos.js','incluidos.js','shim.js','motor.js'])vm.runInContext(await readFile(new URL('../vendor/collatinus/'+f,import.meta.url),'utf8'),context,{filename:f});
await context.api.call('warm');
const coll=async value=>{const tokens=await context.api.call('analyze',{text:value,noModel:true});return tokens.length===1?JSON.parse(JSON.stringify(tokens[0].cands??[])):[];};
const smoke=await coll('amavi');assert.ok(smoke.some(c=>latinIdentity(c.lemma).lemma==='amo'));
const {MorpheusLibrary,MorpheusLanguage,MorpheusOption}=await import(pathToFileURL(join(dir,'node_modules/@libmorpheus/node/index.js')));
const {nativeLibraryPath}=await import(pathToFileURL(join(dir,'node_modules/@libmorpheus/node/native.js')));
const library=new MorpheusLibrary(nativeLibraryPath(join(dir,'morpheus-native'))),ctx=library.createContext(join(dir,'morpheus-data'),MorpheusLanguage.Latin);
const stats={records:rows.length,candidateEntries:0,numberedSourceEntries:0,parts:0,byKind:{},agreement:{},collatinus:{},morpheus:{},completeEntriesBothTraits:0,completeEntriesOneOrBothTraits:0,completeEntriesUnresolved:0,partialEntries:0};
const inc=(m,k)=>m[k]=(m[k]??0)+1;
const cache=new Map();
async function analyze(value){
  if(!cache.has(value))cache.set(value,Promise.all([coll(value.replaceAll('æ','ae').replaceAll('œ','oe')),ctx.analyze(value.replaceAll('æ','ae').replaceAll('œ','oe'),MorpheusOption.StrictCase)]));
  return cache.get(value);
}
try{
 for(const row of rows){
   const input={rawHead:row.latin_raw,head:normalizedHead(row),...leadingGrammar(row)};
   const norm=normalizeLatinEvidence(input),families=latinFamilyCandidates(input);
   const candidates=[];
   if(norm.forms.perfect.length)candidates.push({forms:norm.forms,complete:norm.teacherCandidates.length>0,lemma:norm.lemma});
   for(const c of families)candidates.push({...c,complete:!!c.teacher});
   if(!candidates.length)continue;
   stats.candidateEntries++;const numbered=!!latinIdentity(row.latin_raw).number;if(numbered)stats.numberedSourceEntries++;
   let complete=false,both=false,one=false;const seen=new Set();
   for(const candidate of candidates){
     const parts=latinParts(candidate);if(!parts.length)continue;
     let allBoth=true,allOne=true;
     for(const part of parts){
       const [c,m]=await analyze(part.value);
       const a=compareCollatinus(candidate.lemma,part.kind,c),b=compareMorpheusLatin(candidate.lemma,part.kind,m),k=agreement(a,b);
       allBoth&&=k==='both-traits';allOne&&=k==='both-traits'||k==='one-traits';
       const id=part.kind+'\0'+part.value;if(!seen.has(id)){seen.add(id);stats.parts++;inc(stats.byKind,part.kind);inc(stats.agreement,k);inc(stats.collatinus,a.status);inc(stats.morpheus,b.status);}
     }
     if(candidate.complete){complete=true;both||=allBoth;one||=allOne;}
   }
   if(!complete)stats.partialEntries++;
   else if(both)stats.completeEntriesBothTraits++;
   else if(one)stats.completeEntriesOneOrBothTraits++;
   else stats.completeEntriesUnresolved++;
 }
 console.log(JSON.stringify({...stats,distinctForms:cache.size,homographCaveat:'Base lemma comparison only; numbered identities not cross-mapped. No candidate is promoted.'},null,2));
}finally{await ctx.close();library.close();}
