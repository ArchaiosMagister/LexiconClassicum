import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {citation,lemmaKey} from '../corpus-use.mjs';
import {compareIndex,indexVocabulary} from '../vocabulary.mjs';

test('las claves latinas admiten cantidad y las griegas conservan acentos',()=>{
 assert.equal(lemmaKey('la','1 pūella'),'puella');
 assert.equal(lemmaKey('la','vīr'),'uir');
 assert.equal(lemmaKey('grc','λόγος'),'λόγος');
 assert.notEqual(lemmaKey('grc','τίς'),lemmaKey('grc','τις'));
});

test('el índice conserva homógrafos y no se salta vecinos al faltar un lema',()=>{
 const index=indexVocabulary('la-logeion','amor\tlove\namo1\tlove\namo2\tlike\nara\taltar\n');
 const lookup=compareIndex('la',index);
 assert.deepEqual(lookup('amō').definitions.map(r=>r.head),['amo1','amo2']);
 assert.deepEqual(lookup('amō').after,['amor','ara']);
 assert.deepEqual(lookup('anima'),{definitions:[],before:['amo','amor'],after:['ara']});
 assert.deepEqual(lookup('ara').after,[]);
});

for(const [lang,n,total,lemma,hits] of [['la',2273,24715,'puella',20],['grc',13919,178020,'λόγος',216]]){
 test('Perseus · recuentos, referencias y muestras '+lang,()=>{
  const bytes=readFileSync(new URL('../perseus-'+lang+'.json.gz',import.meta.url));
  const data=JSON.parse(gunzipSync(bytes));
  assert.equal(data.total,total);
  assert.equal(data.sentences.length,n);
  assert.equal(data.entries[lemma][0],hits);
  let sum=0,previous=Infinity,rank=0,i=0;
  for(const [count,position,examples,pairs] of Object.values(data.entries).sort((a,b)=>b[0]-a[0])){
   i++;sum+=count;
   if(previous!==count)rank=i;
   previous=count;
   assert.equal(position,rank);
   assert.ok(examples.length<=Math.min(count,3));
   for(const [index,form] of examples)assert.ok(data.sentences[index][1].includes(form));
   for(const [other,relation,dependent,times,index] of pairs){
    assert.ok(other&&relation&&typeof dependent==='boolean'&&times>=2);
    assert.ok(data.sentences[index]?.[0]);
   }
  }
  assert.equal(sum,total);
 });
}

import {describeTag} from '../concordance.mjs';

for(const lang of ['la','grc']){
 test('cada aparición de '+lang+' apunta a su forma exacta y a un análisis en español',()=>{
  const read=name=>JSON.parse(gunzipSync(readFileSync(new URL('../'+name+'-'+lang+'.json.gz',import.meta.url))));
  const {entries,sentences}=read('perseus');
  const {occurrences,tags}=read('concordance');
  for(const tag of tags)assert.ok(describeTag(tag).length);
  for(const [key,[count,,examples]] of Object.entries(entries)){
   assert.equal(occurrences[key].length,count);
   for(const [n,start,length,tag] of occurrences[key]){
    assert.ok(tags[tag]);
    assert.ok(length>0&&start>=0&&start+length<=sentences[n][1].length);
   }
   for(const [n,form,start] of examples)assert.equal(sentences[n][1].slice(start,start+form.length),form);
  }
 });
}
test('los análisis del corpus se presentan en español',()=>{
 assert.deepEqual(describeTag('NOUN|Case=Abl|Gender=Fem|Number=Sing'),['sustantivo','ablativo','femenino','singular']);
 assert.deepEqual(describeTag('VERB|Mood=Ind|Person=3|Number=Plur'),['verbo','indicativo','3.ª persona','plural']);
});

test('la cita literaria proviene del pasaje XML y nunca del número de frase',()=>{
 const rows=new Map();
 for(const lang of ['la','grc']){
  const bytes=readFileSync(new URL('../perseus-'+lang+'.json.gz',import.meta.url));
  for(const [id,,reference] of JSON.parse(gunzipSync(bytes)).sentences){
   const item=citation(id,reference);
   assert.notEqual(item.author,'Perseus');
   assert.doesNotMatch(item.locus,/xml|@|urn:|chapter=/u);
   rows.set(id,item);
  }
 }
 assert.equal(rows.size,16192);
 assert.equal([...rows.values()].filter(r=>!r.locus).length,377);
 assert.deepEqual(rows.get('phi0959.phi006.perseus-lat1.tb.xml@288'),{author:'Ovidio',title:'Metamorfosis',locus:'I, 710–711'});
 assert.equal(rows.get('phi0620.phi001.perseus-lat1.tb.xml@82').locus,'I, 5');
 assert.equal(rows.get('tlg0016.tlg001.perseus-grc1.1.tb.xml@935').locus,'I, 126.4');
});
