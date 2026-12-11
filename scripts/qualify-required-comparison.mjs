// Real baseline and real preserved morphological sources, no user data or
// outputs containing private curricular text. No write to the host repository.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {openPinnedRequiredBaseline,createCurriculumIndex,compareRequired,spellingKey} from '../experimental/lexicon/curriculum-bridge.mjs';
import {schoolGlossCatalogue} from './collatinus-gloss-catalogue.mjs';
import {buildReverseRows} from '../experimental/lexicon/reverse-search.mjs';
import {recoverPackage} from './recover-eulexis-from-generador.mjs';
import {openPinnedLegacyGreekIndex} from '../experimental/corrections/eulexis-legacy-identities.mjs';
import {candidateKey} from '../portable-identity.mjs';
import {collectNativeLatinRegistry} from '../experimental/lexicon/native-latin-registry.mjs';
import {openNativeLatinCatalogue} from './native-latin-catalogue.mjs';
if(!process.argv[2])throw Error('Provide pinned local host fixture');
const host=resolve(process.argv[2]),snapshot=await openPinnedRequiredBaseline(await readFile(join(host,'required-latin-units.js')));
const read=n=>readFile(new URL('../experimental/phraseology/'+n,import.meta.url),'utf8').then(JSON.parse);
const rows=await buildReverseRows({collatinusCatalogueBytes:new TextEncoder().encode(await schoolGlossCatalogue(resolve('.'))),latinPhraseData:await read('phrases.json'),latinNameData:await read('names.json'),greekPhraseData:await read('greek-phrases.json'),greekNameData:await read('greek-onomastics.json')});
const recovered=await recoverPackage(host),greek=await openPinnedLegacyGreekIndex(recovered.bytes);
for(const r of greek.entries())rows.push({language:'grc',kind:'lemma',targetId:candidateKey({source:'Eulexis',sourceId:r.id}),headword:r.head,review:'source-morphology-only',provenance:{type:'Eulexis',sourceId:r.id}});
const native=await collectNativeLatinRegistry(await openNativeLatinCatalogue(),{spanishRows:rows.filter(r=>r.provenance.type==='Collatinus')});
const legacyIndex=createCurriculumIndex(rows);
const index=createCurriculumIndex([...native.rows(),...rows.filter(r=>r.provenance.type!=='Collatinus')]),results={},unmatched=[];
assert.equal(index.size,81981+98518+949);
for(const course of ['latin1','latin4','greek1']){
 const all=compareRequired(snapshot,{course,index,includeReserve:true}),normal=compareRequired(snapshot,{course,index});
 assert.equal(all.counts.confirmed,0); // normative rows lack explicit identities
 assert.equal(all.counts.rows,{latin1:117,latin4:127,greek1:172}[course]);
 assert.equal(normal.counts.rows,{latin1:117,latin4:104,greek1:172}[course]);
 const previous=compareRequired(snapshot,{course,index:legacyIndex,includeReserve:true});
 assert.ok(all.counts.notFound<=previous.counts.notFound);
 results[course]={previous:previous.counts,all:all.counts,nonReserve:normal.counts,excludedReserve:normal.excluded.reserve};
 for(const row of all.rows.filter(r=>r.status==='not-found'))unmatched.push({course,unit:row.row.unit,entry:row.row.entry,rowId:row.row.rowId});
}
const ud4=compareRequired(snapshot,{course:'latin1',throughUnit:'UD4',index});
const heads=new Set(ud4.rows.map(x=>spellingKey(x.row.entry,'la',{relaxed:true})));
for(const h of ['bos','probus','rex','civis','corpus','silva','peto','porta'])assert(!heads.has(spellingKey(h,'la',{relaxed:true})),h);
for(const h of ['dux','consul','miles','hostis','urbs','castra','vinco'])assert(heads.has(spellingKey(h,'la',{relaxed:true})),h);
const probes={};
for(const [lang,query] of [['la','lavo'],['grc','πρῶτος'],['grc','ἐκ'],['grc','ἐξ'],['grc','θάλασσα'],['grc','νεανίας'],['grc','νεανίης'],['grc','ἀποθνήσκω'],['grc','θνῄσκω'],['grc','θνήσκω'],['grc','σώζω']])probes[query]=index.lookup(query,lang).slice(0,20).map(t=>({head:t.headword,id:t.provenance.sourceId??null,source:t.provenance.type}));
const strip=s=>s.normalize('NFD').toLowerCase().replace(/\p{M}/gu,'').replaceAll('ς','σ');
const nearbyGreek=greek.entries().filter(r=>/^(νεανι|αποθνησκ|σωι?ζ|θαλαττ|θαλασσ)/u.test(strip(r.head))).slice(0,80);
console.log(JSON.stringify({probes,nearbyGreek}));
console.log(JSON.stringify({snapshotRows:snapshot.rows.length,indexSize:index.size,nativeLatin:native.stats,results,latin1UD4:ud4.counts,unmatched,automaticConfirmations:0}));
