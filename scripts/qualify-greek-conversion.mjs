import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createGreekQueryResolver,foldGreekSearch,splitSearchNumber} from '../greek-query.mjs';
const root=resolve(process.argv[2]??'.lexicon-local/greek-conversion');
const manifest=JSON.parse(await readFile(join(root,'manifest.json'),'utf8'));
for(const f of manifest.files){
  const data=await readFile(join(root,f.path));assert.equal(data.length,f.size);assert.equal(createHash('sha256').update(data).digest('hex'),f.sha256);
}
const converter=await import(pathToFileURL(join(root,'esm/mod.js')));
const fixtures=[['a)/nqrwpos','ἄνθρωπος'],['fu/sis','φύσις'],['lu/omen','λύομεν'],['w(=|','ᾧ'],['lo/gos','λόγος'],['e)/labon','ἔλαβον'],['qeou=','θεοῦ'],['a)rxh/','ἀρχή'],['r(h/twr','ῥήτωρ']];
for(const [beta,greek] of fixtures){
  const actual=converter.convert(beta,'beta-code','greek');
  assert.equal(actual.normalize('NFC'),greek.normalize('NFC'),beta);
  assert.equal(converter.convert(converter.convert(greek,'greek','beta-code'),'beta-code','greek').normalize('NFC'),greek.normalize('NFC'),greek);
}
const entries=[{ordinal:0,head:'φύσις ¹'},{ordinal:1,head:'φύσις ²'},{ordinal:2,head:'ἄνθρωπος'},{ordinal:3,head:'λόγος'}];
const lookup={search(q){const h=splitSearchNumber(q);return {entries:entries.filter(e=>foldGreekSearch(splitSearchNumber(e.head).base)===foldGreekSearch(h.base)&&(!h.number||h.number===splitSearchNumber(e.head).number))};}};
const resolver=createGreekQueryResolver({converter,lookup,entries});
assert.deepEqual(resolver.search('fu/sis 2',{mode:'beta-code'}).entries.map(e=>e.entry.ordinal),[1]);
assert.deepEqual(resolver.search('phusis',{mode:'transliteration'}).entries.map(e=>e.entry.ordinal),[0,1]);
assert.deepEqual(resolver.search('anthropos',{mode:'transliteration'}).entries.map(e=>e.entry.ordinal),[2]);
assert.deepEqual(resolver.search('logos').entries.map(e=>e.entry.ordinal),[3]);
console.log(JSON.stringify({version:manifest.version,verifiedFiles:manifest.files.length,roundtrips:fixtures.length,resolverCases:4}));
