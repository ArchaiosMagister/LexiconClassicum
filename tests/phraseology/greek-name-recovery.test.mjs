import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cleanNameSpan,recoverGreekNamePassages} from '../../experimental/phraseology/greek-name-recovery.mjs';
import {extractGreekPassages} from '../../experimental/phraseology/greek-attestation-audit.mjs';
test('recovery never reads notes, deleted readings, added readings or quotations',()=>{
 assert.equal(cleanNameSpan('Θαύμας <del>Ζεύς</del> Νηρεύς <note>Κῦρος</note> <cit><quote>Ἀχίλλευς</quote><bibl>source</bibl></cit> Ἑρμῆς'),'Θαύμας Νηρεύς Ἑρμῆς');
 assert.equal(cleanNameSpan('Ζε<add>ὺ</add>ς Ἥρα'),'Ἥρα');
 assert.equal(cleanNameSpan('Θεά <weird>Ζεύς</weird>'),null);
 assert.equal(cleanNameSpan('Θεά [Ζεύς]'),null);
 assert.equal(cleanNameSpan('Θεά <add><del>Ζεύς</del></add> Ἥρα'),'Θεά Ἥρα');
});
test('recovery preserves original paragraph locators and does not rescan clean paragraphs',()=>{
 const xml='<TEI><body><div subtype="book" n="1"><div subtype="chapter" n="2"><div subtype="section" n="3"><p>Ζεύς.</p><p>Θαύμας <note>Ζεύς</note> Νηρεύς</p><p>Ἥρα <add>Ζεύς</add> Δίκη</p></div></div></div></body></TEI>';
 const first=extractGreekPassages(xml,'book-chapter-section');
 const r=recoverGreekNamePassages(xml,'book-chapter-section',first.passages);
 assert.deepEqual(r.passages.map(p=>[p.ref,p.paragraph,p.text]),[['1.2.3',2,'Θαύμας Νηρεύς'],['1.2.3',3,'Ἥρα Δίκη']]);
});
