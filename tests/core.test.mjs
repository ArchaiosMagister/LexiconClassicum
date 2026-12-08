import test from 'node:test';
import assert from 'node:assert/strict';
import {fold,key,buildIndex,inspect,parseGaffiotMarkup,makeSections,flattenSections,plain,splitEditorialBlocks,splitCitations,scan1934Url,crossReferenceTarget,tokenPresentation} from '../core.mjs';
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

test('classical quotation, reference and clear French continuation are grouped losslessly',()=>{
  const tokens=parseGaffiotMarkup('Sens : \\cl{ad urbem venire}\n\\aut{Cic.} \\oeuv{Fam.} \\refch{1, 2,}\nvenir à la ville ; \\cl{domum redire}\n\\aut{Liv.}');
  const runs=splitCitations(tokens);
  assert.deepEqual(runs.map(r=>r.kind),['inline','citation','citation']);
  assert.equal(plain(runs[1].quote),'ad urbem venire');
  assert.equal(plain(runs[1].gloss).trim(),'venir à la ville ;');
  assert.equal(runs[2].gloss.length,0);
  assert.deepEqual(runs.flatMap(r=>r.tokens),tokens);
});
test('ambiguous continuations, bare Latin macros and unknown markup stay inline',()=>{
  for(const raw of [
    '\\cl{arma}\\aut{Cic.}\\refch{1} et abs.',
    '\\cl{arma}\\refch{1,} cf. \\aut{Liv.}',
    '\\cl{arma}\\refch{1,} sens avec \\lat{aliud}',
    '\\cl{arma}\\refch{1,} [note] sens',
    '\\lat{arma}\\refch{1,} armes',
    '\\cl{arma}\\future{citation} armes',
    '\\cl{arma}\\refch{1,} sens, v. \\latv{armum}'
  ]){
    const tokens=parseGaffiotMarkup(raw),runs=splitCitations(tokens);
    assert.ok(runs.every(r=>r.kind==='inline'),raw);
    assert.deepEqual(runs.flatMap(r=>r.tokens),tokens);
  }
});
test('several references precede one French continuation; nested markup remains intact',()=>{
  const tokens=parseGaffiotMarkup('\\cl{ad \\ital{urbem}} \\aut{Cic.} \\refch{1 ;} \\refch{2,} aller en ville || suite');
  const runs=splitCitations(tokens);
  assert.equal(runs[0].kind,'citation');
  assert.equal(plain(runs[0].quote),'ad urbem');
  assert.equal(plain(runs[0].gloss),' aller en ville ');
  assert.deepEqual(runs.flatMap(r=>r.tokens),tokens);
});
test('historical facsimile lookup preserves Latin spelling and never invents 2016 pages',()=>{
  const url=new URL(scan1934Url(' 2 jūvĕnis '));
  assert.equal(url.origin,'https://www.lexilogos.com');
  assert.equal(url.searchParams.get('q'),'juvenis');
  assert.equal(new URL(scan1934Url('? prœlium')).searchParams.get('q'),'proelium');
  assert.equal(new URL(scan1934Url('a & b')).searchParams.get('q'),'a & b');
  assert.equal(scan1934Url('??'),null);
});

test('explicit cross-reference only links single lexical units and retains punctuation',()=>{
  const t=parseGaffiotMarkup('\\latv{prœlium :}')[0];
  assert.equal(crossReferenceTarget(t),'prœlium');
  assert.equal(crossReferenceTarget(parseGaffiotMarkup('\\latv{a 3}')[0]),'3 a');
  for(const raw of ['\\latv{arma, bellum}','\\latv{semi-}','\\latv{ad urbem}','\\latv{jacio \\F}','\\lat{jacio}']){
    assert.equal(crossReferenceTarget(parseGaffiotMarkup(raw)[0]),null,raw);
  }
  assert.equal(plain([t]),'prœlium :');
});
test('exact reference lookup does not use prefix fallback or unrelated morphology',()=>{
  const idx=buildIndex(data);
  assert.deepEqual(idx.search('leg',[],70,{exactOnly:true}).hits,[]);
  assert.deepEqual(idx.search('lego',[{lemma:'lex'}],70,{exactOnly:true}).hits.map(x=>x.ordinal),[0,1]);
  assert.equal(idx.search('leg',[],1).truncated,true);
  assert.equal(idx.search('leg',[],2).truncated,false);
  assert.equal(idx.search('zz',[],1).truncated,false);
});

test('numbered references select the specified homograph, never an approximate one',()=>{
  const idx=buildIndex(data);
  assert.deepEqual(idx.search('2 lego',[],70,{exactOnly:true}).hits.map(x=>x.ordinal),[1]);
  assert.deepEqual(idx.search('3 lego',[],70,{exactOnly:true}).hits,[]);
  assert.deepEqual(idx.search('2 lego').hits.map(x=>x.ordinal),[0,1]);
});
test('editorial typography keeps Greek and grammatical gender upright',()=>{
  assert.equal(tokenPresentation('grec').lang,'el');
  assert.equal(tokenPresentation('etymgr').lang,'el');
  assert.ok(tokenPresentation('etymgr').className.includes('roman'));
  assert.equal(tokenPresentation('gen').tag,'span');
  assert.ok(tokenPresentation('gen').className.includes('roman'));
  assert.equal(tokenPresentation('es').tag,'strong');
  assert.equal(tokenPresentation('es').lang,'la');
  assert.equal(tokenPresentation('latgen').tag,'i');
  assert.equal(tokenPresentation('italp').tag,'i');
  assert.equal(tokenPresentation('refgaf').className,'reference');
  assert.equal(tokenPresentation('overline').className,'overline');
  assert.deepEqual(tokenPresentation('unknown'),{tag:'span',lang:null,className:''});
});
