import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {publishAssets} from '../scripts/publish-assets.mjs';
test('publish copies nested resources and does not overwrite an existing destination',async()=>{
  const root=await mkdtemp(join(tmpdir(),'gaffiot-assets-test-'));
  try{
    const staging=join(root,'staging'),out=join(root,'build','bergamot');
    await mkdir(join(staging,'models'),{recursive:true});
    await writeFile(join(staging,'assets.json'),'{}');
    await writeFile(join(staging,'models','fixture.bin'),Buffer.from([1,2,3]));
    await publishAssets(staging,out);
    assert.equal(await readFile(join(out,'assets.json'),'utf8'),'{}');
    assert.deepEqual(await readFile(join(out,'models','fixture.bin')),Buffer.from([1,2,3]));
    await writeFile(join(out,'assets.json'),'existing');
    await assert.rejects(publishAssets(staging,out),{code:'EEXIST'});
    assert.equal(await readFile(join(out,'assets.json'),'utf8'),'existing');
    const incomplete=join(root,'incomplete');
    await assert.rejects(publishAssets(join(root,'missing'),incomplete),{code:'ENOENT'});
    await assert.rejects(stat(incomplete),{code:'ENOENT'});
  }finally{await rm(root,{recursive:true,force:true});}
});
