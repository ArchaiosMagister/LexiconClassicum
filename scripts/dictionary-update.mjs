import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,writeFile,rm,appendFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {setTimeout as delay} from 'node:timers/promises';
import {SOURCE,buildIndex,gitHash} from '../core.mjs';
import {BAILLY_PIN,partitionBailly} from '../bailly-install.mjs';
import {buildBaillyLookup} from '../bailly-editorial.mjs';
import {transitions} from '../dictionary-history.mjs';

const hash=b=>createHash('sha256').update(b).digest('hex');
const base='https://archaiosmagister.github.io/LexiconClassicum/build/reference/';
const api='https://api.github.com/repos/Gaffiot/digital-gaffiot-json/';
const license='774dfdc6224f6f8f5c2281c9d6f22a5662e5348dd2c783c00507cc1d6db9957b';
async function download(url){
  for(let n=0;;n++){
    try{
      const response=await fetch(url,{signal:AbortSignal.timeout(90000)});
      if(!response.ok)throw Error(url+' · HTTP '+response.status);
      const bytes=Buffer.from(await response.arrayBuffer());
      assert(bytes.length>0&&bytes.length<100_000_000,'Tamaño inesperado');
      return bytes;
    }catch(error){
      if(n===2)throw error;
      await delay(3000*(n+1));
    }
  }
}
async function published(name,pin){
  const bytes=gunzipSync(await download(base+name+'.json.gz'),{maxOutputLength:pin.bytes});
  assert.equal(hash(bytes),pin.sha256,'La edición publicada no coincide con main');
  return JSON.parse(bytes);
}

// Only a unique spelling (or an unchanged homograph) can carry a saved ordinal.
export function compareArticles(before,after,head,body){
  assert(after.length>=before.length,'Se han perdido entradas');
  const index=new Map(),seen=new Set(),duplicates=new Set();
  for(const [i,row] of after.entries()){
    const key=head(row);
    assert(key?.trim(),'Lema vacío');
    if(!index.has(key))index.set(key,[]);
    index.get(key).push(i);
  }
  for(const row of before){
    if(seen.has(head(row)))duplicates.add(head(row));
    seen.add(head(row));
  }
  const shifts=[],used=new Set();
  let offset=0;
  for(const [i,row] of before.entries()){
    const key=head(row),matches=index.get(key);
    assert(matches,'Falta una entrada anterior');
    let j=matches[0];
    if(matches.length>1||duplicates.has(key)){
      const same=matches.filter(k=>body(row)===body(after[k]));
      // Identical duplicated articles remain equivalent if their order is unchanged.
      assert(same.length===1||same.includes(i),'Homónimo ambiguo');
      j=same.includes(i)?i:same[0];
    }
    assert(!used.has(j),'Correspondencia no unívoca');
    used.add(j);
    assert(!body(row).trim()||body(after[j]).trim(),'Artículo vaciado');
    if(j-i!==offset){offset=j-i;shifts.push([i,offset]);}
  }
  after.forEach((row,i)=>{if(!used.has(i))assert(body(row).trim(),'Artículo nuevo vacío');});
  return shifts;
}

export function checkGaffiotTree(tree){
  assert.deepEqual(tree.map(f=>f.name).sort(),['README.md','gaffiot.json'],'Revisar los archivos de licencia de Gaffiot');
  assert.equal(tree.find(f=>f.name==='README.md').sha,'fbabc66b9350dacca459e34dc3297b1d3095a518','Revisar licencia de Gaffiot');
  const sha=tree.find(f=>f.name==='gaffiot.json').sha;
  assert.match(sha,/^[a-f0-9]{40}$/u);
  return sha;
}

async function latin(){
  const commit=JSON.parse(await download(api+'commits/HEAD')).sha;
  assert.match(commit,/^[a-f0-9]{40}$/u);
  const sha=checkGaffiotTree(JSON.parse(await download(api+'contents?ref='+commit)));
  if(sha===SOURCE.sha)return;
  const url='https://raw.githubusercontent.com/Gaffiot/digital-gaffiot-json/'+commit+'/gaffiot.json';
  const bytes=await download(url);
  assert.equal(await gitHash(bytes),sha);
  const rows=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  const lookup=buildIndex(rows);
  for(const q of ['aqua','amo','proelium'])assert(lookup.search(q).exactCount);
  const shifts=compareArticles(await published('gaffiot',SOURCE),rows,r=>r.latin_raw,r=>r.french);
  return {pin:{url,bytes:bytes.length,sha,entries:rows.length,sha256:hash(bytes)},shifts};
}

export function checkBailly(data,old,archiveSha256){
  assert.equal(data.license_files?.length,1,'Licencia de Bailly inesperada');
  assert.equal(hash(data.license_files[0].text),license,'Revisar licencia de Bailly');
  const {date,description}=data.metadata;
  assert.equal(data.metadata.version,old.metadata.version,'Cambio de formato StarDict');
  assert.equal(data.bibliography.metadata.version,old.bibliography.metadata.version,'Cambio de formato bibliográfico');
  assert.match(date,/^\d{4}\.\d{2}\.\d{2}$/u);
  assert(date>=BAILLY_PIN.date,'Fecha anterior a la publicada');
  const version=description.match(/vers\.\s*(\d+\.\d+(?:\.\d+)?)/u)?.[1];
  assert(version&&description.replace('vers. '+version,'vers. '+BAILLY_PIN.version)===old.metadata.description,'Revisar edición o licencia de Bailly');
  const pin={archiveSha256,entries:data.entries.length,bibliography:data.bibliography.entries.length,date,version};
  const parsed=partitionBailly(data,pin);
  const lookup=buildBaillyLookup(parsed.headers,parsed.synonyms);
  for(const q of ['λόγος','ἄνθρωπος'])assert(lookup.search(q).entries.length);
  const compare=(a,b)=>compareArticles(a.entries,b.entries,r=>r.head,r=>r.fields[0].text);
  compare(old.bibliography,data.bibliography);
  return {pin,shifts:compare(old,data)};
}
async function greek(){
  const archive=await download('https://chaerephon.e-monsite.com/medias/files/bailly.zip');
  const archiveSha256=hash(archive);
  if(archiveSha256===BAILLY_PIN.archiveSha256)return;
  const dir=await mkdtemp(join(tmpdir(),'lexicon-bailly-'));
  try{
    const zip=join(dir,'bailly.zip'),out=join(dir,'bailly.json');
    await writeFile(zip,archive);
    execFileSync('python3',['scripts/convert-bailly.py',zip,out],{timeout:120000});
    const bytes=await readFile(out);
    const result=checkBailly(JSON.parse(bytes),await published('bailly',BAILLY_PIN),archiveSha256);
    return {...result,pin:{...result.pin,sha256:hash(bytes),bytes:bytes.length}};
  }finally{await rm(dir,{recursive:true,force:true});}
}

export async function saveEditions(la,grc){
  const next=la?.pin??SOURCE,bailly=grc?.pin??BAILLY_PIN;
  const history=[...transitions];
  if(la)history.push({lang:'la',from:SOURCE.sha,to:next.sha,shifts:la.shifts});
  if(grc)history.push({lang:'grc',from:BAILLY_PIN.sha256,to:bailly.sha256,shifts:grc.shifts});
  for(const t of history)assert(!history.some(h=>h.lang===t.lang&&h.from===t.to),'Revisión ya superada');
  const code=(name,obj)=>'export const '+name+'=Object.freeze('+JSON.stringify(obj,null,2)+');\n';
  const sw=await readFile('sw.js','utf8');
  const cache=sw.replace(/-[a-f0-9]{8}-[a-f0-9]{8}:/u,'-'+next.sha.slice(0,8)+'-'+bailly.sha256.slice(0,8)+':');
  assert.notEqual(cache,sw,'Falta actualizar la caché');
  await writeFile('dictionary-pins.mjs',code('SOURCE',next)+code('BAILLY_PIN',bailly));
  await writeFile('dictionary-history.mjs','export const transitions='+JSON.stringify(history)+';\n');
  await writeFile('sw.js',cache);
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [la,grc]=await Promise.all([latin(),greek()]);
  const changed=Boolean(la||grc);
  if(changed)await saveEditions(la,grc);
  const summary='Gaffiot: '+(la?.pin.sha??'sin cambios')+' · Bailly: '+(grc?.pin.date??'sin cambios');
  console.log(summary);
  if(process.env.GITHUB_STEP_SUMMARY)await appendFile(process.env.GITHUB_STEP_SUMMARY,summary+'\n');
  if(process.env.GITHUB_OUTPUT)await appendFile(process.env.GITHUB_OUTPUT,'changed='+changed+'\n');
}
