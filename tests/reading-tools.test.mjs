import test from 'node:test';
import assert from 'node:assert/strict';
import {stripQuantity,makeEnunciation,copyPayload,lexicalUnits,meaningCandidates,citationReference,validateLibrary,rememberEntry,toggleFavorite,matchSpans} from '../reading-tools.mjs';
const row=(latin_raw,latin,french)=>({latin_raw,latin,french});
test('original heading includes only consecutive source inflections and grammatical gender',()=>{
  const r=row('proelium','prœlĭum,',' \\des{ĭī,} \\gen{n.}, combat, bataille : \\cl{pugna}');
  assert.deepEqual(makeEnunciation(r).selected,{latin:'prœlium, ii',meta:'(n.)',format:'original'});
  assert.equal(makeEnunciation(r,{quantity:true}).selected.latin,'prœlĭum, ĭī');
  assert.equal(makeEnunciation(row('poeta','poēta,',' \\des{æ,} \\gen{m.}, poète')).selected.latin,'poeta, æ');
  const variant=row('x','x',' ou \\es{y,} \\des{ī,} \\gen{m.}, sens');
  assert.equal(makeEnunciation(variant).selected.latin,'x');
  assert.equal(stripQuantity('cælum, prœlĭum, poēta, coëmo, aër'),'cælum, prœlium, poeta, coëmo, aër');
});
test('teacher expansion requires the explicit source pattern or verified signature',()=>{
  const amo=row('amo','ămō,',' \\des{āvī, ātum, āre,} tr., aimer');
  assert.deepEqual(makeEnunciation(amo,{format:'teacher'}).selected,{latin:'amo, amavi, amatum',meta:'(1ª)',format:'teacher'});
  const sum=row('1 sum','1 sum,',' \\des{fŭī, esse,} être');
  assert.equal(makeEnunciation(sum,{format:'teacher'}).selected.latin,'sum, fui –');
  assert.equal(makeEnunciation(row('2 sum','2 sum',' = eum'),{format:'teacher'}).fallback,true);
  assert.equal(makeEnunciation(row('proficiscor','prŏfĭcīscor,',' \\des{fectus sum, ī} partir'),{format:'teacher'}).selected.latin,'proficiscor, profectus sum');
  assert.equal(makeEnunciation(row('x','xō,',' \\des{āre,} sens'),{format:'teacher'}).fallback,true);
  assert.equal(makeEnunciation(row('x','xĕō,',' \\des{uī, ĭtum, ĕre} sens'),{format:'teacher'}).fallback,true);
});
test('clipboard HTML escapes source, uses Latin italics and roman grammar; quote type follows Latin unit',()=>{
  const form={latin:'prœlium, ii',meta:'(n.)'};
  assert.equal(copyPayload(form,{meaning:'combat, bataille',units:1}).text,"prœlium, ii (n.): 'combat, bataille'");
  const payload=copyPayload({latin:'a < b & c',meta:'(n.)'},{meaning:'"texte"',units:3,reference:'Cic.'});
  assert.match(payload.html,/<i>a &lt; b &amp; c<\/i>/);
  assert.match(payload.html,/style="font-style:normal">\(n\.\)/);
  assert.equal(payload.text,'a < b & c (n.): ""texte"" — Cic.');
  assert.equal(lexicalUnits('1 prœlium'),1);
  assert.equal(lexicalUnits('prima luce'),2);
});
test('meaning list retains section and excludes marked Latin and references',()=>{
  const r=row('amo','ămō,',' \\des{āvī, ātum, āre,} tr., \\pp{1} aimer : \\cl{te amo}\\aut{Cic.} \\refch{1, 2,} je t’aime ;');
  const values=meaningCandidates(r);
  assert.ok(values.some(x=>x.text==='aimer'&&x.label==='1'&&x.kind==='definition'));
  assert.ok(!values.some(x=>x.text.includes('te amo')||x.text.includes('Cic.')));
});
test('library preserves distinct homographs, caps invalid entries, and stores stable ordinals',()=>{
  let library=validateLibrary({favorites:[{ordinal:1,head:'1 a'},{ordinal:2,head:'2 a'},{ordinal:1,head:'duplicate'},{ordinal:-1,head:'bad'}]});
  assert.equal(library.favorites.length,2);
  library=toggleFavorite(library,{ordinal:1,head:'1 a'});
  assert.deepEqual(library.favorites.map(x=>x.ordinal),[2]);
  library=rememberEntry(rememberEntry(library,{ordinal:2,head:'2 a'}),{ordinal:2,head:'2 a'});
  assert.equal(library.recent.length,1);
});
test('highlight offsets preserve marked vowels and ligatures',()=>{
  assert.deepEqual(matchSpans('prœlĭum et proelium','proelium'),[[0,7],[11,19]]);
  assert.deepEqual(matchSpans('a\u0304mo','amo'),[[0,4]]);
  assert.deepEqual(matchSpans('poēta','poeta'),[[0,5]]);
});
test('reference never asserts estimated page exactness',()=>{
  const index={pages:[12],evidence:['estimated']};
  assert.match(citationReference('prœlium,',index,0,1),/p\. PDF 12 \(aprox\.\)$/);
  assert.doesNotMatch(citationReference('prœlium,',index,0,2),/p\. PDF/);
});

test('verified irregulars and explicit alternative perfects use the teacher format',()=>{
  const examples=[
    ['mitto','mittō,','\\des{mīsī, missum, ĕre,}','mitto, misi, missum','(3ª)'],
    ['audio','audĭō,','\\des{īvī} et \\des{ĭī, ītum, īre}','audio, audivi, auditum','(4ª)'],
    ['1 capio','1 căpĭō,','\\des{cēpī, captum, ĕre,}','capio, cepi, captum','(mx.)'],
    ['audeo','audĕō,','\\des{ausus sum, audēre,}','audeo, ausus sum','(2ª)'],
    ['possum','possum,','\\des{pŏtŭī, posse}','possum, potui –','(irr.)'],
    ['timeo','tĭmĕō,','\\des{ŭī, ēre,}','timeo, timui –','(2ª)'],
    ['fero','fĕrō,','\\des{tŭlī, lātum, ferre}','fero, tuli, latum','(irr.)'],
    ['fio','fīō,','\\des{factus sum, fĭĕrī,}','fio, factus sum','(irr.)'],
    ['moneo','mŏnĕō,','\\des{ŭī, ĭtum, ēre,}','moneo, monui, monitum','(2ª)']
  ];
  for(const [head,latin,des,expected,meta] of examples){
    const r=row(head,latin,' '+des+' sens');
    assert.deepEqual(makeEnunciation(r,{format:'teacher'}).selected,{latin:expected,meta,format:'teacher'},head);
  }
  assert.equal(makeEnunciation(row('audio','audĭō,',' \\des{īvī} et \\des{ĭī, ītum, īre} sens')).selected.latin,'audio, ivi et ii, itum, ire');
  assert.equal(makeEnunciation(row('2 capio','2 căpiō,',' \\des{ōnis,} \\gen{f.} sens'),{format:'teacher'}).selected.latin,'capio, –onis');
  assert.equal(makeEnunciation(row('proelium','prœlĭum,',' \\des{ĭī,} \\gen{n.}, combat, bataille'),{format:'teacher'}).selected.latin,'prœlium, –ii');
  assert.equal(makeEnunciation(row('vis','vis,',' \\des{vis,} \\gen{f.}, force'),{format:'teacher'}).fallback,true);
});

test('clipboard language is explicit for supported languages; unknown labels are not injected',()=>{
  const form={latin:'prœlium',meta:'(n.)'};
  const es=copyPayload(form,{meaning:'combate',language:'es'});
  assert.match(es.html,/<span lang="es" style="font-style:normal">/);
  assert.deepEqual(es.parts,{latin:'prœlium',meta:'(n.)',quoted:"'combate'",reference:'',language:'es'});
  assert.doesNotMatch(copyPayload(form,{meaning:'x',language:'" onclick="x'}).html,/onclick/);
});
