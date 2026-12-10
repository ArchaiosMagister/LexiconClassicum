// Private local-only corpus comparison. Never run with Bailly in public CI.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {BAILLY_PIN} from '../bailly-install.mjs';
import {parseBaillyArticle,splitBaillyHead} from '../bailly-editorial.mjs';
import {nominalCandidates,abbreviatedFutureCandidates,recoverNominalEvidence} from '../bailly-candidates.mjs';
import {compareEulexis,compareMorpheusGreek,agreement} from '../morph-evidence.mjs';
const [file,eDir,mDir,gDir]=process.argv.slice(2);
if(!file||!eDir||!mDir||!gDir)throw Error('Usage: node scripts/audit-bailly-engines.mjs /private/bailly.json /local/eulexis /local/morpheus /local/greek-conversion');
const bytes=await readFile(file);assert.equal(bytes.length,BAILLY_PIN.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),BAILLY_PIN.sha256);
const data=JSON.parse(bytes.toString('utf8'));
const require=createRequire(import.meta.url),eRoot=resolve(eDir),mRoot=resolve(mDir),gRoot=resolve(gDir);
const {GreekCore}=require(join(eRoot,'greek.js')),eulexis=await new GreekCore(p=>readFile(join(eRoot,p),'utf8')).init();
const {convert}=await import(pathToFileURL(join(gRoot,'esm/mod.js')));
const {MorpheusLibrary,MorpheusLanguage,MorpheusOption}=await import(pathToFileURL(join(mRoot,'node_modules/@libmorpheus/node/index.js')));
const {nativeLibraryPath}=await import(pathToFileURL(join(mRoot,'node_modules/@libmorpheus/node/native.js')));
const library=new MorpheusLibrary(nativeLibraryPath(join(mRoot,'morpheus-native'))),ctx=library.createContext(join(mRoot,'morpheus-data'),MorpheusLanguage.Greek);
const stats={entries:0,candidates:0,numberedCandidates:0,byKind:{},agreement:{},eulexis:{},morpheus:{},compoundReadingCandidates:0,engineErrors:0};
const inc=(m,k)=>m[k]=(m[k]??0)+1;
const cache=new Map();
async function analyze(value){
  if(!cache.has(value)){
    // Limit the memo cache to avoid retaining an entire engine's output.
    if(cache.size>=2048)cache.delete(cache.keys().next().value);
    const standard=value.replaceAll('ϐ','β').replaceAll('ϲ','σ');
    cache.set(value,Promise.all([eulexis.analyse(standard),ctx.analyze(convert(standard,'greek','beta-code'),MorpheusOption.StrictCase)]));
  }
  return cache.get(value);
}
try{
 for(const entry of data.entries){
   stats.entries++;
   const p=parseBaillyArticle(entry),h=splitBaillyHead(entry.head);
   const candidates=[
     ...nominalCandidates(entry,p),
     ...recoverNominalEvidence(entry,p).direct.map(c=>({...c,head:h.base})),
     ...abbreviatedFutureCandidates(entry,p).map(c=>({...c,head:h.base,tense:'future',voice:c.voiceContext})),
     ...p.forms.map(f=>({...f,head:h.base,kind:'verb'}))
   ];
   for(const c of candidates){
     stats.candidates++;if(h.number!==null)stats.numberedCandidates++;
     inc(stats.byKind,c.kind==='genitive'?'genitive':c.tense);
     try{
       const [e,m]=await analyze(c.value);
       const a=compareEulexis(c,e),b=compareMorpheusGreek(c,m,s=>convert(s,'beta-code','greek'));
       inc(stats.agreement,agreement(a,b));inc(stats.eulexis,a.status);inc(stats.morpheus,b.status);
       if(e.some(r=>r.preverbes?.length))stats.compoundReadingCandidates++;
     }catch{stats.engineErrors++;}
   }
 }
 assert.equal(stats.entries,BAILLY_PIN.entries);
 console.log(JSON.stringify({...stats,warning:'Only lexical base and explicit traits compared. Dialect, compound reconstruction and homograph identity require review. No corpus articles emitted.'},null,2));
}finally{await ctx.close();library.close();}
