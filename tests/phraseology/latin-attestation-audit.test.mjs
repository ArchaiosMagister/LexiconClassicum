import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {extractLatinPassages,scanLatinCatalogue} from '../../experimental/phraseology/latin-attestation-audit.mjs';
const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8'));
const audit=read('../../docs/audits/latin-attestations-20261211.json'),phrases=read('../../experimental/phraseology/phrases.json'),names=read('../../experimental/phraseology/names.json');
test('every inherited identity has one independent evidence row; no promotion',()=>{
 assert.equal(audit.entries.length,356);assert.equal(new Set(audit.entries.map(e=>e.id)).size,356);
 const originals=new Map([...phrases.entries,...names.entries].map(e=>[e.id,e]));
 for(const e of audit.entries){assert.equal(e.legacyReview,originals.get(e.id).review);assert.equal(e.status,e.occurrences?'surface-candidate':'not-observed');assert.equal(e.forms.reduce((n,f)=>n+f.count,0),e.occurrences);}
 assert.equal(audit.totals.observed,audit.entries.filter(e=>e.occurrences).length);
 assert.ok(audit.manualCases.every(c=>c.scope==='this-occurrence-only'&&originals.has(c.id)));
 assert.ok(audit.manualCases.some(c=>c.id==='phrase:quo-minus'&&c.decision==='negative'));
});
test('TEI extraction rejects editorial or unknown markup and preserves reference boundaries',()=>{
 const xml='<TEI><body xml:base="urn"><div subtype="book" n="1"><div subtype="chapter" n="2"><div subtype="section" n="3"><p>prima luce venit.</p></div><div subtype="section" n="4"><p>prima <add>luce</add></p></div><div subtype="section" n="5"><p>prima <unknown/> luce</p></div></div></div></body></TEI>';
 const p=extractLatinPassages(xml,'book-chapter-section');assert.deepEqual(p.passages,[{ref:'1.2.3',text:'prima luce venit.'}]);assert.equal(p.skipped,2);
});
test('scan does not cross punctuation, sentence divisions or incompatible name cases',()=>{
 const input=[{id:'synthetic',passages:[{ref:'1',text:'Prima luce, L. Caesarem.'},{ref:'2',text:'prima. luce Lucius Caesarem.'},{ref:'3',text:'prima'},{ref:'4',text:'luce'}]}];
 const r=scanLatinCatalogue(phrases,names,input);
 assert.equal(r.find(x=>x.id==='phrase:prima-luce').occurrences,1);
 assert.equal(r.find(x=>x.id==='name:lucius-caesar').occurrences,1);
});
