// Temporary public host fixture only. Never write to the source repository.
import assert from 'node:assert/strict';
import {readFile,writeFile,cp,access,mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {LEXICON_VERSION,LEXICON_SCHEMA} from '../lexicon-classicum.mjs';
const [hostArg,coreArg]=process.argv.slice(2);
if(!hostArg||!coreArg)throw Error('Usage: host fixture core');
const host=resolve(hostArg),core=resolve(coreArg),tests=join(host,'tests');
const pin='68babcafd6c059ad890a699433407be003f96cea';
assert.equal(execFileSync('git',['rev-parse','HEAD'],{cwd:host,encoding:'utf8'}).trim(),pin);
const manifest=JSON.parse(await readFile(join(core,'core-assets.json'),'utf8'));
assert.equal(manifest.version,LEXICON_VERSION);assert.equal(manifest.schema,LEXICON_SCHEMA);assert.equal(manifest.privateDataIncluded,false);
for(const f of manifest.files){
 const data=await readFile(join(core,f.path));
 assert.equal(data.length,f.bytes);assert.equal(createHash('sha256').update(data).digest('hex'),f.sha256);
}
for(const module of ['examinator','cuaderno-integrado']){
 const dest=join(host,'dist','modulos',module,'lexicon-core');
 assert.equal(await access(dest).then(()=>true,()=>false),false);
 await mkdir(dest,{recursive:true});await cp(core,dest,{recursive:true});
}
await writeFile(join(tests,'lexicon-portable-probe.mjs'),await readFile(new URL('./scrinium-portable-probe.mjs',import.meta.url)),{flag:'wx'});
function addProbe(source,anchor){
 assert.equal(source.split(anchor).length,2,'Pinned host anchor changed: '+anchor);
 return source.replace(anchor,anchor+'\n  await probeLexicon(frame);');
}
let lexical=await readFile(join(tests,'scrinium-lexico.spec.mjs'),'utf8');
lexical="import {probeLexicon} from './lexicon-portable-probe.mjs';\n"+lexical;
lexical=addProbe(lexical,"await expect.poll(() => body.evaluate(() => M.S.scriniumLexical?.[0]?.state.accepted.length)).toBe(1);");
lexical=addProbe(lexical,"await lexical.getByRole('button', { name: 'Confirmar en vocabulario' }).click();");
await writeFile(join(tests,'lexicon-parity-expressions.spec.mjs'),lexical,{flag:'wx'});
let verbs=await readFile(join(tests,'verb-headwords.spec.mjs'),'utf8');
verbs="import {probeLexicon} from './lexicon-portable-probe.mjs';\n"+verbs;
verbs=addProbe(verbs,"await expect(row.locator('.vsave')).toContainText('Guardada');");
verbs=addProbe(verbs,"await expect(row.locator('.edition-vocab-save')).toHaveAttribute('data-save-state','saved');");
await writeFile(join(tests,'lexicon-parity-verbs.spec.mjs'),verbs,{flag:'wx'});
const config="import base from './playwright.config.mjs';\nexport default {...base,testMatch:'**/lexicon-parity-*.spec.mjs',timeout:120000,projects:[{name:'chromium',use:{browserName:'chromium',viewport:{width:820,height:1180},hasTouch:true}},{name:'webkit',use:{browserName:'webkit',viewport:{width:820,height:1180},hasTouch:true}}]};\n";
await writeFile(join(host,'playwright.lexicon-parity.config.mjs'),config,{flag:'wx'});
console.log(JSON.stringify({host:pin,portable:manifest.version,editors:2,fixtureSpecs:2,privateDataIncluded:false}));
