import {test} from 'node:test';
import assert from 'node:assert/strict';
import {candidateKey} from '../../portable-identity.mjs';
import {createNativeLatinRegistry,collectNativeLatinRegistry} from '../../experimental/lexicon/native-latin-registry.mjs';
const row=(sourceId,rawLemma,sourceKey=rawLemma,homograph=null)=>({sourceId:String(sourceId),rawLemma,sourceKey,model:'fixture',partOfSpeech:'v',homograph});
const data=[row(1,'accido','accido1','1'),row(2,'accido','accido2','2'),row(4,'sumo')];
const spanish={language:'la',kind:'lemma',targetId:candidateKey({source:'Collatinus',sourceId:4}),translations:{es:'tomar'},provenance:{type:'Collatinus',fingerprint:JSON.stringify(['sumo','fixture','sumo'])}};
const opts={expectedTotal:3,spanishRows:[spanish]};
test('complete registry retains untranslated candidates and homograph IDs',()=>{
 const r=createNativeLatinRegistry(data,opts),rows=r.rows();
 assert.equal(r.stats.identities,3);assert.equal(r.stats.spanish,1);assert.equal(r.stats.withoutSpanish,2);
 assert.equal(rows[0].headword,rows[1].headword);assert.notEqual(rows[0].targetId,rows[1].targetId);
 assert.equal(rows[0].translations.es,null);assert.equal(rows[2].translations.es,'tomar');
 assert.equal(r.lookup(JSON.stringify(['accido2','fixture','accido'])).sourceId,'2');
 rows[0].headword='mutated';assert.equal(r.rows()[0].headword,'accido');
});
test('exact fingerprints can collide; never choose one or overlay by spelling',()=>{
 const a=[data[0],{...data[0],sourceId:'2'},data[2]];
 const r=createNativeLatinRegistry(a,opts);
 assert.equal(r.stats.ambiguousFingerprints,1);assert.equal(r.lookup(a[0].provenance?.fingerprint??JSON.stringify(['accido1','fixture','accido'])),null);
 assert.throws(()=>createNativeLatinRegistry(data,{...opts,spanishRows:[{...spanish,targetId:candidateKey({source:'Collatinus',sourceId:1})}]}));
 assert.throws(()=>createNativeLatinRegistry([data[0],data[0],data[2]],opts));
 assert.throws(()=>createNativeLatinRegistry(data.slice(0,2),opts));
});
test('native pages bounded, ordered and abortable; no partial inventory returned',async()=>{
 const progress=[],calls=[],api={async latinCatalogue({offset,limit}){calls.push(offset);return {source:'Collatinus',total:3,offset,rows:data.slice(offset,offset+limit),nextOffset:offset+limit<3?offset+limit:null};}};
 const r=await collectNativeLatinRegistry(api,{...opts,pageSize:2,onProgress:p=>progress.push(p.completed)});
 assert.deepEqual(calls,[0,2]);assert.deepEqual(progress,[2,3]);assert.equal(r.stats.identities,3);
 const controller=new AbortController();
 await assert.rejects(collectNativeLatinRegistry(api,{...opts,pageSize:1,signal:controller.signal,onProgress:()=>controller.abort()}));
 await assert.rejects(collectNativeLatinRegistry({latinCatalogue:async()=>({source:'Collatinus',total:3,offset:0,rows:[],nextOffset:null})},opts));
});


test('source glyph normalization changes display only, never raw native fingerprint or identity',()=>{
 const input=[row(1,'Scўthae','scythae'),row(2,'Scа','sca')],before=structuredClone(input);
 const registry=createNativeLatinRegistry(input,{expectedTotal:2}),rows=registry.rows();
 assert.deepEqual(input,before);assert.equal(rows[0].headword,'Scy\u0306thae');assert.equal(rows[0].provenance.sourceOrthography.originalHead,'Scўthae');
 assert.equal(registry.lookup(JSON.stringify(['scythae','fixture','Scўthae'])).sourceId,'1');
 assert.equal(registry.lookup(JSON.stringify(['scythae','fixture','Scy\u0306thae'])),null);
 assert.equal(rows[1].headword,'Scа');assert.equal(registry.stats.sourceEncodingCorrections,1);
});
