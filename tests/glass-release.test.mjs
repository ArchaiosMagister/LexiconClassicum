import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,writeFile,rm,stat} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {buildLexiconGlass} from '../scripts/build-lexicon-glass.mjs';
import {readStyle,wantsGlass,STYLE_KEY} from '../glass-src/adapter.js';
const root=fileURLToPath(new URL('../',import.meta.url));
test('optics defaults to classic and independent preferences',()=>{
 assert.equal(readStyle(),'classic');
 assert.equal(readStyle({getItem(){throw Error('disabled')}}),'classic');
 assert.equal(readStyle({getItem(key){assert.equal(key,STYLE_KEY);return 'glass';}}),'glass');
 assert.equal(readStyle({getItem(){return 'bad'}}),'classic');
 assert.equal(wantsGlass('auto',{motion:true}),false);
 assert.equal(wantsGlass('glass',{motion:true}),true);
 for(const key of ['transparency','contrast','forced'])assert.equal(wantsGlass('glass',{[key]:true}),false);
 assert.equal(wantsGlass('glass',{supported:false}),false);
});
test('release-only optics: deterministic verified local modules, shell and original engines preserved',async()=>{
 const work=await mkdtemp(join(tmpdir(),'lexicon-glass-test-'));
 try{
  const lock=JSON.parse(await readFile(join(root,'vendor/liquid-glass/upstream.json'),'utf8'));
  for(const e of lock.files){const bytes=await readFile(join(root,'vendor/liquid-glass',e.name));assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),e.gitBlob);}
  const html=await readFile(join(root,'index.html'),'utf8'),sw=await readFile(join(root,'sw.js'),'utf8');
  const original=sw.match(/const SHELL=(\[[^\]]+\])/)[1];
  assert.ok(!html.includes('data-lexicon-glass-picker'));
  await writeFile(join(work,'index.html'),html);await writeFile(join(work,'sw.js'),sw);
  const a=await buildLexiconGlass(work,root);
  assert.match(a.dir,/^glass-[a-f0-9]{16}$/);
  const built=await readFile(join(work,'index.html'),'utf8'),worker=await readFile(join(work,'sw.js'),'utf8');
  assert.match(built,/id="lexicon-glass-style"/);assert.match(built,/id="grc-glass-style"/);
  assert.ok(built.includes('./'+a.dir+'/adapter.js'));
  assert.ok(built.includes('./'+a.dir+'/lexicon.css'));
  assert.ok(worker.includes('const SHELL='+original.slice(0,-1)+','));
  assert.ok(worker.includes('-cristal-'+a.version));
  for(const path of a.additions){assert.ok((await stat(join(work,path))).isFile());assert.ok(worker.includes("'"+path+"'"));}
  for(const file of ['engine.js','dom-snapshot.js','surface.js','runtime.js','adapter.js','styles.css','lexicon.css','LICENSE.txt','upstream.json'])
   assert.ok(a.additions.includes('./'+a.dir+'/'+file));
  assert.equal(await readFile(join(root,'index.html'),'utf8'),html);
  assert.equal(await readFile(join(root,'sw.js'),'utf8'),sw);
  assert.match(worker,/MAGISTERGAFFIOT_ACTIVATE/);
  assert.match(worker,/magistergaffiot-bergamot-0\.4\.9/);
  assert.match(worker,/magistergaffiot-pdfjs-6\.0\.227/);
  await assert.rejects(buildLexiconGlass(work,root),/already present/);
 }finally{await rm(work,{recursive:true,force:true});}
});
