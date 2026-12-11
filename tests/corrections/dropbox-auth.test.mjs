import {test} from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {pkceChallenge,createPendingAuthStorage,createDropboxCorrectionAuth,DROPBOX_CORRECTION_SCOPES} from '../../experimental/corrections/dropbox-auth.mjs';
import {createCorrectionSyncLifecycle} from '../../experimental/corrections/sync-lifecycle.mjs';
const clientId='pilot-public-client',redirectUri='https://example.test/lexicon/',accountId='dbid:synthetic';
const expected={clientId,accountId};
const scopes=DROPBOX_CORRECTION_SCOPES.join(' ');
function storage(){const map=new Map();return {map,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};}
function credentials(){let raw=null;return {async read(){return structuredClone(raw);},async write(v){raw=structuredClone(v);},async clear(){raw=null;}};}
function fixture({credentialStore=null,appNamespace='lexicon',backing=storage(),response={},fetchHook=null}={}){
 let time=1000000,requests=[];
 const pendingStorage=createPendingAuthStorage({storage:backing,appNamespace});
 const auth=createDropboxCorrectionAuth({clientId,redirectUri,pendingStorage,credentialStore,cryptoImpl:webcrypto,now:()=>time,
  fetchImpl:async(url,init)=>{const params=Object.fromEntries(init.body.entries());requests.push({url,params});if(fetchHook)await fetchHook(params);
   const data={access_token:'synthetic-access',expires_in:3600,token_type:'bearer',scope:scopes,
    ...(params.grant_type==='authorization_code'?{account_id:accountId}:{}),...response};
   return new Response(JSON.stringify(data),{headers:{'Content-Type':'application/json'}});
  }});
 return {auth,pendingStorage,requests,backing,advance:n=>time+=n};
}
const callback=begin=>redirectUri+'?code=synthetic-code&state='+new URL(begin.authorizationUrl).searchParams.get('state');
test('RFC 7636 PKCE challenge and authorization URL contain no secret or verifier',async()=>{
 assert.equal(await pkceChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk',{cryptoImpl:webcrypto}),'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
 const {auth,pendingStorage}=fixture(),begin=await auth.begin(),u=new URL(begin.authorizationUrl),p=pendingStorage.read();
 assert.equal(u.origin,'https://www.dropbox.com');assert.equal(u.searchParams.get('redirect_uri'),redirectUri);
 assert.equal(u.searchParams.get('code_challenge_method'),'S256');assert.equal(u.searchParams.get('code_challenge'),await pkceChallenge(p.verifier,{cryptoImpl:webcrypto}));
 assert.equal(u.searchParams.get('scope'),scopes);assert.equal(u.searchParams.get('token_access_type'),'online');
 assert.notEqual(p.state,p.verifier);assert.equal(u.searchParams.has('client_secret'),false);assert.equal(u.href.includes(p.verifier),false);
});
test('exact callback, one-time state and account binding; no secret in code exchange',async()=>{
 const {auth,requests,pendingStorage}=fixture(),b=await auth.begin({expectedAccountId:accountId});
 const p=pendingStorage.read();await assert.rejects(auth.complete(callback(b).replace('state='+p.state,'state=bad')),/state mismatch/);
 await assert.rejects(auth.complete(callback(b).replace('/lexicon/','/generador/')),/URI mismatch/);
 assert.equal(requests.length,0);
 const done=await auth.complete(callback(b),{expectedAccountId:accountId});assert.deepEqual(done.binding,expected);assert.equal(done.cleanUrl,redirectUri);
 assert.equal(pendingStorage.read(),null);assert.equal(requests[0].url,'https://api.dropboxapi.com/oauth2/token');
 assert.deepEqual(requests[0].params,{grant_type:'authorization_code',code:'synthetic-code',client_id:clientId,redirect_uri:redirectUri,code_verifier:p.verifier});
});
test('state consumption prevents replay and denial cannot start a token request',async()=>{
 const {auth,requests,pendingStorage}=fixture();const b=await auth.begin();await auth.complete(callback(b));
 await assert.rejects(auth.complete(callback(b)));assert.equal(requests.length,1);
 const next=await auth.begin();await assert.rejects(auth.complete(callback(next)+'&error=access_denied'),/cancelled/);
 assert.equal(pendingStorage.read(),null);assert.equal(requests.length,1);
});
test('expired or cross-app state, duplicate query parameters and wrong account fail closed',async()=>{
 const shared=storage(),a=fixture({backing:shared,appNamespace:'lexicon'}),b=fixture({backing:shared,appNamespace:'generador'});
 const x=await a.auth.begin(),y=await b.auth.begin();await assert.rejects(a.auth.complete(callback(y)),/state mismatch/);
 await assert.rejects(b.auth.complete(callback(y)+'&state=duplicate'),/state mismatch/);
 a.advance(10*60*1000+1);await assert.rejects(a.auth.complete(callback(x)),/expired/);
 const c=fixture({response:{account_id:'dbid:other'}}),z=await c.auth.begin({expectedAccountId:accountId});
 await assert.rejects(c.auth.complete(callback(z)),/account mismatch/);assert.equal(c.auth.binding(),null);
});
test('scope mismatch and surprise refresh token are rejected; expired online token requires reconnect',async()=>{
 for(const response of [{scope:'files.content.read'},{scope:scopes+' sharing.write'},{refresh_token:'unexpected'}]){
  const f=fixture({response});const b=await f.auth.begin();await assert.rejects(f.auth.complete(callback(b)));assert.equal(f.auth.binding(),null);
 }
 const f=fixture();await f.auth.complete(callback(await f.auth.begin()));assert.equal((await f.auth.getSession()).accessToken,'synthetic-access');
 f.advance(3600*1000);await assert.rejects(f.auth.getSession(),/reconnect/);
});
test('offline refresh is explicit, credential adapter separate, refresh requests coalesce',async()=>{
 const saved=credentials(),f=fixture({credentialStore:saved,response:{refresh_token:'synthetic-refresh'}});
 const b=await f.auth.begin({offline:true,expectedAccountId:accountId});await f.auth.complete(callback(b),{persist:true});
 assert.equal((await saved.read()).refreshToken,'synthetic-refresh');assert.equal((await f.auth.getSession()).refreshToken,undefined);
 const restored=fixture({credentialStore:saved});await assert.rejects(restored.auth.restore({expectedAccountId:'other'}));
 assert.equal(await restored.auth.restore({expectedAccountId:accountId}),true);
 const sessions=await Promise.all([restored.auth.getSession(),restored.auth.getSession()]);
 assert.deepEqual(sessions[0],sessions[1]);assert.equal(restored.requests.length,1);
 assert.equal(restored.requests[0].params.grant_type,'refresh_token');assert.equal(restored.requests[0].params.refresh_token,'synthetic-refresh');
 await restored.auth.disconnect();assert.equal(await saved.read(),null);assert.equal(restored.auth.binding(),null);
});
test('session-only offline authorization does not persist refresh token',async()=>{
 const saved=credentials(),f=fixture({credentialStore:saved,response:{refresh_token:'synthetic-refresh'}});
 await f.auth.complete(callback(await f.auth.begin({offline:true})));
 assert.equal(await saved.read(),null);assert.equal((await f.auth.getSession()).accountId,accountId);
});
test('disconnect prevents an in-flight refresh from restoring an old session',async()=>{
 const saved=credentials(),f=fixture({credentialStore:saved,response:{refresh_token:'synthetic-refresh'}});
 await f.auth.complete(callback(await f.auth.begin({offline:true})),{persist:true});
 let release;const blocker=new Promise(r=>release=r);
 const g=fixture({credentialStore:saved,fetchHook:()=>blocker});await g.auth.restore({expectedAccountId:accountId});
 const refreshing=g.auth.getSession();await g.auth.disconnect();release();await assert.rejects(refreshing,/superseded/);assert.equal(g.auth.binding(),null);
});
test('online lifecycle reconnects only when enabled and never creates/adopts automatically',async()=>{
 const events=new EventTarget(),calls=[],results=[];let enabled=true,connected=false;
 const c=createCorrectionSyncLifecycle({appNamespace:'lexicon',events,online:()=>connected,enabled:()=>enabled,onResult:r=>results.push(r),sync:{async synchronize(opts){calls.push(opts);return {status:'needs-create'};}}});
 c.start();assert.equal((await c.trigger()).status,'offline-or-disabled');
 connected=true;events.dispatchEvent(new Event('online'));await new Promise(r=>setImmediate(r));
 assert.deepEqual(calls,[{}]);assert.equal(results[0].status,'needs-create');enabled=false;
 events.dispatchEvent(new Event('online'));await new Promise(r=>setImmediate(r));assert.equal(calls.length,1);
 c.dispose();enabled=true;events.dispatchEvent(new Event('online'));await new Promise(r=>setImmediate(r));assert.equal(calls.length,1);
});
test('Web Locks avoid same-app overlap and explicit user recovery options remain explicit',async()=>{
 const events=new EventTarget(),calls=[],names=[];let occupied=true;
 const locks={async request(name,opts,fn){names.push({name,opts});return fn(occupied?null:{});}};
 const c=createCorrectionSyncLifecycle({events,appNamespace:'lexicon',online:()=>true,locks,sync:{async synchronize(opts){calls.push(opts);return {status:'synced'};}}});
 assert.equal((await c.trigger()).status,'busy');assert.equal(calls.length,0);
 occupied=false;assert.equal((await c.trigger({resumePending:true})).status,'synced');assert.deepEqual(calls,[{resumePending:true}]);assert.equal(names[0].opts.ifAvailable,true);
});

test('disconnect cannot leave a delayed credential write behind',async()=>{
 let raw=null,release,started;const began=new Promise(r=>started=r),block=new Promise(r=>release=r);
 const store={async read(){return structuredClone(raw);},async write(v){started();await block;raw=structuredClone(v);},async clear(){raw=null;}};
 const f=fixture({credentialStore:store,response:{refresh_token:'synthetic-refresh'}});
 const b=await f.auth.begin({offline:true});
 const completion=f.auth.complete(callback(b),{persist:true});
 const rejected=assert.rejects(completion,/superseded/);await began;
 const disconnected=f.auth.disconnect();release();await rejected;await disconnected;
 assert.equal(raw,null);assert.equal(f.auth.binding(),null);
});
