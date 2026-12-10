import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareBailly,partitionBailly,articleLocation,sha256,BAILLY_BLOCK_SIZE} from '../bailly-install.mjs';
import {buildBaillyLookup} from '../bailly-editorial.mjs';
const book=(name,type,count)=>({schema:'lexicon-classicum/stardict-1',metadata:{bookname:name,sametypesequence:type,wordcount:String(count),date:'test'},audit:{entries:count},synonyms:[],entries:Array.from({length:count},(_,ordinal)=>({ordinal,head:ordinal===0?'λόγος':ordinal===1?'λόγος ²':'test'+ordinal,offset:ordinal,size:1,sha256:'a'.repeat(64),fields:[{type,text:'<i>example</i>'}]}))});
function fixture(){
  const data={...book('Bailly','h',257),language:'grc',archive_sha256:'fixture',bibliography:book('biblio.2020','x',2),license_files:[{text:'fixture'}]};
  const pin={archiveSha256:'fixture',date:'test',entries:257,bibliography:2,sha256:'fixture'};
  return {data,pin};
}
test('installation splits the complete source into lossless blocks and headers',()=>{
  const {data,pin}=fixture(),p=partitionBailly(data,pin),blocks=new Map(p.blocks);
  assert.equal(BAILLY_BLOCK_SIZE,256);assert.equal(p.blocks.length,3);assert.equal(p.headers.length,257);assert.equal(p.bibliographyHeaders.length,2);
  assert.deepEqual(p.headers[0],{ordinal:0,head:'λόγος'});assert.deepEqual(blocks.get('a:1')[0],data.entries[256]);
  assert.deepEqual(blocks.get('biblio:0'),data.bibliography.entries);
  assert.deepEqual(articleLocation(256,257),{key:'a:1',index:0});
  assert.deepEqual(articleLocation(1,2,true),{key:'biblio:0',index:1});
  assert.throws(()=>articleLocation(257,257));
  assert.deepEqual(buildBaillyLookup(p.headers,p.synonyms).search('λόγος').entries.map(e=>e.ordinal),[0,1]);
});
test('digest mismatch and invalid source identities are rejected before storage',async()=>{
  const {data,pin}=fixture(),bytes=new TextEncoder().encode(JSON.stringify(data));
  pin.bytes=bytes.byteLength;pin.sha256=await sha256(bytes);
  const p=await prepareBailly(bytes,pin);assert.equal(p.meta.count,257);
  const changed=bytes.slice();changed[5]^=1;await assert.rejects(prepareBailly(changed,pin),/does not match/);
  data.entries[256].ordinal=255;assert.throws(()=>partitionBailly(data,pin),/indexed article/);
  data.entries[256].ordinal=256;data.bibliography.entries[0].fields[0].type='h';assert.throws(()=>partitionBailly(data,pin),/indexed article/);
});
