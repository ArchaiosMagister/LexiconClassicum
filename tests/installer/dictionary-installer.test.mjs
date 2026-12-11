import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createInstallCoordinator,createLexiconDictionaryInstaller} from '../../experimental/installer/dictionary-installer.mjs';
const resource=(overrides={})=>({language:'la',name:'Fixture',edition:'test',count:2,maxBytes:4,downloadBytes:4,downloadEnabled:true,sourceUrl:'https://example.test/fixture',async prepare(blob){if(await blob.text()!=='good')throw Error('wrong hash');return blob;},...overrides});
function coreFixture(initial={installed:false},overrides={}){
 let state=initial,calls=0;
 return {get calls(){return calls;},setState(v){state=v;},async dictionaryStatus(){return state;},async installDictionary(language,{file}){calls++;assert.equal(await file.text(),'good');state={installed:true,count:2};return state;},...overrides};
}
const response=s=>new Response(s,{status:200});
test('first use and postpone never download; reopen shows only genuinely missing resources',async()=>{
 const core=coreFixture();let fetches=0;
 const i=createInstallCoordinator({core,resources:[resource()],fetchImpl:async()=>{fetches++;return response('good');}});
 assert.equal((await i.firstUse()).show,true);assert.equal(fetches,0);
 i.defer();assert.equal((await i.firstUse()).show,false);i.reopen();assert.equal((await i.firstUse()).show,true);
 core.setState({installed:true,count:2});assert.equal((await i.firstUse()).show,false);assert.equal(fetches,0);
 core.setState({installed:false});await assert.rejects(()=>i.install({language:'la',method:'download'}),/consent/);assert.equal(fetches,0);
});
test('explicit download sends no credentials, validates bytes and confirms worker status',async()=>{
 const core=coreFixture(),stages=[],i=createInstallCoordinator({core,resources:[resource()],fetchImpl:async(url,opts)=>{
  assert.equal(url,'https://example.test/fixture');assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');return response('good');
 }});
 const stop=i.subscribe(s=>stages.push(s.phase));const r=await i.install({language:'la',method:'download',consent:true});stop();
 assert.equal(r.status,'installed');assert.equal(core.calls,1);assert.deepEqual([...new Set(stages)],['checking','downloading','validating','installing','checking-result','installed']);
 assert.equal((await i.firstUse()).show,false);
});
test('installed skip prevents download and preserves prior; explicit repair required for inconsistent metadata',async()=>{
 const core=coreFixture({installed:true,count:2});let fetches=0;
 const i=createInstallCoordinator({core,resources:[resource()],fetchImpl:async()=>{fetches++;return response('good');}});
 assert.equal((await i.install({language:'la',method:'download',consent:true})).status,'already-installed');
 assert.equal(fetches,0);assert.equal(core.calls,0);
 core.setState({installed:true,count:1});assert.equal((await i.inspect())[0].state,'inconsistent');
 assert.equal((await i.install({language:'la',method:'download',consent:true})).status,'error');assert.equal(fetches,0);
 assert.equal((await i.install({language:'la',method:'local',file:new Blob(['good']),consent:true,replace:true})).status,'installed');
});
test('wrong size, hash, HTTP error and excess bytes never reach worker import',async()=>{
 for(const res of [response('bad'),response('evil'),response('toolong'),new Response('no',{status:404})]){
  const core=coreFixture(),i=createInstallCoordinator({core,resources:[resource()],fetchImpl:async()=>res});
  assert.equal((await i.install({language:'la',method:'download',consent:true})).status,'error');assert.equal(core.calls,0);
 }
});
test('cancellation before commit and concurrent requests; retry is explicit',async()=>{
 const core=coreFixture();let resolve;
 const i=createInstallCoordinator({core,resources:[resource()],fetchImpl:(_url,{signal})=>new Promise((a,b)=>{resolve=a;signal.addEventListener('abort',()=>b(signal.reason),{once:true});})});
 const p=i.install({language:'la',method:'download',consent:true});
 while(!resolve)await new Promise(r=>setImmediate(r));
 await assert.rejects(()=>i.install({language:'la',method:'local',file:new Blob(['good']),consent:true}),/active/);
 assert.equal(i.cancel(),true);assert.equal((await p).status,'cancelled');assert.equal(core.calls,0);
 assert.equal((await i.install({language:'la',method:'local',file:new Blob(['good']),consent:true})).status,'installed');
});
test('worker commit cannot be cancelled; lost response is verification-pending not false success',async()=>{
 let release,committing=false;
 const core=coreFixture({installed:false},{async installDictionary(){committing=true;await new Promise(r=>{release=r;});throw Error('worker reply lost');}});
 const i=createInstallCoordinator({core,resources:[resource()]});
 const pending=i.install({language:'la',method:'local',file:new Blob(['good']),consent:true});
 while(!committing)await new Promise(r=>setImmediate(r));
 assert.equal(i.cancel(),false);release();assert.equal((await pending).status,'verification-pending');
});
test('metadata unavailable or changed by another tab does not overwrite',async()=>{
 const core=coreFixture({installed:false});const i=createInstallCoordinator({core,resources:[resource({async prepare(blob){core.setState({installed:true,count:2});return blob;}})]});
 assert.equal((await i.install({language:'la',method:'local',file:new Blob(['good']),consent:true})).status,'already-installed');assert.equal(core.calls,0);
 core.setState({installed:false,error:'blocked'});assert.equal((await i.inspect())[0].state,'unavailable');
 assert.equal((await i.install({language:'la',method:'local',file:new Blob(['good']),consent:true})).status,'error');
});
test('production wrapper exposes only allowed languages and keeps Bailly download gate closed',async()=>{
 let fetches=0;const core=coreFixture();
 const i=createLexiconDictionaryInstaller({core,languages:['la'],fetchImpl:async()=>{fetches++;return response('bad');}});
 assert.deepEqual((await i.inspect()).map(r=>r.language),['la']);
 await assert.rejects(()=>i.install({language:'grc',method:'download',consent:true}));
 const both=createLexiconDictionaryInstaller({core,fetchImpl:async()=>{fetches++;return response('bad');}});
 const grc=(await both.inspect()).find(r=>r.language==='grc');assert.equal(grc.downloadEnabled,false);
 await assert.rejects(()=>both.install({language:'grc',method:'download',consent:true}),/qualification/);
 assert.equal(fetches,0);
 assert.equal((await both.install({language:'la',method:'local',file:new Blob(['bad']),consent:true})).status,'error');
 assert.equal((await both.install({language:'grc',method:'local',file:new Blob(['bad']),consent:true})).status,'error');assert.equal(core.calls,0);
});
test('persistence is optional and never claimed when browser denies it',async()=>{
 const core=coreFixture(),i=createInstallCoordinator({core,resources:[resource()],storage:{async estimate(){return {quota:10,usage:8};},async persist(){return false;}}});
 assert.deepEqual(await i.storageEstimate(),{quota:10,usage:8});await assert.rejects(()=>i.requestPersistence());assert.deepEqual(await i.requestPersistence({consent:true}),{supported:true,granted:false});
});
