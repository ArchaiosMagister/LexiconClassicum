import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeLatinEvidence,greekLookupKeys,buildGreekLookup,normalizeGreekEvidence} from '../lexicon-normalizers.mjs';
const fixtures=[
  {
    "rawHead": "amo",
    "head": "ămō,",
    "des": [
      "āvī, ātum, āre"
    ],
    "expected": "verb-complete",
    "form": "amo, amavi, amatum"
  },
  {
    "rawHead": "2 abdico",
    "head": "2 abdīcō,",
    "des": [
      "dīxī, dictum, ĕre"
    ],
    "expected": "verb-unresolved",
    "conj": "3ª"
  },
  {
    "rawHead": "abhorreo",
    "head": "ăbhorrĕō,",
    "des": [
      "ŭī, ēre"
    ],
    "expected": "verb-partial",
    "perfect": "abhorrui"
  },
  {
    "rawHead": "abeo",
    "head": "ăbĕō,",
    "des": [
      "ĭī, ĭtum, īre"
    ],
    "expected": "verb-unresolved",
    "conj": null
  },
  {
    "rawHead": "audio",
    "head": "audĭō,",
    "des": [
      "īvī",
      "ĭī, ītum, īre"
    ],
    "desConnectors": [
      ", ",
      " et "
    ],
    "expected": "verb-complete",
    "form": "audio, audivi, auditum",
    "alt": "audio, audii, auditum"
  },
  {
    "rawHead": "2 capio",
    "head": "2 căpiō,",
    "des": [
      "ōnis"
    ],
    "genders": [
      "f."
    ],
    "expected": "nominal-evidence",
    "lemma": "capio"
  },
  {
    "rawHead": "1 capio",
    "head": "1 căpĭō,",
    "des": [
      "cēpī, captum, ĕre"
    ],
    "expected": "verb-unresolved",
    "conj": "mx."
  },
  {
    "rawHead": "proelium",
    "head": "prœlĭum,",
    "des": [
      "ĭī"
    ],
    "genders": [
      "n."
    ],
    "expected": "nominal-evidence",
    "lemma": "prœlium"
  },
  {
    "rawHead": "poeta",
    "head": "poēta,",
    "des": [
      "æ"
    ],
    "genders": [
      "m."
    ],
    "expected": "nominal-evidence",
    "lemma": "poeta"
  },
  {
    "rawHead": "abambulo",
    "head": "ăbambŭlō,",
    "des": [
      "āre"
    ],
    "expected": "verb-unresolved"
  },
  {
    "rawHead": "proficiscor",
    "head": "prŏfĭcīscor,",
    "des": [
      "fectus sum, ī"
    ],
    "expected": "verb-unresolved",
    "conj": "3ª"
  },
  {
    "rawHead": "sum",
    "head": "1 sum,",
    "des": [
      "fŭī, esse"
    ],
    "expected": "verb-unresolved",
    "conj": "irr."
  },
  {
    "rawHead": "x",
    "head": "xĕō,",
    "des": [
      "ŭī, ĭtum, ĕre"
    ],
    "expected": "verb-unresolved",
    "conj": "3ª"
  }
];
function verify(assert){
  for(const f of fixtures){
    const r=normalizeLatinEvidence(f);
    assert(r.status===f.expected,f.rawHead+' status: '+r.status);
    if('conj' in f)assert(r.conjugation===f.conj,f.rawHead+' conjugation');
    if(f.form)assert(r.teacherCandidates.some(x=>x.latin===f.form),f.rawHead+' form');
    if(f.alt)assert(r.teacherCandidates.some(x=>x.latin===f.alt),f.rawHead+' alternative');
    if(f.perfect)assert(r.forms.perfect.includes(f.perfect),f.rawHead+' perfect');
    if(f.lemma)assert(r.lemma===f.lemma,f.rawHead+' lemma');
    if(r.status!=='verb-complete')assert(!r.teacherCandidates.length,f.rawHead+' unsupported display');
  }
  assert(greekLookupKeys('λόγος').exact===greekLookupKeys('λόγος').exact,'Greek canonical accent');
  assert(greekLookupKeys('ἄγω').relaxed===greekLookupKeys('αγω').relaxed,'Greek breathing');
  assert(greekLookupKeys('ᾳ').relaxed!==greekLookupKeys('α').relaxed,'Iota subscript preserved');
  assert(greekLookupKeys('αϊ').relaxed!==greekLookupKeys('αι').relaxed,'Diaeresis preserved');
  const entries=[{ordinal:0,head:'λόγος',fields:[]},{ordinal:1,head:'λόγος',fields:[]},{ordinal:2,head:'λογός',fields:[]}];
  const index=buildGreekLookup(entries,[{head:'logos',ordinal:1}]);
  assert(index.search('λόγος').entries.length===2,'Exact homographs');
  assert(index.search('λογος').entries.length===3,'Relaxed candidates');
  assert(index.search('logos').entries[0].ordinal===1,'Alias target');
  const e={ordinal:9,head:'λύω',fields:[{type:'h',text:'λύω λύσω ἔλυσα'}]};
  const r=normalizeGreekEvidence(e,[{kind:'present',field:0,start:0,end:3,value:'λύω'},{kind:'future',field:0,start:4,end:8,value:'λύσω'}]);
  assert(r.status==='verb-partial'&&r.display.present[0]==='λύω'&&r.forms.future[0]==='λύσω'&&r.forms.aorist.length===0,'Greek explicit evidence only');
  assert(normalizeGreekEvidence(e).display.presentIsSourceHead,'Unclassified head');
  let rejected=false;try{normalizeGreekEvidence(e,[{kind:'present',field:0,start:0,end:3,value:'ἔλυσα'}])}catch{rejected=true}
  assert(rejected,'Reject invented form');
}
test('Lexical evidence fixtures',()=>verify((ok,message)=>assert.ok(ok,message)));
