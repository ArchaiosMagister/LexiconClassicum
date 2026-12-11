// Public-client OAuth PKCE/S256. No client secret, credentials in journal,
// automatic account switch, cross-app token transfer or live registration.
import {normalizeBinding, sameBinding} from './local-store.mjs';
export const DROPBOX_CORRECTION_SCOPES=Object.freeze(['files.content.read','files.content.write']);
const AUTH='https://www.dropbox.com/oauth2/authorize',TOKEN='https://api.dropboxapi.com/oauth2/token';
const TTL=10*60*1000,SKEW=60*1000;
const copy=value=>structuredClone(value);
const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
const opaque=s=>typeof s==='string'&&s.length>0&&s.length<=32768&&/^[^\s]+$/u.test(s);
const namespace=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9._:-]{0,100}$/u.test(s);
const verifierPattern=/^[A-Za-z0-9._~-]{43,128}$/u;
const statePattern=/^[A-Za-z0-9_-]{43}$/u;
const encoder=new TextEncoder();
const base64url=bytes=>{
 const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';let out='';
 for(let i=0;i<bytes.length;i+=3){const n=(bytes[i]<<16)|((bytes[i+1]??0)<<8)|(bytes[i+2]??0);out+=alphabet[(n>>>18)&63]+alphabet[(n>>>12)&63];if(i+1<bytes.length)out+=alphabet[(n>>>6)&63];if(i+2<bytes.length)out+=alphabet[n&63];}
 return out;
};
const random=(cryptoImpl,n=32)=>base64url(cryptoImpl.getRandomValues(new Uint8Array(n)));
export async function pkceChallenge(verifier,{cryptoImpl=globalThis.crypto}={}){
 assert(verifierPattern.test(verifier),'Invalid PKCE verifier');
 return base64url(new Uint8Array(await cryptoImpl.subtle.digest('SHA-256',encoder.encode(verifier))));
}
export function createPendingAuthStorage({storage,appNamespace}={}){
 assert(storage&&namespace(appNamespace),'Explicit OAuth session storage namespace required');
 const key='lexicon-corrections-pkce-pilot:'+appNamespace;
 return Object.freeze({
  read(){const raw=storage.getItem(key);if(raw===null)return null;try{return JSON.parse(raw);}catch{throw Error('Malformed OAuth pending state');}},
  write(value){storage.setItem(key,JSON.stringify(value));},
  clear(){storage.removeItem(key);}
 });
}
function canonicalRedirect(uri){
 assert(typeof uri==='string','Explicit registered callback required');
 const u=new URL(uri);
 assert((u.protocol==='https:'||u.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(u.hostname))&&!u.username&&!u.password&&!u.search&&!u.hash&&u.href===uri,'Exact registered HTTPS callback required');
 return u.href;
}
function scopes(raw,previous=null){
 const values=raw===undefined?previous:typeof raw==='string'?raw.trim().split(/\s+/u):null;
 assert(Array.isArray(values)&&new Set(values).size===values.length&&values.every(x=>DROPBOX_CORRECTION_SCOPES.includes(x))&&DROPBOX_CORRECTION_SCOPES.every(s=>values.includes(s)),'Dropbox correction permissions differ from requested scope');
 return [...DROPBOX_CORRECTION_SCOPES];
}
function checkPending(p,clientId,redirectUri,now){
 assert(p&&p.schema==='lexicon-corrections-pkce/1'&&p.clientId===clientId&&p.redirectUri===redirectUri&&statePattern.test(p.state)&&verifierPattern.test(p.verifier)&&Number.isSafeInteger(p.createdAt)&&p.createdAt<=now&&now-p.createdAt<=TTL&&typeof p.offline==='boolean','OAuth pending state missing, expired or incompatible');
 if(p.expectedAccountId!==null)assert(opaque(p.expectedAccountId),'Invalid bound account');
 return p;
}
export function createDropboxCorrectionAuth({clientId,redirectUri,pendingStorage,credentialStore=null,cryptoImpl=globalThis.crypto,fetchImpl=globalThis.fetch,now=()=>Date.now()}={}){
 assert(opaque(clientId)&&clientId.length<=128&&pendingStorage&&typeof pendingStorage.read==='function'&&typeof pendingStorage.write==='function'&&typeof pendingStorage.clear==='function'&&typeof fetchImpl==='function','Explicit public client and isolated OAuth pending storage required');
 const redirect=canonicalRedirect(redirectUri);
 if(credentialStore)assert(['read','write','clear'].every(k=>typeof credentialStore[k]==='function'),'Invalid isolated credential storage adapter');
 let session=null,refreshFlight=null,generation=0,credentialTail=Promise.resolve();
 // Serialize credential mutations with disconnect. An asynchronous stale
 // write must never restore a refresh token after the user unlinks the app.
 function withCredentials(fn){const task=credentialTail.then(fn);credentialTail=task.catch(()=>{});return task;}
 const options={cryptoImpl};
 function currentTime(){const t=now();assert(Number.isSafeInteger(t)&&t>=0,'Invalid OAuth clock');return t;}
 function assertCurrent(g){assert(g===generation,'OAuth operation superseded');}
 async function tokenRequest(params){
  let r;try{r=await fetchImpl(TOKEN,{method:'POST',redirect:'error',cache:'no-store',credentials:'omit',
   headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(params),
   ...(typeof globalThis.AbortSignal?.timeout==='function'?{signal:globalThis.AbortSignal.timeout(60000)}:{})});}
  catch{throw Error('Dropbox authorization connection failed');}
  if(!r.ok)throw Error('Dropbox authorization rejected (HTTP '+r.status+')');
  try{return await r.json();}catch{throw Error('Invalid Dropbox token response');}
 }
 function validateToken(raw,{expectedAccountId=null,previous=null,offline=false}={}){
  assert(raw&&typeof raw.token_type==='string'&&raw.token_type.toLowerCase()==='bearer'&&opaque(raw.access_token)&&Number.isSafeInteger(raw.expires_in)&&raw.expires_in>60&&raw.expires_in<=7*24*60*60,'Invalid Dropbox access token response');
  const accountId=raw.account_id??previous?.accountId;
  assert(opaque(accountId)&&accountId.length<=256&&(expectedAccountId===null||accountId===expectedAccountId)&&(!previous||accountId===previous.accountId)&&!raw.team_id,'Dropbox account mismatch');
  const granted=scopes(raw.scope,previous?.scopes??null),refreshToken=offline?(raw.refresh_token??previous?.refreshToken):null;
  assert(!offline||opaque(refreshToken),'Persistent authorization was not granted');
  if(!offline)assert(raw.refresh_token===undefined,'Unexpected long-lived credential');
  return {clientId,accountId,scopes:granted,accessToken:raw.access_token,expiresAt:currentTime()+raw.expires_in*1000,refreshToken};
 }
 function publicSession(s){return {clientId:s.clientId,accountId:s.accountId,scopes:[...s.scopes],accessToken:s.accessToken};}
 async function begin({offline=false,expectedAccountId=null}={}){
  assert(typeof offline==='boolean'&&(expectedAccountId===null||opaque(expectedAccountId)),'Invalid authorization preferences');
  const g=++generation,state=random(cryptoImpl),verifier=random(cryptoImpl);
  const challenge=await pkceChallenge(verifier,options);assertCurrent(g);
  pendingStorage.write({schema:'lexicon-corrections-pkce/1',clientId,redirectUri:redirect,state,verifier,createdAt:currentTime(),offline,expectedAccountId});
  const u=new URL(AUTH);
  u.search=new URLSearchParams({client_id:clientId,redirect_uri:redirect,response_type:'code',state,code_challenge:challenge,code_challenge_method:'S256',scope:DROPBOX_CORRECTION_SCOPES.join(' '),token_access_type:offline?'offline':'online'}).toString();
  return {authorizationUrl:u.href,expiresInMs:TTL,offline};
 }
 async function complete(callbackUrl,{persist=false,expectedAccountId=null}={}){
  assert(typeof callbackUrl==='string'&&typeof persist==='boolean'&&(expectedAccountId===null||opaque(expectedAccountId)),'Invalid OAuth callback options');
  const u=new URL(callbackUrl),clean=new URL(u.href);clean.search='';clean.hash='';
  assert(clean.href===redirect&&!u.hash,'OAuth callback URI mismatch');
  const p=checkPending(pendingStorage.read(),clientId,redirect,currentTime());
  assert(u.searchParams.getAll('state').length===1&&u.searchParams.get('state')===p.state,'OAuth state mismatch');
  // Consume the correct state even if the request was denied. Never exchange twice.
  pendingStorage.clear();const g=++generation;
  assert(!u.searchParams.has('error')&&u.searchParams.getAll('code').length===1&&opaque(u.searchParams.get('code')),'Dropbox authorization cancelled or malformed');
  assert(!persist||p.offline&&credentialStore,'Explicit persistent authorization storage required');
  assert(expectedAccountId===null||p.expectedAccountId===null||expectedAccountId===p.expectedAccountId,'Bound account changed during authorization');
  const expected=expectedAccountId??p.expectedAccountId;
  const raw=await tokenRequest({grant_type:'authorization_code',code:u.searchParams.get('code'),client_id:clientId,redirect_uri:redirect,code_verifier:p.verifier});
  assertCurrent(g);
  const next=validateToken(raw,{expectedAccountId:expected,offline:p.offline});
  // A refresh token is only written to an independently provided credential
  // store after explicit consent. Session-only authorization remains in memory.
  if(persist){
   await withCredentials(async()=>{
    assertCurrent(g);
    await credentialStore.write({schema:'lexicon-corrections-credential-pilot/1',clientId,accountId:next.accountId,scopes:[...next.scopes],refreshToken:next.refreshToken});
    if(g!==generation){await credentialStore.clear();assertCurrent(g);}
   });
   assertCurrent(g);
  }else if(credentialStore){await withCredentials(async()=>{assertCurrent(g);await credentialStore.clear();});assertCurrent(g);}
  session=next;return {binding:normalizeBinding({clientId,accountId:next.accountId}),cleanUrl:redirect,persistent:persist,offline:p.offline};
 }
 async function restore({expectedAccountId}={}){
  assert(credentialStore&&opaque(expectedAccountId),'Explicit bound account and credential storage required');
  const g=++generation,raw=await withCredentials(async()=>{assertCurrent(g);return credentialStore.read();});assertCurrent(g);
  if(raw===null)return false;
  assert(raw?.schema==='lexicon-corrections-credential-pilot/1'&&raw.clientId===clientId&&raw.accountId===expectedAccountId&&opaque(raw.refreshToken)&&Array.isArray(raw.scopes),'Stored Dropbox correction credential incompatible with bound account');
  session={clientId,accountId:raw.accountId,scopes:scopes(undefined,raw.scopes),refreshToken:raw.refreshToken,accessToken:null,expiresAt:0};
  return true;
 }
 async function refresh(){
  assert(session?.refreshToken,'Dropbox authorization expired; reconnect explicitly');
  if(refreshFlight)return refreshFlight;
  const old=copy(session),g=generation;
  const task=(async()=>{
   const raw=await tokenRequest({grant_type:'refresh_token',client_id:clientId,refresh_token:old.refreshToken,scope:DROPBOX_CORRECTION_SCOPES.join(' ')});
   assertCurrent(g);
   const next=validateToken(raw,{expectedAccountId:old.accountId,previous:old,offline:true});session=next;return publicSession(next);
  })();
  refreshFlight=task;try{return await task;}finally{if(refreshFlight===task)refreshFlight=null;}
 }
 async function getSession(){
  assert(session,'Dropbox corrections not authorized');
  if(session.accessToken&&session.expiresAt-currentTime()>SKEW)return publicSession(session);
  return refresh();
 }
 async function disconnect(){
  ++generation;session=null;refreshFlight=null;pendingStorage.clear();
  if(credentialStore)await withCredentials(()=>credentialStore.clear());
  // Local unlink only: caller may separately request Dropbox token revocation.
 }
 return Object.freeze({begin,complete,restore,getSession,disconnect,binding:()=>session?{clientId,accountId:session.accountId}:null});
}
