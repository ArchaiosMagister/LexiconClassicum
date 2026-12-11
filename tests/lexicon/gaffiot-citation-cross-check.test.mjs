import test from 'node:test';
import assert from 'node:assert/strict';
import {buildIndex} from '../../core.mjs';
import {candidateKey} from '../../portable-identity.mjs';
import {compareGaffiotCitation,prepareGaffiotCrossCheck} from '../../experimental/lexicon/gaffiot-citation-cross-check.mjs';
import {proposeNativeExceptionalCitation,proposePrintedNativeVerbCitation} from '../../experimental/lexicon/citation-supplements.mjs';
const identity=candidateKey({source:'Collatinus',sourceId:'12'});
const form=(surface,sourceTagId)=>({surface,sourceTagId,sourceTag:'original tag '+sourceTagId});
const common={sourceId:'12',identity,status:'incomplete',selected:null,requiresConfirmation:true};
const verb={...common,pos:'v',diagnostic:'present-perfect-without-supine-evidence',entry:'abhorreo, abhorrui (2ª)',slots:{presentFirstActive:[form('ăbhōrrĕo',121)],perfectFirstActive:[form('abhorrui',139)],supineInUm:[],perfectParticipleNomMasc:[]}};
const row=(latin_raw,latin,french,id=1)=>({latin_raw,latin,french,id});
const index=(...rows)=>buildIndex(rows);
test('full source parts must agree with exact native head, perfect and conjugation',()=>{
 const d=structuredClone(verb),g=row('abhorreo','ăbhorrĕo','\\des{abhorrui, abhorritum, ēre} definition');
 const result=compareGaffiotCitation(d,index(g));
 assert.equal(result.status,'review-candidate');assert.equal(result.proposals[0].entry,'abhorreo, abhorrui, abhorritum (2ª)');
 assert.equal(result.proposals[0].method,'full-printed-form');assert.equal(result.proposals[0].selected,null);assert.equal(result.proposals[0].certified,false);
 assert.equal(result.proposals[0].originalIdentity,identity);assert.notEqual(result.proposals[0].dictionaryIdentity,identity);assert.deepEqual(d,verb);
 for(const wrong of ['\\des{abhorri, abhorritum, ēre} def','\\des{abhorrui, abhorritum, ĕre} def','\\des{abhorrui, ēre} def','\\latv{abhorritum} def'])assert.equal(compareGaffiotCitation(d,index(row('abhorreo','abhorreo',wrong))).proposals.length,0);
});
test('bounded suffix reconstruction has an explicit source signature, never an invented supine',()=>{
 const d={...verb,entry:'moneo, monui (2ª)',slots:{...verb.slots,presentFirstActive:[form('moneo',121)],perfectFirstActive:[form('monui',139)]}};
 const r=compareGaffiotCitation(d,index(row('moneo','moneo','\\des{ui, itum, ēre} def')));
 assert.equal(r.proposals[0].entry,'moneo, monui, monitum (2ª)');assert.equal(r.proposals[0].method,'bounded-source-suffix');
 assert.equal(compareGaffiotCitation(d,index(row('moneo','moneo','\\des{ui, ēre} def'))).proposals.length,0);
});
test('homographs remain distinct; relaxed spelling is not accepted as identity',()=>{
 const d={...verb,entry:'video, vidi (2ª)',slots:{...verb.slots,presentFirstActive:[form('video',121)],perfectFirstActive:[form('vidi',139)]}};
 const a=compareGaffiotCitation(d,index(row('1 video','video','\\des{vidi, visum, ēre} def'),row('2 video','video','\\des{vidi, visum, ēre} def',2),row('uideo','uideo','\\des{uidi, uisum, ēre} def',3)));
 assert.equal(a.status,'multiple-dictionary-identities');assert.equal(a.matches.length,3);assert.equal(a.proposals.length,2);
 assert.notEqual(a.proposals[0].dictionaryIdentity,a.proposals[1].dictionaryIdentity);assert.equal(a.matches[2].relation,'relaxed-spelling-only');
});
test('nominal source gender requires exact native genitive and explicit gender field',()=>{
 const d={...common,pos:'n',category:'third',diagnostic:'nom-gen-present-gender-not-parsed',entry:'absis, absidis',slots:{nomSingular:[form('absis',1)],genSingular:[form('absidis',4)]}};
 const r=compareGaffiotCitation(d,index(row('absis','absis','\\des{idis}, \\gen{f.} def')));
 assert.equal(r.proposals[0].entry,'absis, absidis (f.)');assert.equal(r.proposals[0].method,'native-genitive-matches-source-suffix');
 assert.equal(compareGaffiotCitation(d,index(row('absis','absis','\\des{oris}, \\gen{f.} def'))).proposals.length,0);
 assert.equal(compareGaffiotCitation(d,index(row('absis','absis','\\des{idis}, \\gen{n. pr.} def'))).proposals.length,0);
 assert.throws(()=>compareGaffiotCitation({...d,identity:'other'},index(row('absis','absis','x'))));
});
test('original dictionary pin fails closed before parsing',async()=>{
 await assert.rejects(prepareGaffiotCrossCheck(new Uint8Array([91,93])),/Wrong Gaffiot/);
});

test('explicit printed supine suffix can be expanded only with shared native present-perfect prefix',()=>{
 const d={...verb,entry:'adluo, adlui (3ª)',slots:{...verb.slots,presentFirstActive:[form('adluo',121)],perfectFirstActive:[form('adlui',139)]}};
 const r=compareGaffiotCitation(d,index(row('adluo','adluo','\\des{lui, lutum, ĕre} def')));
 const p=r.proposals.find(p=>p.method==='source-suffix-shared-native-prefix');
 assert.ok(p);assert.equal(p.entry,'adluo, adlui, adlutum (3ª)');assert.equal(p.selected,null);
 for(const wrong of ['\\des{lui, ĕre} def','\\des{lui, lutum, ēre} def','\\des{lusi, lutum, ĕre} def','\\des{lui, adlutum, ĕre} def']){
  const q=compareGaffiotCitation(d,index(row('adluo','adluo',wrong)));
  assert.ok(!q.proposals.some(p=>p.method==='source-suffix-shared-native-prefix'));
 }
});
test('a nonstandard printed genitive suffix requires matching native prefix and explicit gender',()=>{
 const d={...common,pos:'n',category:'third',diagnostic:'nom-gen-present-gender-not-parsed',entry:'adeps, adipis',slots:{nomSingular:[form('adeps',1)],genSingular:[form('adipis',4)]}};
 const r=compareGaffiotCitation(d,index(row('adeps','adeps','\\des{ipis}, \\gen{m. ou f.} def')));
 const p=r.proposals[0];assert.ok(p);assert.equal(p.entry,'adeps, adipis (m. / f.)');assert.equal(p.method,'native-genitive-matches-shared-prefix-suffix');
 assert.equal(compareGaffiotCitation(d,index(row('adeps','adeps','\\des{ipis}, \\gen{n. pr.} def'))).proposals.length,0);
});
test('exceptional documented noun formats retain distinct original identity and do not invent singular genitive',()=>{
 const d={...common,sourceId:'8994',identity:candidateKey({source:'Collatinus',sourceId:'8994'}),pos:'n',model:'inv',diagnostic:'no-matching-nom-gen-number',head:'Frūgi',rawGrammar:'n. pr. indecl.',entry:'Frugi',slots:{nomSingular:[],nomPlural:[],genSingular:[],genPlural:[]}};
 const p=proposeNativeExceptionalCitation(d);assert.equal(p.entry,'Frugi (nombre propio indecl.)');assert.equal(p.certified,false);
 assert.equal(proposeNativeExceptionalCitation({...d,rawGrammar:'n. pr.'}),null);
 const v={...d,sourceId:'23837',identity:candidateKey({source:'Collatinus',sourceId:'23837'}),model:'uis',diagnostic:'nom-gen-present-format-review',head:'vīs',rawGrammar:'-, f.',entry:'vis (f.)',slots:{nomSingular:[form('vis',1)],nomPlural:[form('vires',7)],genSingular:[],genPlural:[form('virium',10)]}};
 assert.equal(proposeNativeExceptionalCitation(v).entry,'vis (f.); pl. vires, virium');
 assert.equal(proposeNativeExceptionalCitation({...v,slots:{...v.slots,genSingular:[form('vis',4)]}}),null);
});


test('explicit printed native supine supports a proposal only with native present/perfect corroboration',()=>{
 const d={...verb,head:'prendo',category:'verb',entry:'prendo, prendi (3ª)',rawGrammar:'is, ere, i, prensum',slots:{...verb.slots,presentFirstActive:[form('prendo',121)],perfectFirstActive:[form('prendi',139)]}};
 const p=proposePrintedNativeVerbCitation(d);assert.ok(p);assert.equal(p.entry,'prendo, prendi, prensum (3ª)');assert.equal(p.selected,null);
 for(const rawGrammar of ['is, ere, i, sum','is, ere, i, pugnatum','is, ere, si, prensum','is, ire, i, prensum','is, ere, -, prensum','is, ere, i, intr.'])assert.equal(proposePrintedNativeVerbCitation({...d,rawGrammar}),null);
 assert.equal(proposePrintedNativeVerbCitation({...d,slots:{...d.slots,supineInUm:[form('prensum',265)]}}),null);
});
test('explicit native absence with corroborated variants preserves both perfects and never claims universal defectivity',()=>{
 const d={...verb,head:'deferuesco',category:'verb',entry:'deferuesco, deferui / deferbui (3ª)',rawGrammar:'is, ere, ferui o ferbui, -',slots:{...verb.slots,presentFirstActive:[form('deferuesco',121)],perfectFirstActive:[form('deferui',139),form('deferbui',139)]}};
 const p=proposePrintedNativeVerbCitation(d);assert.ok(p);assert.equal(p.entry,'deferuesco, deferui / deferbui – (3ª)');assert.equal(p.certified,false);
 assert.equal(proposePrintedNativeVerbCitation({...d,rawGrammar:'is, ere, ferui, -'}),null);
 assert.equal(proposePrintedNativeVerbCitation({...d,rawGrammar:'is, ere, ferui o ferbui, intr.'}),null);
});


test('consecutive source descriptors support explicit parts but not alternative connectors',()=>{
 const g=row('abhorreo','abhorreo','\\des{abhorrui}, \\des{abhorritum}, \\des{ēre} def');
 const result=compareGaffiotCitation(verb,index(g));assert.equal(result.proposals[0].entry,'abhorreo, abhorrui, abhorritum (2ª)');
 assert.equal(compareGaffiotCitation(verb,index(row('abhorreo','abhorreo','\\des{abhorrui} ou \\des{abhorritum}, \\des{ēre} def'))).proposals.length,0);
});

test('explicit independent dictionary dash does not invent an unattested supine',()=>{
 const d={...verb,entry:'audio, audivi / audii (4ª)',slots:{...verb.slots,presentFirstActive:[form('audio',121)],perfectFirstActive:[form('audivi',139),form('audii',139)]}};
 const r=compareGaffiotCitation(d,index(row('audio','audio','\\des{audivi ou audii, –, īre} def')));
 const p=r.proposals.find(p=>p.kind==='dictionary-explicit-supine-omission-review');assert.ok(p);assert.equal(p.entry,'audio, audivi / audii – (4ª)');assert.equal(p.selected,null);
 assert.equal(compareGaffiotCitation(d,index(row('audio','audio','\\des{audivi, –, īre} def'))).proposals.length,0);
 assert.equal(compareGaffiotCitation(d,index(row('audio','audio','\\des{audivi ou audii, īre} def'))).proposals.length,0);
 const parts=compareGaffiotCitation(d,index(row('audio','audio','\\des{audivi ou audii, auditum, īre} def')));
 assert.ok(parts.proposals.some(p=>p.entry==='audio, audivi / audii, auditum (4ª)'&&p.method==='explicit-dictionary-variant-parts'));
});
test('mixed native nominal/adjectival entry retains exact singular witnesses',()=>{
 const d={...common,sourceId:'23931',identity:candidateKey({source:'Collatinus',sourceId:'23931'}),pos:'an',model:'doctus',head:'Volscus',entry:'Volscus',rawGrammar:'a, um, nombre y adj.',slots:{adjectiveNomMasc:[form('Volscus',13),form('Volsci',19)],adjectiveNomFem:[form('Volsca',25),form('Volscae',31)],adjectiveNomNeut:[form('Volscum',37),form('Volsca',43)]}};
 const p=proposeNativeExceptionalCitation(d);assert.ok(p);assert.equal(p.entry,'Volscus, Volsca, Volscum');assert.equal(p.certified,false);
 assert.equal(proposeNativeExceptionalCitation({...d,rawGrammar:'nombre'}),null);
 assert.equal(proposeNativeExceptionalCitation({...d,slots:{...d.slots,adjectiveNomNeut:[form('Volsca',43)]}}),null);
});
