import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGreekPhraseology,foldGreek,tokenizeGreek} from '../../experimental/phraseology/greek-phraseology.mjs';
const data=JSON.parse(readFileSync(new URL('../../experimental/phraseology/greek-phrases.json',import.meta.url),'utf8'));
const g=createGreekPhraseology(data);
const id=s=>'grc:phrase:'+s,hit=(r,s)=>r.suggestions.find(h=>h.id===id(s));
const open=(text,opts={})=>g.openDocument({documentId:'fixture',revision:'r1',text,...opts});
test('every catalogue pattern has a precise source and no automatic grouping',()=>{
 assert.ok(g.stats.entries>=60);assert.equal(g.stats.names,16);
 assert.ok(data.entries.every(e=>e.mode==='suggest'&&e.translations['ca-valencia']===null));
 for(const e of data.entries){assert.ok(g.lookup(e.lemma).matches.some(m=>m.entry.id===e.id));for(const p of e.patterns){
  assert.ok(p.evidence.length&&p.evidence.every(x=>data.sources.some(s=>s.id===x.source)&&x.ref));
  if(p.parts.length===1)assert.ok(g.lookup(p.parts[0]).matches.some(m=>m.entry.id===e.id),e.id);
 }}
 assert.equal(g.detect('ἐκ τούτου').automatic.length,0);
});
test('NFC, case, grave/acute, final sigma, apostrophe variants; keep breathings and iota subscript',()=>{
 assert.equal(foldGreek('ἐπὶ τὸ δεξιὸν'),foldGreek('ἐπὶ τὸ δεξιόν'));
 assert.equal(foldGreek('ἌΝΔΡΕΣ'),foldGreek('ἄνδρες'));
 assert.equal(foldGreek('ἐφʼ ᾧ'),foldGreek('ἐφ’ ᾧ'));
 assert.notEqual(foldGreek('ὁ'),foldGreek('ὀ'));
 assert.notEqual(foldGreek('τῷ'),foldGreek('τῶ'));
 assert.notEqual(foldGreek('οὗ'),foldGreek('οὐ'));
 assert.notEqual(foldGreek('ἔπος'),foldGreek('επος'));
 const s='🙂 '+('ἐκ τούτου'.normalize('NFD')),r=g.detect(s);
 assert.equal(hit(r,'ek-toutou').start,3);assert.equal(s.slice(hit(r,'ek-toutou').start,hit(r,'ek-toutou').end),hit(r,'ek-toutou').exact);
});
test('no punctuation, paragraph, mixed-script or accent-stripped false match',()=>{
 for(const s of ['ἐκ, τούτου','ἐκ· τούτου','ἐκ\n\nτούτου','xἐκ τούτου','εκ τουτου','ἐκ τοῦτο'])assert.equal(g.detect(s).suggestions.length,0,s);
 assert.ok(hit(g.detect('ἐκ\nτούτου'),'ek-toutou'));
 assert.equal(g.lookup('ἐκ τούτου ἔρχεται').matches.length,0);
});
test('actual attested name case and contextual alias; no invented morphology',()=>{
 assert.ok(g.lookup('Ξενίαν Παρράσιον').matches.some(m=>m.entry.id==='grc:name:xenias-parrasios'));
 assert.ok(g.lookup('Κλέαρχος Λάκων').matches.some(m=>m.entry.id==='grc:name:klearchos-lakedaimonios'));
 assert.equal(g.lookup('Ξενίας Παρράσιον').matches.length,0);
 assert.equal(g.detect('Σωκράτης Ἀθηναῖος').suggestions.length,0);
});
test('elision kept; no expansion from a stripped token',()=>{
 assert.ok(hit(g.detect('ἐφ’ ᾧ'),'eph-hoi'));assert.equal(g.detect('ἐφ ᾧ').suggestions.length,0);
 assert.equal(tokenizeGreek('ἐφ’ ᾧ')[0].word,'ἐφ’');
});
test('correlation skips intervening words, not punctuation or paragraph; only explicit confirmation',async()=>{
 const text='οὐ μόνον περὶ τοῖς στέρνοις ἀλλὰ καὶ περὶ τοῖς μηροῖς',d=await open(text);
 const h=hit(d.detect(),'ou-monon-alla-kai');assert.ok(h);
 assert.deepEqual(h.members.map(m=>m.exact),['οὐ','μόνον','ἀλλὰ','καὶ']);
 assert.equal(d.plan({mode:'all'}).groups.length,0);
 d.accept(h.occurrenceId);const p=d.vocabularyPlan({mode:'all'});
 assert.equal(p.groups.length,1);assert.equal(p.groups[0].runs[0].italic,false);
 assert.ok(p.individuals.some(t=>t.word==='στέρνοις'));
 assert.equal(hit(g.detect('οὐ μόνον, ἀλλὰ καί'),'ou-monon-alla-kai'),undefined);
 assert.equal(hit(g.detect(text,{protectedRanges:[{start:text.indexOf('στέρνοις'),end:text.indexOf('στέρνοις')+8}]}),'ou-monon-alla-kai'),undefined);
});
test('separate and restore an occurrence, not the global meaning',async()=>{
 const d=await open('ἐκ τούτου· ἐκ τούτου'),[a,b]=d.detect().suggestions;
 d.accept(a.occurrenceId);d.edit(a.occurrenceId,{meaning:'entonces'});d.accept(b.occurrenceId);
 assert.equal(d.vocabularyPlan({mode:'all'}).groups.length,2);
 const snap=d.snapshot(),e=await open('ἐκ τούτου· ἐκ τούτου');e.restore(snap);e.separate(a.occurrenceId);
 assert.deepEqual(e.plan({mode:'all'}).groups.map(x=>x.occurrenceId),[b.occurrenceId]);
 assert.equal(g.entry(a.id).meaning,'a continuación, a partir de esto');
 const wrong=await open('ἐκ τούτου· ἐκ τούτου',{revision:'r2'});assert.throws(()=>wrong.restore(snap));
});
test('Eulexis-backed inflected verb requires unique identified candidate and exact alignment',async()=>{
 const candidate={source:'Eulexis',sourceId:'42',lemmaStatus:'engine-attested',lemma:'ποιέω',readings:[{raw:'test'}]};
 const core=cs=>({async analyzeMany(words,opts){assert.equal(opts.language,'grc');assert.equal(opts.resolveDictionary,false);return words.map(w=>({language:'grc',input:w,status:w==='ἐποίησεν'?'ok':'not-found',candidates:w==='ἐποίησεν'?cs:[]}));}});
 const d=await open('εὖ ἐποίησεν',{core:core([candidate])});assert.ok(hit(d.detect(),'eu-poiein'));
 assert.equal(d.evidence()[1].analysis.candidates[0].sourceId,'42');
 const a=await open('εὖ ἐποίησεν',{core:core([candidate,{...candidate,sourceId:'43'}])});assert.equal(hit(a.detect(),'eu-poiein'),undefined);
 const b=await open('εὖ ἐποίησεν',{core:core([{...candidate,lemmaStatus:'decomposed'}])});assert.equal(hit(b.detect(),'eu-poiein'),undefined);
});
test('Greek manual grouping and local formatting stay in roman; stale snapshots rejected',async()=>{
 const text='λόγος ἀγαθός',d=await open(text),members=tokenizeGreek(text).map(t=>({start:t.start,end:t.end,exact:t.word}));
 d.groupManual({kind:'phrase',members,headword:'λόγος ἀγαθός',meaning:'discurso bueno'});
 assert.equal(d.vocabularyPlan({mode:'all'}).groups[0].runs[0].italic,false);
 const snap=d.snapshot(),e=await open(text);e.restore(snap);
 assert.equal(e.plan({mode:'all'}).groups.length,1);
});
