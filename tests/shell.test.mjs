import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
const read=path=>readFileSync(new URL('../'+path,import.meta.url));
const text=path=>read(path).toString('utf8');
const expected={
  "GentiumPlus-Regular.ttf": "42cbe62ce01b975c209574c646796aea3ace9806",
  "GentiumPlus-Italic.ttf": "47461fc0516b658d7ed8697049e6e4fa61decbd7",
  "GentiumPlus-Bold.ttf": "0fddfd52c852cf5149c6153c846bbc5cd3bdb877",
  "GentiumPlus-BoldItalic.ttf": "fcfc5328b990649b8c48331ec52ca561a1bbe313",
  "OFL.txt": "5a7a2dd8330a6d5bd70468ca98c69fe8c0d73b3c"
};
test('all offline shell files exist and Gentium binaries match upstream',()=>{
  const sw=text('sw.js');
  const shell=sw.match(/const SHELL=(\[[^\]]+\])/)[1];
  const paths=[...shell.matchAll(/'([^']+)'/g)].map(m=>m[1]);
  for(const path of paths)assert.ok(existsSync(new URL('../'+path,import.meta.url)),path);
  for(const [name,sha] of Object.entries(expected)){
    const path='fonts/'+name,bytes=read(path);
    assert.ok(paths.includes('./'+path),path);
    assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),sha);
  }
});
test('font selection references every bundled face and matching preference',()=>{
  const css=text('style.css'),html=text('index.html'),app=text('app.mjs');
  for(const name of Object.keys(expected).filter(n=>n.endsWith('.ttf')))assert.ok(css.includes('./fonts/'+name));
  assert.match(css,/html\[data-font=gentium\]/);
  assert.match(html,/<select id="reading-font">/);
  assert.ok(html.includes('value="gentium"'));
  assert.ok(app.includes("preference('font',font)"));
  assert.ok(app.includes("setReadingFont(preference('font'))"));
});

test('Collatinus is lazy, automatically falls back, and caches verified resources',()=>{
  const app=text('app.mjs'),html=text('index.html'),worker=text('morph-worker.js');
  assert.match(html,/type="button" id="search-morph"/);
  assert.ok(!html.includes('morph-install'));
  assert.ok(!app.includes("morph('status')"));
  assert.ok(!app.includes('morphInstalled'));
  assert.match(app, /search\(\{useMorph:true\}\)/);
  assert.match(app, /if\(!back&&!exactOnly&&word&&\(useMorph\|\|result\.exactCount===0\)\)/);
  assert.match(worker,/lexicon-collatinus-fs:/);
  assert.match(worker,/shim\.split\(needle\)\.length!==2/);
  assert.match(worker,/const isolated=shim\.replace/);
  assert.match(worker,/await loadLocal\(\)/);
  assert.match(worker,/cache\.put\(marker/);
  assert.match(worker,/await verified\(local\)/);
  assert.match(worker,/new URL\('\.\/vendor\/collatinus\/',self\.location\.href\)/);
  assert.doesNotMatch(worker,/raw\.githubusercontent|ThesaurusScriptorumLatinorum/);
  assert.doesNotMatch(text('sw.js'),/vendor\/collatinus\//);
});

test('installable manifest includes genuine PNG icons with the declared dimensions',()=>{
  const manifest=JSON.parse(text('manifest.webmanifest'));
  for(const n of [192,512]){
    const path='icon-'+n+'.png',bytes=read(path);
    assert.ok(manifest.icons.some(i=>i.src==='./'+path&&i.sizes===n+'x'+n&&i.type==='image/png'));
    assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    assert.equal(bytes.readUInt32BE(16),n);assert.equal(bytes.readUInt32BE(20),n);
    assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),n===192?'aee07a35a5874380128beb4c116e9838302d71e3':'f28b2f34d4a0480e8a50ffc3dcb0b1d9900624d5');
    assert.ok(text('sw.js').includes('./'+path));
  }
  assert.ok(text('index.html').includes('rel="apple-touch-icon"'));
});

test('main dictionary layout is flat and primary actions are present',()=>{
  const html=text('index.html'),css=text('style.css');
  assert.ok(!html.includes('lemma-card'));
  assert.ok(html.indexOf('id="search-form"')<html.indexOf('id="settings"'));
  for(const id of ['copy-head','copy-with-meaning','translate-open','local-page','sense-jump','find-toggle'])assert.ok(html.includes('id="'+id+'"'));
  assert.match(css,/\.workspace\.single-result #results-panel\{display:none\}/);
});
