import test from 'node:test';
import assert from 'node:assert/strict';
import {translateOnline,onlineGroups,APERTIUM_URL,APERTIUM_BETA_URL,onlineLanguage} from '../online-translation.mjs';
const ok=translatedText=>new Response(JSON.stringify({responseStatus:200,responseData:{translatedText}}));
test('explicit online requests send only the selected text and direct language pair',async()=>{
  let calls=0;
  const result=await translateOnline(['prendre qqch.','aimer'],{fetcher:async(url,options)=>{
    calls++;assert.equal(url,APERTIUM_URL);assert.equal(options.method,'POST');
    assert.equal(options.credentials,'omit');assert.equal(options.referrerPolicy,'no-referrer');
    assert.equal(options.body.get('langpair'),'fra|spa');assert.equal(options.body.get('q'),'prendre quelque chose\n\naimer');
    return ok('tomar algo\n\namar');
  }});
  assert.equal(calls,1);assert.deepEqual(result,{engine:'apertium',output:['tomar algo','amar']});
  assert.equal(onlineLanguage('ca'),true);assert.equal(onlineLanguage('en'),false);
});
test('batch boundaries are verified before alignment; unknown output stays explicit',async()=>{
  let calls=0;
  const result=await translateOnline(['aimer','lacune','venir'],{fetcher:async(url,{body})=>{
    calls++;const q=body.get('q');return ok(q.includes('\n')?'un seul texte':q==='lacune'?'*lacune':q==='aimer'?'amar':'venir');
  }});
  assert.deepEqual(result.output,['amar',null,'venir']);assert.equal(calls,5);
});
test('online batches are bounded by UTF-8 bytes and fragment count',()=>{
  const texts=Array(40).fill('é'.repeat(500));
  const groups=onlineGroups(texts);
  assert.equal(groups.flat().length,40);
  for(const group of groups){assert.ok(group.length<=12);assert.ok(new TextEncoder().encode(group.map(x=>x.input).join('\n\n')).length<=4500);}
});
test('network failures are not mistaken for translated text',async()=>{
  await assert.rejects(translateOnline(['aimer'],{fetcher:async()=>new Response('error',{status:503})}),/HTTP 503/);
  const c=new AbortController();c.abort();
  let called=false;
  await assert.rejects(translateOnline(['aimer'],{signal:c.signal,fetcher:async()=>{called=true;return ok('amar');}}),{name:'AbortError'});
  assert.equal(called,false);
});

test('temporary primary-server outage uses the same provider alternate host',async()=>{
  const seen=[];
  const result=await translateOnline(['aimer'],{fetcher:async(url)=>{seen.push(url);return url===APERTIUM_URL?new Response('unavailable',{status:500}):ok('amar');}});
  assert.deepEqual(seen,[APERTIUM_URL,APERTIUM_BETA_URL]);assert.deepEqual(result.output,['amar']);
});

test('partial server outage is visible without losing successful aligned translations',async()=>{
 const source=Array.from({length:13},(_,i)=>'gloss '+i);
 const r=await translateOnline(source,{fetcher:async(url,{body})=>{
  const q=body.get('q');
  if(q==='gloss 12')return new Response('',{status:503});
  return ok(q.split('\n\n').map((_,i)=>'glosa '+i).join('\n\n'));
 }});
 assert.equal(r.output[0],'glosa 0');assert.equal(r.output[11],'glosa 11');
 assert.equal(r.output[12],null);assert.deepEqual(r.errors,['Apertium: HTTP 503.']);
});
test('fully marked Apertium output is not presented as a translation',async()=>{
 const r=await translateOnline(['aimer','venir'],{fetcher:async()=>ok('#aimer\n\nvenir')});
 assert.deepEqual(r.output,[null,'venir']);
});
