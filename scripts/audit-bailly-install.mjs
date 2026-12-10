import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {prepareBailly,articleLocation} from '../bailly-install.mjs';
import {buildBaillyLookup,splitBaillyHead} from '../bailly-editorial.mjs';
const bytes=await readFile(process.argv[2]);
const prepared=await prepareBailly(bytes),blocks=new Map(prepared.blocks);
const source=JSON.parse(bytes.toString('utf8'));
let records=0,originalBytes=0;
for(const [bibliography,entries] of [[false,source.entries],[true,source.bibliography.entries]]){
  const headers=bibliography?prepared.bibliographyHeaders:prepared.headers;
  const synonyms=bibliography?prepared.bibliographySynonyms:prepared.synonyms;
  for(const e of entries){
    const loc=articleLocation(e.ordinal,entries.length,bibliography);
    assert.deepEqual(blocks.get(loc.key)[loc.index],e);assert.deepEqual(headers[e.ordinal],{ordinal:e.ordinal,head:e.head});records++;originalBytes+=e.size;
  }
  assert.deepEqual(synonyms,bibliography?source.bibliography.synonyms:source.synonyms);
}
const lookup=buildBaillyLookup(prepared.headers,prepared.synonyms);
let queries=0;
for(const e of prepared.headers){for(const query of [e.head,splitBaillyHead(e.head).base]){assert.ok(lookup.search(query).entries.some(x=>x.ordinal===e.ordinal));queries++;}}
console.log(JSON.stringify({entries:prepared.meta.count,bibliography:prepared.meta.bibliographyCount,blocks:blocks.size,verifiedRecords:records,originalBytes,verifiedQueries:queries,headerBytes:Buffer.byteLength(JSON.stringify(prepared.headers)),revision:prepared.meta.revision},null,2));
