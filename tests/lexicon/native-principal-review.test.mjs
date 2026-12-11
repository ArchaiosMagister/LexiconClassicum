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
 for(const rawGrammar of ['is, ere, ieci or iaci, iectum','is, ere, ieci (iaci), iectum','is, ire, ieci, iectum','is, ere, ieci, -, intr.'])assert.equal(make(rawGrammar).printed,null);
 assert.equal(classifyPrintedFields({...row,rawGrammar:''}).kind,'empty-grammar');
});
test('printed alternatives missing from native inventory remain flagged, not silently equated',()=>{
 const rawGrammar='is, ere, ieci / iaci, iectum',changed={...row,rawGrammar};
 const d=auditNativePrincipalParts(changed,citation,{...record,rawGrammar,slots:{...record.slots,139:slot(['subieci'],'explicit-lexical-radical'),265:slot(['subiectum'],'explicit-lexical-radical')}});
 assert.equal(d.perfect.outcome,'printed-partial-match');assert.deepEqual(d.perfect.unmatchedPrinted,['iaci']);assert.equal(d.selected,null);
});
