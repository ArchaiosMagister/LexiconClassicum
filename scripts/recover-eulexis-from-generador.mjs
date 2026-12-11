// Recover the existing private Eulexis package from the exact Generador
// assets already preserved by the owner. No network, no published artifact.
import {readFile,writeFile,stat} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {EULEXIS_SOURCE,EULEXIS_SCHEMA,EULEXIS_PATHS,EULEXIS_PACK_PIN} from '../eulexis-pack-pin.mjs';
import {validateEulexisData} from '../eulexis-data.mjs';
const sha256=b=>createHash('sha256').update(b).digest('hex');
const gitSha=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const decoder=new TextDecoder('utf-8',{fatal:true});
export const HOST_PIN=Object.freeze({
 repository:'ArchaiosMagister/GeneradorExamenes',
 revision:'c8ee78ed5314a50c0baca1116acd4c464507bdf1',
 manifest:'7d87cb0a141b7768c44b1504521f70595bd9f3a1',
 bytes:40037
});
const root=fileURLToPath(new URL('../',import.meta.url));
export function stripHostGreekRows(text,shard){
 assert(Number.isInteger(shard)&&shard>=0&&shard<32,'Invalid shard');
 const ids=new Set(),out=[];
 for(const raw of text.split(/\r?\n/u)){
  if(!raw)continue;
  const fields=raw.split('\t'),[id,beta,lang,gloss,frequency,regime,citation]=fields;
  assert(fields.length===7&&/^[0-9a-z]+$/u.test(id)&&beta&&!lang&&!gloss&&!regime,'Unexpected host lemma supplements');
  const n=parseInt(id,36);
  assert(Number.isSafeInteger(n)&&n>=0&&n.toString(36)===id&&n%32===shard&&!ids.has(n),'Invalid host lemma ID');
  ids.add(n);out.push([id,beta,'','','0','',''].join('\t'));
 }
 return {text:out.join('\n')+'\n',count:ids.size};
}
async function boundedRead(path,size){
 const info=await stat(path);assert(info.isFile()&&info.size===size,'Unexpected asset size: '+path);
 const bytes=await readFile(path);assert.equal(bytes.length,size);return bytes;
}
export async function recoverPackage(hostRoot){
 const dir=join(resolve(hostRoot),'vendor/morphology'),raw=await boundedRead(join(dir,'manifest.json'),HOST_PIN.bytes);
 assert.equal(gitSha(raw),HOST_PIN.manifest,'Host manifest changed');
 const m=JSON.parse(decoder.decode(raw)).greek;
 assert.equal(m.repository,'genuensis/lector-griego');assert.equal(m.revision,EULEXIS_SOURCE);
 const original=JSON.parse(await readFile(join(root,'vendor/eulexis/source-manifest.json'),'utf8'));
 assert.equal(original.commit,EULEXIS_SOURCE);
 const upstream=new Map(original.files.map(f=>[f.path,f]));
 const needed=['greek.js',...EULEXIS_PATHS.filter(p=>p!=='data/meta.json').map(p=>p+'.gz')];
 assert.deepEqual(Object.keys(m.files).sort(),needed.sort(),'Host file inventory changed');
 async function verified(path){
  const pin=m.files[path];
  assert(pin&&Number.isInteger(pin.bytes)&&pin.bytes>0&&pin.bytes<1024*1024&&/^[a-f0-9]{64}$/u.test(pin.sha256),'Invalid compressed pin');
  const b=await boundedRead(join(dir,'greek',path),pin.bytes);
  assert.equal(sha256(b),pin.sha256,'Host resource hash changed: '+path);
  return path.endsWith('.gz')?gunzipSync(b,{maxOutputLength:1024*1024}):b;
 }
 const sourceJS=await verified('greek.js'),js=upstream.get('greek.js');
 assert.equal(sourceJS.length,js.size);assert.equal(gitSha(sourceJS),js.gitSha);
 let lemmaRows=0;const files=[];
 for(const path of EULEXIS_PATHS){
  const p=upstream.get(path);assert(p,'Missing original pin');
  let bytes=path==='data/meta.json'?Buffer.from('{"n": 98518}','utf8'):await verified(path+'.gz');
  if(p.mode==='verbatim'){
   assert.equal(bytes.length,p.size,'Original size mismatch: '+path);
   assert.equal(gitSha(bytes),p.gitSha,'Original blob mismatch: '+path);
  }else if(p.mode==='lemma-id-beta-only'){
   const shard=Number(path.match(/\/(\d+)\.txt$/u)[1]);
   const stripped=stripHostGreekRows(decoder.decode(bytes),shard);
   lemmaRows+=stripped.count;bytes=Buffer.from(stripped.text,'utf8');
  }else throw Error('Unsupported original asset mode');
  files.push({path,text:decoder.decode(bytes)});
 }
 const data={schema:EULEXIS_SCHEMA,sourceCommit:EULEXIS_SOURCE,files};
 const validated=validateEulexisData(data);
 assert.equal(validated.lemmas,lemmaRows);
 const bytes=Buffer.from(JSON.stringify(data)+'\n');
 assert.equal(bytes.length,EULEXIS_PACK_PIN.size,'Recovered private package length differs');
 assert.equal(sha256(bytes),EULEXIS_PACK_PIN.sha256,'Recovered private package differs');
 return {bytes,report:{hostRevision:HOST_PIN.revision,sourceRevision:EULEXIS_SOURCE,packageBytes:bytes.length,packageSha256:sha256(bytes),files:files.length,lemmas:lemmaRows,exact:true}};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 if(!process.argv[2]||!process.argv[3])throw Error('Usage: node scripts/recover-eulexis-from-generador.mjs <local Generador checkout> <private output JSON>');
 const {bytes,report}=await recoverPackage(process.argv[2]);
 await writeFile(resolve(process.argv[3]),bytes,{flag:'wx'});
 console.log(JSON.stringify(report));
}
