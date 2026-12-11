import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGreekPhraseology,foldGreek} from '../../experimental/phraseology/greek-phraseology.mjs';
import {extractGreekPassages,findGreekSurface,foldGreekAudit} from '../../experimental/phraseology/greek-attestation-audit.mjs';
const data=JSON.parse(readFileSync(new URL('../../experimental/phraseology/greek-phrases.json',import.meta.url),'utf8'));
const audit=JSON.parse(readFileSync(new URL('../../docs/audits/greek-expansion-20261211.json',import.meta.url),'utf8'));
const g=createGreekPhraseology(data);
test('new entries have source anchors, stable IDs and no inferred new surface patterns',()=>{
 assert.equal(audit.totals.current,163);
 assert.equal(data.entries.length,audit.totals.current+10);
 assert.equal(new Set(data.entries.map(e=>e.id)).size,data.entries.length);
 for(const id of audit.newIds){
  const e=g.entry(id);assert.ok(e&&e.requiresConfirmation&&e.mode==='suggest');
  assert.ok(e.patterns.every(p=>p.evidence.every(x=>x.source&&x.ref&&x.paragraph>0)));
 }
 assert.ok(g.lookup('Λερναίαν ὕδραν').matches.some(m=>m.entry.id==='grc:name:lernaia-hydra'));
 assert.ok(g.lookup('Σωκράτους τοῦ Σωφρονίσκου').matches.some(m=>m.entry.id==='grc:name:sokrates-sophroniskou'));
 assert.ok(!g.lookup('Σωκράτης Ἀχαιός').matches.some(m=>m.entry.id==='grc:name:sokrates-sophroniskou'));
 assert.equal(g.detect('Διὶ Σωτῆρι').automatic.length,0);
});
test('attested crasis variants keep one lexical identity; no guessed new cases',()=>{
 for(const s of ['καλὸς κἀγαθός','καλῶν κἀγαθῶν','καλοὺς κἀγαθούς','καλὸν κἀγαθόν']){
  assert.ok(g.lookup(s).matches.some(m=>m.entry.id==='grc:phrase:kalos-kagathos'),s);
 }
 assert.equal(g.detect('καλοῖς κἀγαθοῖς').suggestions.filter(h=>h.id==='grc:phrase:kalos-kagathos').length,0);
});
test('postpositive δέ stays outside a discontinuous phrase and only attested insertion is allowed',async()=>{
 const text='μετὰ δὲ ταῦτα',d=await g.openDocument({documentId:'d',revision:'r',text});
 const h=d.detect().suggestions.find(h=>h.id==='grc:phrase:meta-tauta');assert.ok(h);
 assert.deepEqual(h.members.map(m=>m.exact),['μετὰ','ταῦτα']);
 d.accept(h.occurrenceId);assert.ok(d.plan({mode:'all'}).individuals.some(t=>t.word==='δὲ'));
 for(const s of ['μετὰ γὰρ ταῦτα','μετὰ δὲ· ταῦτα','μετὰ\n\nδὲ ταῦτα'])assert.ok(!g.detect(s).suggestions.some(h=>h.id===h.id&&h.id==='grc:phrase:meta-tauta'),s);
 assert.ok(g.detect(text,{protectedRanges:[{start:5,end:7}]}).suggestions.every(h=>h.id!=='grc:phrase:meta-tauta'));
});
test('source extractor preserves paragraph/section anchors and excludes editorial text',()=>{
 const xml='<TEI><body xml:base="urn"><div subtype="book" n="2"><div subtype="chapter" n="5"><div subtype="section" n="2"><p>τὴν Λερναίαν <!-- comment -->ὕδραν</p><p><note>Λερναία ὕδρα</note></p><p>Λερναία <add>ὕδρα</add></p><p>μετὰ<pb n="1"/> ταῦτα</p></div></div></div></body></TEI>';
 const {passages,skipped}=extractGreekPassages(xml,'book-chapter-section');assert.equal(skipped,2);assert.equal(passages.length,2);
 const ps=passages.map(p=>({source:'fixture',...p}));
 assert.equal(findGreekSurface(ps,'fixture','2.5.2','Λερναίαν ὕδραν').paragraph,1);
 assert.equal(findGreekSurface(ps,'fixture','2.5.2','μετὰ ταῦτα').paragraph,4);
 assert.equal(findGreekSurface(ps,'fixture','2.5.2','Λερναία ὕδρα'),null);
 assert.equal(foldGreekAudit('καλὸς κἀγαθός'),foldGreek('καλὸς κἀγαθός'));
});
