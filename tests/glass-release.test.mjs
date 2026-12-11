import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,writeFile,rm,stat} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {buildLexiconGlass} from '../scripts/build-lexicon-glass.mjs';
import {readStyle,wantsGlass,STYLE_KEY,privateSnapshot,contrastRatio,parseComputedColor,opticalAlpha,springCurve,arriveFrames,TOAST_ARRIVE,MAX_OPTICS,MAX_MOTIONS,MAX_RIMS} from '../glass-src/adapter.js';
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

test('optical textures contain no real DOM, query, article or user data',()=>{
 const forbidden=new Proxy({}, {get(){throw Error('Private DOM read');}});
 const ops=[],ctx={createLinearGradient(...args){ops.push(args);return {addColorStop(...stop){ops.push(stop)}}},save(){},restore(){},fillRect(...args){ops.push(args)}};
 const texture=privateSnapshot(()=> 'light',()=> 'grc');
 texture.drawDom(ctx,forbidden,{origin:{width:120,height:40}});
 texture.drawAround(ctx,forbidden,{width:120,height:40},12);
 assert.ok(ops.some(x=>x.join(',')==='0,0,120,40'));
 assert.ok(ops.some(x=>x.join(',')==='-12,-12,144,64'));
 assert.equal(ops.length,12);
 assert.deepEqual([MAX_OPTICS,MAX_MOTIONS,MAX_RIMS],[6,6,2]);
});
test('native ink remains legible over extreme optical highlights and shadows',()=>{
 for(const [ink,bg] of [[[23,88,63,1],[244,246,242,1]],[[161,219,185,1],[18,23,18,1]],[[255,255,255,1],[23,88,63,1]],[[32,40,44,1],[235,242,251,1]]]){
  const a=opticalAlpha(ink,bg);assert.ok(a>0&&a<=.65);
  for(const extreme of [0,255])assert.ok(contrastRatio(ink,bg.slice(0,3).map(v=>v*(1-a)+extreme*a))>=4.5);
 }
 assert.equal(opticalAlpha([128,128,128,1],[140,140,140,1]),0);
});
test('spring samples settle without moving native editor fields',()=>{
 const step=(state,target)=>{state.x+=(target-state.x)*.3;};
 assert.match(springCurve(step,{}),/^linear\(0\.00000,/);
 const frames=arriveFrames(step,{},{});assert.deepEqual(frames.at(-1),{opacity:1});
 assert.ok(frames.every(frame=>!('transform'in frame)&&frame.opacity>=.84&&frame.opacity<=1));
 assert.equal(arriveFrames(step,{}, {translate:true}).at(-1).transform,'none');
});
test('compiled optics preserve native backgrounds and clipped decorative hit areas',async()=>{
 const css=await readFile(join(root,'glass-src/lexicon.css'),'utf8'),adapter=await readFile(join(root,'glass-src/adapter.js'),'utf8');
 assert.match(adapter,/mountGlassSurface\(host,kind,gpu,api,snapshot,/);
 assert.match(adapter,/clip\.inert=true/);
 assert.doesNotMatch(adapter,/import .*dom-snapshot|fetch\(|\.innerHTML\s*=|startViewTransition\(|preventDefault\(/);
 assert.doesNotMatch(css,/background:transparent!important/);
 assert.match(css,/contain:paint;pointer-events:none/);
 assert.match(css,/opacity:var\(--lex-optical-alpha,0\)/);
});

test('CSSOM sRGB color-mix retains the original contrast gate',()=>{
 assert.deepEqual(parseComputedColor('color(srgb .8 .4 1 / 50%)'),[204,102,255,.5]);
 assert.deepEqual(parseComputedColor('rgb(100% 0% 50% / 25%)'),[255,0,127.5,.25]);
 assert.deepEqual(parseComputedColor('rgba(10,20,30,.5)'),[10,20,30,.5]);
 for(const invalid of ['color(display-p3 1 1 1)','color(srgb 1.1 0 0)','rgb(0 0)','rgba(0 0 0 / 2)'])assert.equal(parseComputedColor(invalid),null);
 const ink=parseComputedColor('rgb(32,61,55)'),bg=parseComputedColor('color(srgb .98 .98 .96)');
 const a=opticalAlpha(ink,bg);assert.ok(a>0&&a<=.65);
 for(const extreme of [0,255])assert.ok(contrastRatio(ink,bg.slice(0,3).map(v=>v*(1-a)+extreme*a))>=4.5);
 assert.equal(opticalAlpha(ink,parseComputedColor('color(srgb .98 .98 .96 / .5)')),0);
});


test('notice arrival uses the original GlassToast spring',()=>{
 assert.deepEqual(TOAST_ARRIVE,{omega:16,zeta:.6});
 const surface=readFile(join(root,'glass-src/surface.js'),'utf8');
 return surface.then(code=>{assert.match(code,/export function createOpticalPull/);assert.match(code,/pointerType/);assert.doesNotMatch(code,/\.style\.translate\s*=|\.style\.scale\s*=/);});
});


test('idle pointer events do not wake the compiled optical surface',async()=>{
 const code=await readFile(join(root,'glass-src/surface.js'),'utf8');
 const helper=code.slice(code.indexOf('export function createOpticalPull'),code.indexOf('// Upstream GlassLayer PULSE=.16.')).replace('export function','function');
 const create=new Function(helper+'\nreturn createOpticalPull;')();
 const gel=create({PULL:{on:true}});
 assert.equal(gel.release(1),false);
 gel.begin(1,20,20,{left:0,top:0,width:44,height:44});
 assert.equal(gel.move(1,20,20),false);
 assert.equal(gel.move(2,100,20),false);
 assert.equal(gel.move(1,100,20),true);
 assert.equal(gel.move(1,100,20),false);
 assert.equal(gel.release(2),false);assert.equal(gel.release(1),true);assert.equal(gel.release(1),false);
});


test('short touch feedback is cancelled by movement or cancellation',async()=>{
 const code=await readFile(join(root,'glass-src/surface.js'),'utf8');
 const helper=code.slice(code.indexOf('export const TOUCH_PULSE'),code.indexOf('export function mountGlassSurface')).replaceAll('export ','');
 const {createTouchTap,TOUCH_PULSE}=new Function(helper+'\nreturn {createTouchTap,TOUCH_PULSE};')();
assert.equal(TOUCH_PULSE,.16);
const tap=createTouchTap(),tapRect={left:0,top:0,right:44,bottom:44};
tap.begin(1,20,20,tapRect);tap.move(2,100,100);assert.equal(tap.finish(2,20,20,tapRect),false);assert.equal(tap.finish(1,21,21,tapRect),true);
assert.equal(tap.finish(1,21,21,tapRect),false);
tap.begin(1,20,20,tapRect);tap.move(1,20,40);assert.equal(tap.finish(1,20,20,tapRect),false);
tap.begin(1,20,20,tapRect);tap.cancel(1);assert.equal(tap.finish(1,20,20,tapRect),false);
tap.begin(1,43,20,tapRect);assert.equal(tap.finish(1,45,20,tapRect),false);
tap.begin(1,20,20,tapRect);tap.cancel();assert.equal(tap.finish(1,20,20,tapRect),false);
});
