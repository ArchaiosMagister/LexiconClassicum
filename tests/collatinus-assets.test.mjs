import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {COLL_PINNED,verifyCollatinus,copyCollatinus} from '../scripts/collatinus-assets.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
test('Collatinus local retains every pinned blob and provenance',async()=>{
 await verifyCollatinus(root);
 const worker=await readFile(join(root,'morph-worker.js'),'utf8');
 for(const [name,size,sha] of COLL_PINNED.slice(0,4))
  assert.ok(worker.includes("['"+name+"',"+size+",'"+sha+"']"),name);
 assert.doesNotMatch(worker,/https?:\/\/|ThesaurusScriptorumLatinorum/);
 const dest=await mkdtemp(join(tmpdir(),'magister-collatinus-'));
 try{
  await copyCollatinus(root,dest);
  await verifyCollatinus(dest);
  assert.deepEqual((await readdir(join(dest,'vendor','collatinus'))).sort(),COLL_PINNED.map(x=>x[0]).sort());
 }finally{await rm(dest,{recursive:true,force:true});}
});
