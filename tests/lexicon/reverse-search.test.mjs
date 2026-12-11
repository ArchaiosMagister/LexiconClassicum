import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {webcrypto} from 'node:crypto';
import {candidateKey,glossKey} from '../../portable-identity.mjs';
import {buildReverseRows,createReverseLexicon} from '../../experimental/lexicon/reverse-search.mjs';
import {makeSenseReference} from '../../experimental/corrections/migration-identities.mjs';
import {emptyJournal,appendCorrection,mergeJournals} from '../../experimental/corrections/journal.mjs';
const read=n=>JSON.parse(readFileSync(new URL('../../experimental/phraseology/'+n,import.meta.url),'utf8'));
const phraseRows=await buildReverseRows({latinPhraseData:read('phrases.json'),latinNameData:read('names.json'),greekPhraseData:read('greek-phrases.json'),greekNameData:read('greek-onomastics.json')});
const r=createReverseLexicon(phraseRows);
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const target=n=>candidateKey({source:'Collatinus',sourceId:n});
const origin={app:'lexicon',deviceId:id(100)};
const row=(n,head,es,va=null)=>({language:'la',kind:'lemma',targetId:target(n),headword:head,translations:{es,'ca-valencia':va},provenance:{type:'fixture'},review:'fixture',details:{}});
const change=(j,n,t,value,locale='es',field='translation',expectedHeads=[],more={})=>appendCorrection(j,{id:id(n),record:{language:'la',kind:'lemma',targetId:t,field,locale},operation:'set',value,origin,at:'2026-12-11T00:00:00.000Z',expectedHeads,...more});
test('all real phrase and name identities searchable without merging language or source',()=>{
 assert.equal(r.stats.entries,949);assert.equal(r.stats.byLanguage.la,356);assert.equal(r.stats.byLanguage.grc,593);
 assert.ok(r.search('amanecer',{language:'la',limit:100}).matches.some(m=>m.headword==='prima luce'));
 assert.ok(r.search('Heracles',{language:'grc'}).matches.some(m=>m.provenance.id==='grc:proper:herakles'));
 assert.ok(r.search('amanecer',{language:'grc'}).matches.some(m=>m.headword.includes('ἡμέρ')));
 assert.equal(r.search('Zeus',{locale:'ca-valencia'}).total,0);
 assert.equal(r.search('Heracles',{language:'grc'}).selected,null);
});
test('query boundaries, prefix, exact phrase, accent handling and stable pagination',()=>{
 const x=createReverseLexicon([row(1,'a','tomar, tomar a la fuerza'),row(2,'b','retomar'),row(3,'c','café'),row(4,'d','cafe'),row(5,'e','año'),row(6,'f','ano')]);
 assert.equal(x.search('tomar',{mode:'exact'}).total,1);
 assert.equal(x.search('toma').total,1);
 assert.equal(x.search('a la fuerza',{mode:'phrase'}).total,1);
 assert.equal(x.search('retom').total,1);
 assert.equal(x.search('cafe',{mode:'exact'}).matches[0].headword,'d');
 assert.equal(x.search('cafe',{accentFold:false}).total,1);
 assert.equal(x.search('ano',{mode:'exact'}).total,1);
 const p=x.search('cafe',{limit:1}),q=x.search('cafe',{limit:1,offset:1});assert.equal(p.total,2);assert.notEqual(p.matches[0].targetId,q.matches[0].targetId);assert.equal(p.truncated,true);
});
test('Valencian accents and punctuation, ç and geminated l preserved, no Spanish fallback',()=>{
 const x=createReverseLexicon([row(1,'a','salir','eixir'),row(2,'b','solicitar','sol·licitar'),row(3,'c','fuerza','força'),row(4,'d','juicio','juí'),row(5,'e','juicio')]);
 assert.equal(x.search('eixir',{locale:'es'}).total,0);
 assert.equal(x.search('salir',{locale:'ca-valencia'}).total,0);
 assert.equal(x.search('sol·licitar',{locale:'ca-valencia'}).total,1);
 assert.equal(x.search('sollicitar',{locale:'ca-valencia'}).total,0);
 assert.equal(x.search('forca',{locale:'ca-valencia'}).total,0);
 assert.equal(x.search('jui',{locale:'ca-valencia'}).total,1);
});
test('active teacher gloss replaces source search; explicit originals remain inspectable',()=>{
 const base=[row(1,'sumo','tomar','prendre'),row(2,'capio','asir')],j=change(emptyJournal(),1,target(1),'asir');
 const x=createReverseLexicon(base,{journal:j});
 assert.equal(x.search('tomar').total,0);
 assert.equal(x.search('tomar',{includeOriginals:true}).matches[0].matched.origin,'original');
 const hits=x.search('asir').matches;assert.equal(hits[0].targetId,target(1));assert.equal(hits[0].glosses.es.original,'tomar');assert.equal(hits[0].glosses.es.effective,'asir');
 assert.equal(x.search('prendre',{locale:'ca-valencia'}).total,1);
 const del=change(j,2,target(1),undefined,'es','translation',[id(1)],{operation:'delete'});assert.equal(createReverseLexicon(base,{journal:del}).search('tomar').total,1);
});
test('same-field conflict exposes alternatives but has no effective gloss or selected winner',()=>{
 const base=[row(1,'sumo','tomar')],a=change(emptyJournal(),1,target(1),'asir'),b=change(emptyJournal(),2,target(1),'coger'),j=mergeJournals(a,b),x=createReverseLexicon(base,{journal:j});
 for(const q of ['tomar','asir','coger']){const hit=x.search(q).matches[0];assert.equal(hit.glosses.es.state,'conflict');assert.equal(hit.glosses.es.effective,null);assert.equal(hit.selected,null);}
 assert.equal(x.stats.conflicts,1);
});
test('citation edit changes display not identity, unknown correction target remains unmapped',()=>{
 const j=change(change(emptyJournal(),1,target(1),'sumo, sumpsi, sumptum (3ª)',null,'citation'),2,target(99),'unknown');
 const x=createReverseLexicon([row(1,'sumo','tomar')],{journal:j});
 assert.equal(x.search('tomar').matches[0].headword,'sumo, sumpsi, sumptum (3ª)');assert.equal(x.search('tomar').matches[0].targetId,target(1));
 assert.equal(x.search('unknown').total,0);assert.equal(x.unmapped().length,1);
});
test('separate local target and exact reviewed dictionary sense, no unapproved or stale translation',async()=>{
 const record={language:'la',authority:'Gaffiot 2016',ordinal:3,index:1,senseId:'fixture',kind:'source-extract',source:'fixture français',label:'',qualifier:'',path:[],span:null};
 const ref=await makeSenseReference(glossKey(record),{cryptoImpl:webcrypto});
 const options={reviewedSenses:[{senseRef:ref,approved:true,headword:'lemma',translations:{es:'traducción docente','ca-valencia':null}}],loadGlosses:async()=>[record],cryptoImpl:webcrypto};
 const rows=await buildReverseRows(options);assert.equal(rows.length,1);assert.equal(createReverseLexicon(rows).search('docente').matches[0].targetId,ref);
 assert.equal(JSON.stringify(rows).includes(record.source),false);
 await assert.rejects(buildReverseRows({...options,loadGlosses:async()=>[{...record,source:'different'}]}));
 await assert.rejects(buildReverseRows({additional:[{language:'la',kind:'lemma',targetId:target(1),headword:'sumo'}]}));
 const extra=await buildReverseRows({additional:[{language:'la',kind:'lemma',targetId:target(1),headword:'sumo',approved:true}]});
 const j=change(emptyJournal(),1,target(1),'tomar');assert.equal(createReverseLexicon(extra,{journal:j}).search('tomar').total,1);
});
test('immutable results, duplicates and invalid limits rejected',()=>{
 const x=createReverseLexicon([row(1,'a','tomar')]);x.search('tomar').matches[0].glosses.es.effective='bad';
 assert.equal(x.search('tomar').matches[0].glosses.es.effective,'tomar');
 assert.throws(()=>createReverseLexicon([row(1,'a','a'),row(1,'b','b')]));
 assert.throws(()=>x.search('tomar',{limit:0}));assert.throws(()=>x.search('***'));assert.throws(()=>x.search('tomar',{locale:'fr'}));
});
