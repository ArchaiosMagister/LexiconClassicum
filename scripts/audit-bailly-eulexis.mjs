// Private local-only comparison with original morphology tags and compound candidates.
// Run with the two verified local JSON files. Only aggregate counts go to stdout.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {BAILLY_PIN} from '../bailly-install.mjs';
import {prepareEulexisData} from '../eulexis-data.mjs';
import {parseBaillyArticle,splitBaillyHead} from '../bailly-editorial.mjs';
import {nominalCandidates,abbreviatedFutureCandidates,recoverNominalEvidence} from '../bailly-candidates.mjs';
import {compareBaillyReading} from '../greek-paradigm-audit.mjs';
const [baillyFile,eulexisFile]=process.argv.slice(2);
if(!baillyFile||!eulexisFile)throw Error('Usage: node scripts/audit-bailly-eulexis.mjs /private/bailly.json /private/eulexis-local.json');
const bytes=await readFile(baillyFile);assert.equal(bytes.length,BAILLY_PIN.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),BAILLY_PIN.sha256);
const bailly=JSON.parse(bytes.toString('utf8')),packed=await prepareEulexisData(await readFile(eulexisFile));
const files=new Map(packed.files.map(f=>[f.path,f.text]));
const require=createRequire(import.meta.url),{GreekCore}=require('../vendor/eulexis/greek-tagged.js');
const engine=await new GreekCore(async path=>{if(!files.has(path))throw Error('Missing local resource');return files.get(path)}).init();
const stats={entries:0,candidateEntries:0,candidates:0,numberedEntries:0,byKind:{},byStatus:{},byEvidence:{},compoundWithTraits:0,compoundMultipleIdentities:0,directMultipleIdentities:0,engineErrors:0};
const inc=(m,k)=>m[k]=(m[k]??0)+1;
const cache=new Map();
async function analyze(value){
 const key=value.replaceAll('ϐ','β').replaceAll('ϲ','σ');
 if(!cache.has(key)){if(cache.size>=2048)cache.delete(cache.keys().next().value);cache.set(key,engine.analyse(key));}
 return cache.get(key);
}
for(const e of bailly.entries){
 stats.entries++;
 const p=parseBaillyArticle(e),h=splitBaillyHead(e.head);
 const c=[
  ...nominalCandidates(e,p).map(x=>({...x,evidence:'abbreviated-genitive'})),
  ...recoverNominalEvidence(e,p).direct.map(x=>({...x,head:h.base,evidence:'explicit-genitive'})),
  ...abbreviatedFutureCandidates(e,p).map(x=>({...x,head:h.base,kind:'verb',tense:'future',voice:x.voiceContext,evidence:'abbreviated-future'})),
  ...p.forms.map(x=>({...x,head:h.base,kind:'verb',evidence:'explicit-verb'}))
 ];
 if(c.length){stats.candidateEntries++;if(h.number!==null)stats.numberedEntries++;}
 for(const item of c){
  stats.candidates++;inc(stats.byKind,item.kind==='genitive'?'genitive':item.tense);inc(stats.byEvidence,item.evidence);
  try{
   const r=compareBaillyReading(item,await analyze(item.value));inc(stats.byStatus,r.status);
   if(r.compound.some(x=>x.traits))stats.compoundWithTraits++;
   if(new Set(r.compound.filter(x=>x.traits).map(x=>x.sourceId)).size>1)stats.compoundMultipleIdentities++;
   if(new Set(r.direct.filter(x=>x.traits).map(x=>x.sourceId)).size>1)stats.directMultipleIdentities++;
  }catch{stats.engineErrors++;}
 }
}
assert.equal(stats.entries,BAILLY_PIN.entries);
console.log(JSON.stringify({...stats,warning:'No article or candidate form emitted; exact surface and raw tags checked; compound spelling proposals are not lemma identities; all numbered identities remain unresolved across sources.'},null,2));
if(stats.engineErrors)process.exitCode=2;
