import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createLatinPhraseology} from '../../experimental/phraseology/lexicon-phraseology.mjs';
import {createGreekPhraseology,tokenizeGreek} from '../../experimental/phraseology/greek-phraseology.mjs';
const read=n=>JSON.parse(readFileSync(new URL('../../experimental/phraseology/'+n,import.meta.url),'utf8'));
const latin=createLatinPhraseology({phraseData:read('phrases.json'),nameData:read('names.json')});
const greekData=read('greek-phrases.json'),greek=createGreekPhraseology(greekData);
for(const [id,text] of [
 ['magno-itinere','Id ex itinere magno impetu Belgae oppugnare coeperunt.'],
 ['quo-minus','atque eo gravius ferre quo minus merito populi Romani accidissent'],
 ['hoc-est','Genus hoc est ex essedis pugnae.'],
 ['ad-extremum','resque esset iam ad extremum perducta casum'],
 ['res-gestae','His rebus gestis omni Gallia pacata'],
 ['hac-re','Hac re statim Caesar per speculatores cognita'],
 ['qua-re','Qua re concessa laeti'],
 ['magna-ex-parte','ex magna parte Morinorum ad eum legati venerunt'],
 ['paulo-post','paulo post mediam noctem naves solvit']
])test('attested negative context is suppressed in the common Latin facade: '+id,()=>{
 const r=latin.detect(text);assert.ok(!r.suggestions.some(h=>h.id==='phrase:'+id));assert.equal(r.automatic.length,0);
 assert.ok(r.contextRejected.some(h=>h.id==='phrase:'+id),'Missing explicit rejection evidence');
});
test('positive and unrelated contexts remain suggestions, not blanket lexical bans',()=>{
 for(const [id,text] of [['magno-itinere','magno itinere contendit'],['quo-minus','neque recusaturos quo minus perpetuo essent'],['paulo-post','Paulo post, Caesar venit.'],['res-gestae','res gestae'],['hoc-est','hoc est'],['qua-re','Qua re']]){
  assert.ok(latin.detect(text).suggestions.some(h=>h.id==='phrase:'+id),id);
 }
});
test('confirmed Greek identity survives catalogue removal without losing edit or language',async()=>{
 const opts={documentId:'fixture',revision:'r1',text:'ἐκ τούτου'};
 const d=await greek.openDocument(opts),h=d.detect().suggestions[0];d.accept(h.occurrenceId);d.edit(h.occurrenceId,{meaning:'entonces'});
 const reduced=structuredClone(greekData);reduced.entries=reduced.entries.filter(e=>e.id!==h.id);
 const next=await createGreekPhraseology(reduced).openDocument(opts);next.restore(d.snapshot());
 const p=next.vocabularyPlan({mode:'all'});assert.equal(p.groups[0].entryId,h.id);assert.equal(p.groups[0].language,'grc');
 assert.equal(p.groups[0].identity,h.identity);assert.equal(p.groups[0].meaning,'entonces');assert.equal(p.groups[0].runs[0].italic,false);
});
test('Greek manual groups cannot cross protected ranges or absorb non-Greek tokens',async()=>{
 const text='λόγος ἀγαθός bonum',ts=tokenizeGreek(text),ms=indices=>indices.map(i=>({start:ts[i].start,end:ts[i].end,exact:ts[i].word}));
 const d=await greek.openDocument({documentId:'d',revision:'r',text});
 assert.throws(()=>d.groupManual({kind:'phrase',members:ms([0,2]),headword:'λόγος bonum',meaning:'invalid'}));
 const t='λόγος ὁ ἀγαθός',tt=tokenizeGreek(t),p=await greek.openDocument({documentId:'d',revision:'r',text:t,protectedRanges:[{start:tt[1].start,end:tt[1].end}]});
 assert.throws(()=>p.groupManual({kind:'phrase',members:[tt[0],tt[2]].map(x=>({start:x.start,end:x.end,exact:x.word})),headword:'λόγος ἀγαθός',meaning:'invalid'}));
});
