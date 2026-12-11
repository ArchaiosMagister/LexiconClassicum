import {test} from 'node:test';
import assert from 'node:assert/strict';
import {auditNativePrincipalParts,isPrincipalDiscrepancy,comparePrincipalDictionary,classifyPrintedFields} from '../../experimental/lexicon/native-principal-review.mjs';
import {buildIndex} from '../../core.mjs';
const row={sourceId:'5',rawLemma:'subiicio',rawGrammar:'is, ere, ieci, iectum',sourceKey:'subiicio',partOfSpeech:'v',model:'capio',homograph:null};
const proof=(kind,radical)=>({kind,radical});
const slot=(surfaces,kind)=>({matchesOriginal:true,readings:surfaces.map(surface=>({surface,proofs:[proof(kind,surface)]}))});
const citation={sourceId:'5',selected:null,certified:false,status:'incomplete',citation:{entry:'subiicio, subiiciavi (mx.)'}};
const record={...row,slots:{121:slot(['subiicio'],'explicit-lexical-radical'),139:slot(['subiiciavi'],'model-generated-radical'),265:slot([],'model-generated-radical')}};
test('distinguish model fallback from source-declared grammar, without automatic replacement',()=>{
 const d=auditNativePrincipalParts(row,citation,record);
 assert.equal(d.perfect.outcome,'printed-not-matched');assert.equal(d.perfect.generatedOnly,1);assert.equal(d.perfect.explicit,0);assert.equal(d.supine.outcome,'printed-but-empty');assert.ok(isPrincipalDiscrepancy(d));assert.equal(d.selected,null);
 assert.throws(()=>auditNativePrincipalParts(row,citation,{...record,sourceId:'6'}),/Mismatched/);
 assert.throws(()=>auditNativePrincipalParts(row,citation,{...record,slots:{...record.slots,139:{...record.slots[139],matchesOriginal:false}}}),/Unverified/);
});
test('a generated form with compatible printed suffix is not automatically wrong',()=>{
 const d=auditNativePrincipalParts(row,citation,{...record,slots:{...record.slots,139:slot(['subieci'],'model-generated-radical'),265:slot(['subiectum'],'model-generated-radical')}});
 assert.equal(d.perfect.outcome,'printed-matched');assert.equal(d.supine.outcome,'printed-matched');assert.equal(isPrincipalDiscrepancy(d),false);
});
test('a dash is separate evidence, not proof of absence across literary tradition',()=>{
 const changed={...row,rawGrammar:'is, ere, -, -'};
 const d=auditNativePrincipalParts(changed,citation,{...record,rawGrammar:changed.rawGrammar});assert.equal(d.perfect.outcome,'generated-despite-dash');assert.equal(d.supine.outcome,'dash-and-empty');assert.equal(d.certified,false);
});

test('three-field and alternative notation gives explicit evidence only for the indicated slot',()=>{
 const make=rawGrammar=>{const r={...row,rawGrammar};return auditNativePrincipalParts(r,citation,{...record,rawGrammar});};
 assert.equal(make('is, ere').printed,null);
 assert.equal(make('is, ere, -').printed,null);
 const p=make('is, ere, ieci');assert.equal(p.printed.kind,'explicit-perfect-only');assert.equal(p.supine.outcome,'unclassified-notation');
 const s=make('is, ere, iectum');assert.equal(s.printed.kind,'explicit-supine-only');assert.equal(s.supine.outcome,'printed-but-empty');assert.equal(s.perfect.outcome,'unclassified-notation');
 const a=make('is, ere, ieci o iaci, iectum');assert.deepEqual(a.printed.perfect.alternatives,['ieci','iaci']);assert.equal(a.perfect.outcome,'printed-not-matched');
 for(const rawGrammar of ['is, ere, ieci or iaci, iectum','is, ere, ieci (late), iectum','is, ire, ieci, iectum'])assert.equal(make(rawGrammar).printed,null);
 assert.equal(make('is, ere, ieci, -, intr.').printed.valency,'intr.');
 assert.equal(classifyPrintedFields({...row,rawGrammar:''}).kind,'empty-grammar');
});
test('printed alternatives missing from native inventory remain flagged, not silently equated',()=>{
 const rawGrammar='is, ere, ieci / iaci, iectum',changed={...row,rawGrammar};
 const d=auditNativePrincipalParts(changed,citation,{...record,rawGrammar,slots:{...record.slots,139:slot(['subieci'],'explicit-lexical-radical'),265:slot(['subiectum'],'explicit-lexical-radical')}});
 assert.equal(d.perfect.outcome,'printed-partial-match');assert.deepEqual(d.perfect.unmatchedPrinted,['iaci']);assert.equal(d.selected,null);
});

test('compact printed notation and explicit infinitive/valency markers do not invent parts',()=>{
 const parse=(rawGrammar,model='amo')=>classifyPrintedFields({...row,rawGrammar,model});
 assert.equal(parse('āre').kind,'infinitive-only');assert.equal(parse('āre, intr.').kind,'infinitive-only');
 const pair=parse('āvi, ātum, 1');assert.equal(pair.kind,'compact-perfect-supine');assert.equal(pair.marker,'numbered-class');assert.equal(pair.perfect.notation,'avi');
 assert.equal(parse('āvi, ātum, 2').kind,'unrecognized-prefix');
 assert.equal(parse('āvi, ātum, āre').marker,'trailing-infinitive');
 assert.equal(parse('ĕre, gnovi, gnitum','lego').marker,'leading-infinitive');
 assert.equal(parse('si, sum, intr.','lego').supine.notation,'sum');
 assert.equal(parse('is, ere, clausi, clausum, intr.','lego').valency,'intr.');
 const absent=parse('no perf., ātum, 1');assert.equal(absent.perfect.kind,'explicit-absence');assert.equal(absent.supine.notation,'atum');
 assert.equal(parse('ēre, gnovi, gnitum','lego').kind,'unrecognized-prefix');
 assert.equal(parse('as, are, intr.').perfect,null);assert.equal(parse('as, are, intr.').supine,null);
 assert.equal(parse('si, sum, unknown','lego').kind,'unrecognized-prefix');
});
test('no perf. is explicit absence, while intransitive is not',()=>{
 const r={...row,rawGrammar:'no perf., iectum, 3'},d=auditNativePrincipalParts(r,citation,{...record,rawGrammar:r.rawGrammar});
 assert.equal(d.perfect.outcome,'generated-despite-explicit-absence');assert.ok(isPrincipalDiscrepancy(d));assert.equal(d.selected,null);
});

test('parenthesized full alternatives and trailing markers are explicit but not certified',()=>{
 const parse=(rawGrammar,model='lego')=>classifyPrintedFields({...row,model,rawGrammar});
 const piso=parse('is, ere, pinsi (pinsŭi), pinsum (pinsĭtum, pistum)');
 assert.equal(piso.kind,'four-fields-alternatives');
 assert.deepEqual(piso.perfect.alternatives,['pinsi','pinsui']);
 assert.deepEqual(piso.supine.alternatives,['pinsum','pinsitum','pistum']);
 const abscondo=parse('is, ere, didi (di), ditum (sum)');
 assert.deepEqual(abscondo.perfect.alternatives,['didi','di']);
 assert.deepEqual(abscondo.supine.alternatives,['ditum','sum']);
 assert.deepEqual(parse('bui (psi), ptum','moneo').perfect.alternatives,['bui','psi']);
 assert.equal(parse('is, ere, scĭdi, scissum, 3').marker,'numbered-class');
 assert.equal(parse('is, ere, scĭdi, scissum, ĕre').marker,'trailing-infinitive');
 assert.equal(parse('is, ere, scĭdi, scissum, 2').kind,'unrecognized-field-count');
 assert.equal(parse('is, ere, scĭdi, scissum, ēre').kind,'unrecognized-field-count');
 assert.equal(parse('(cludo) is, ere, clausi, clausum').headVariant,'cludo');
 assert.deepEqual(parse('is, ere, i(u)i, itum').perfect.alternatives,['ii','iui']);
 assert.equal(parse('is, ere, i(u)i, itum').perfect.notationStyle,'optional-segment');
 assert.deepEqual(parse('es, ere, (to)tondi, tonsum','moneo').perfect.alternatives,['tondi','totondi']);
 assert.deepEqual(parse('is, ire, ii (-iui), itum','audio').perfect.alternatives,['ii','iui']);
 for(const bad of ['is, ere, i(u)(v)i, itum','is, ere, (to)tondi (prose), tonsum','is, ere, ieci, iectum (mereri, eor, itus sum)','is, ere, pinsi (pinsui, pinsum','is, ere, pinsi ((pinsui)), pinsum']){
  const r=parse(bad);assert.equal(r.perfect,null,bad);assert.equal(r.supine,null,bad);
 }
 const rawGrammar='is, ere, ieci (iaci), iectum',changed={...row,rawGrammar};
 const d=auditNativePrincipalParts(changed,citation,{...record,rawGrammar});
 assert.equal(d.selected,null);assert.equal(d.certified,false);assert.equal(d.requiresConfirmation,true);
});
