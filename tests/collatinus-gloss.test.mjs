import test from 'node:test';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {collatinusEngine} from '../scripts/collatinus-gloss-catalogue.mjs';
import {translateSpanishValencianOnline} from '../online-translation.mjs';

test('full Collatinus catalogue agrees with Scrinium vocabulary and keeps source language and homographs',async()=>{
  const vendor=resolve('vendor/collatinus');
  const actual=await collatinusEngine(vendor,{adapter:resolve('collatinus-gloss.js')});
  const reference=await collatinusEngine(process.env.SCRINIUM_EXAMINATOR_JS||vendor);
  const rows=await actual.call('glossCatalogue');
  assert(rows.length>81000);
  const byId=new Map(rows.map(row=>[Number(row.sourceId),row]));
  assert.equal(byId.size,rows.length);
  let compared=0,refs=0,spanish=0,unknown=0;
  for(let offset=0;offset<rows.length;offset+=800){
    const batch=rows.slice(offset,offset+800);
    const baseline=await reference.call('vocabEntries',{lids:batch.map(r=>Number(r.sourceId))});
    for(const entry of baseline){
      const record=byId.get(entry.lid);
      assert.equal(record.scrinium.short,entry.trad,record.head);
      assert.equal(record.scrinium.note,entry.note,record.head);
    }
    compared+=baseline.length;
    for(const r of batch){
      if(r.references.length)refs++;
      if(r.resolved.language==='es')spanish++;
      if(r.resolved.languageCode==='ia'){unknown++;assert.equal(r.resolved.language,null);}
    }
  }
  assert(compared>81000&&refs>1000&&spanish>9000&&unknown>60000);
  const homographs=rows.filter(row=>/^accido\d*$/u.test(row.sourceKey));
  assert(homographs.length>=2);
  assert(new Set(homographs.map(row=>row.sourceId)).size>=2);
  assert(new Set(homographs.map(row=>row.short)).size>=2);
  console.log({catalogue:rows.length,compared,refs,spanish,unknown});
});

test('Spanish Collatinus glosses use the exact Valencian pair without a French pivot',async()=>{
  const calls=[];
  const fetcher=async(url,{body}={})=>{
    if(url.endsWith('/listPairs'))return Response.json({responseStatus:200,responseData:[{sourceLanguage:'spa',targetLanguage:'cat_valencia'}]});
    calls.push(body.get('langpair'));
    assert.equal(body.get('q'),'salir\n\nignorado\n\nanimal');
    return Response.json({responseStatus:200,responseData:{translatedText:'eixir\n\n*ignorado\n\nanimal'}});
  };
  await assert.rejects(translateSpanishValencianOnline(['salir'],{fetcher}),/consent/);
  const result=await translateSpanishValencianOnline(['salir','ignorado','animal'],{fetcher,onlineConsent:true});
  assert.deepEqual(result.output,['eixir',null,'animal']);
  assert.deepEqual(calls,['spa|cat_valencia']);
  assert.equal(result.verified,false);
});
