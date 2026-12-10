import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {packCore,RUNTIME,AUXILIARY} from '../scripts/package-core.mjs';
test('portable package copies only explicit code and verified assets; all imports exist',async()=>{
 const root=await mkdtemp(join(tmpdir(),'lexicon-core-test-')),out=join(root,'lexicon-core');
 try{
  const result=await packCore(out),manifest=JSON.parse(await readFile(join(out,'core-assets.json'),'utf8'));
  assert.equal(result.version,'0.2.0');assert.equal(manifest.privateDataIncluded,false);
  const names=(await readdir(out,{recursive:true,withFileTypes:true})).filter(f=>f.isFile()).map(f=>join(f.parentPath,f.name).slice(out.length+1).replaceAll('\\','/')).sort();
  assert.deepEqual(names,[...manifest.files.map(f=>f.path),'core-assets.json'].sort());
  assert.deepEqual(manifest.shell,[...RUNTIME,'core-assets.json'].sort());
  for(const f of manifest.files){
    const bytes=await readFile(join(out,f.path));
    assert.equal(bytes.length,f.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),f.sha256);
    assert.ok(!/(?:^|\/)(?:bailly\.json|gaffiot\.json|eulexis-local\.json|data\/|\.lexicon-local\/)/u.test(f.path),f.path);
    if(f.path.endsWith('.mjs'))for(const m of bytes.toString('utf8').matchAll(/^import\s+(?:.*?\s+from\s+)?['"](\.[^'"]+)['"]/gm)){
      const imported=resolve(dirname(join(out,f.path)),m[1]);assert.ok(imported.startsWith(out+'/'));await readFile(imported);
    }
  }
  await assert.rejects(packCore(out),/exists/);
  await assert.rejects(packCore(join(root,'wrong')),/named lexicon-core/);
 }finally{await rm(root,{recursive:true,force:true});}
});
test('combined distribution contains the facade, all workers and Morpheus notices',async()=>{
 const root=await mkdtemp(join(tmpdir(),'lexicon-classicum-test-')),out=join(root,'lexicon-core');
 try{
  await packCore(out,{complete:true});
  const manifest=JSON.parse(await readFile(join(out,'core-assets.json'),'utf8'));
  assert.equal(manifest.schema,'lexicon-classicum/1');assert.equal(manifest.version,'1.0.0-rc.10');
  assert(manifest.shell.includes(manifest.entry));assert.equal(manifest.privateDataIncluded,false);
  for(const name of ['latin-paradigms-worker.js','greek-paradigms-worker.mjs','morpheus-worker.mjs','portable-analysis.mjs','portable-glosses.mjs','online-translation.mjs','bergamot.mjs','portable-identity.mjs','portable-greek-citation.mjs'])assert(manifest.shell.includes(name));
  for(const {path,sha256} of manifest.files){
   const bytes=await readFile(join(out,path));
   assert.equal(createHash('sha256').update(bytes).digest('hex'),sha256);
   assert.doesNotMatch(path,/\.lcmorph$|(?:bailly|gaffiot|eulexis-local)\.json$/u);
  }
  await readFile(join(out,'vendor/morpheus/libmorpheus-data-NOTICE'));
 }finally{await rm(root,{recursive:true,force:true});}
});
