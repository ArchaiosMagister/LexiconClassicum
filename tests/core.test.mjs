import test from 'node:test';
import assert from 'node:assert/strict';
import {fold,key,buildIndex,inspect,parseGaffiotMarkup,makeSections,flattenSections,plain,splitEditorialBlocks} from '../core.mjs';
const row=(id,head)=>({id,latin_raw:head,latin:head,french:'synthetic'});
const data=[row(1,'1 lĕgo'),row(1,'2 lĕgo'),row(3,'lēx'),row(4,'prœlium'),row(5,'? praefero')];
test('normalization preserves source; homographs and duplicate IDs survive',()=>{
  const idx=buildIndex(data);
  assert.equal(fold('PRŒLIŪM'),'proelium');
  assert.equal(key('1 lĕgo'),'lego');
  assert.deepEqual(idx.search('lego').hits.map(x=>x.ordinal),[0,1]);
  assert.equal(idx.entry(0).latin_raw,'1 lĕgo');
  assert.equal(idx.search('proelium').hits[0].ordinal,3);
  assert.equal(idx.search('praefero').hits[0].ordinal,4);
});
test('all morphology readings preserved, unresolved candidates explicit',()=>{
  const idx=buildIndex(data);
  const out=idx.search('legis',[{lemma:'lex',morphos:['gen.']},{lemma:'lego',morphos:['2nd']},{lemma:'absens'}]);
  assert.deepEqual(out.hits.map(x=>x.ordinal),[2,0,1]);
  assert.equal(out.unmatched[0].lemma,'absens');
  assert.equal(out.hits[0].readings[0].morphos[0],'gen.');
  assert.equal(idx.search('prae').hits[0].kind,'prefijo');
});
test('dictionary validation rejects malformed inputs',()=>{assert.throws(()=>inspect({}));assert.throws(()=>inspect([{id:1,latin_raw:'a'}]));});
test('marked hierarchy is lossless at the token level',()=>{
  const raw='Intro \\rub{I} \\pp{1} \\lat{a b}: test \\qq{a)} sous || \\pp{2} fin \\rub{II} nouveau';
  const tokens=parseGaffiotMarkup(raw),tree=makeSections(tokens);
  assert.equal(tree.children.length,2);
  assert.equal(tree.children[0].children.length,2);
  assert.equal(tree.children[0].children[0].children.length,1);
  assert.deepEqual(flattenSections(tree),tokens);
});
test('unknown and malformed syntax retains text; HTML remains data',()=>{
  assert.equal(plain(parseGaffiotMarkup('\\future{<img src=x>}')),'<img src=x>');
  assert.equal(plain(parseGaffiotMarkup('\\lat{incomplete')),'\\lat{incomplete');
  assert.equal(plain(parseGaffiotMarkup('\\lat{āmo} || \\aut{Cic.}')),'āmo  ‖  Cic.');
});

test('visual blocks preserve explicit boundaries, order and nested markup',()=>{
  const tokens=parseGaffiotMarkup('\\lat{exemplum || aliud}: glose || \\aut{Cic.}\\par fin ||');
  const blocks=splitEditorialBlocks(tokens);
  assert.deepEqual(blocks.map(b=>b.boundary?.type??null),[null,'separator','break','separator']);
  assert.deepEqual(blocks.flatMap(b=>b.boundary?[b.boundary,...b.tokens]:b.tokens),tokens);
  assert.equal(plain(blocks[0].tokens),'exemplum  ‖  aliud: glose ');
  assert.deepEqual(splitEditorialBlocks([]),[{boundary:null,tokens:[]}]);
});
