// Explicit one-time installation, never a runtime network dependency.
import {createHash} from 'node:crypto';
import {mkdtemp,readFile,writeFile,mkdir,readdir,cp,rm,rename,stat} from 'node:fs/promises';
import {join,resolve,dirname} from 'node:path';
import {execFileSync} from 'node:child_process';
const version='1.0.0-rc.20';
const expected='i6kFQFcZYuqPph4BDU2FxB0O7i5LGK4Y1W5wR2WGQaQrZ49RGvAUW7sUkaruvNJZDSSt9QrqFZTeffPqzGIX9Q==';
const url='https://registry.npmjs.org/@humanities/greek-conversion/-/greek-conversion-'+version+'.tgz';
const out=resolve(process.argv[2]??'.lexicon-local/greek-conversion');
await mkdir(dirname(out),{recursive:true});
try{await stat(out);throw Error('Destination exists: '+out);}catch(e){if(e.code!=='ENOENT')throw e;}
const tmp=await mkdtemp(join(dirname(out),'.greek-conversion-'));
try{
  const response=await fetch(url,{signal:AbortSignal.timeout(60000)});
  if(!response.ok)throw Error('Package HTTP '+response.status);
  const bytes=Buffer.from(await response.arrayBuffer());
  if(bytes.length>10000000||createHash('sha512').update(bytes).digest('base64')!==expected)throw Error('Unexpected package digest');
  await writeFile(join(tmp,'source.tgz'),bytes);
  execFileSync('tar',['-xzf',join(tmp,'source.tgz'),'-C',tmp],{timeout:30000});
  const source=join(tmp,'package'),staged=join(tmp,'local');
  const p=JSON.parse(await readFile(join(source,'package.json'),'utf8'));
  if(p.name!=='@humanities/greek-conversion'||p.version!==version||p.license!=='MIT'||Object.keys(p.dependencies??{}).length)throw Error('Unexpected package metadata');
  await mkdir(staged);
  await cp(join(source,'esm'),join(staged,'esm'),{recursive:true});
  await cp(join(source,'LICENSE'),join(staged,'LICENSE'));
  await writeFile(join(staged,'package.json'),JSON.stringify({name:p.name,version,type:'module',license:p.license},null,2)+'\n');
  const files=[];
  for(const path of (await readdir(staged,{recursive:true,withFileTypes:true})).filter(x=>x.isFile()).map(x=>join(x.parentPath,x.name)).sort()){
    const data=await readFile(path);files.push({path:path.slice(staged.length+1).replaceAll('\\','/'),size:data.length,sha256:createHash('sha256').update(data).digest('hex')});
  }
  await writeFile(join(staged,'manifest.json'),JSON.stringify({version,source:url,integrity:'sha512-'+expected,license:'MIT',files},null,2)+'\n');
  await rename(staged,out);
  console.log(JSON.stringify({version,files:files.length,bytes:files.reduce((n,f)=>n+f.size,0)}));
}finally{await rm(tmp,{recursive:true,force:true});}
