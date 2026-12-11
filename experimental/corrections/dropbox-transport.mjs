// Dropbox content transport. Only the dedicated correction file and hash-named
// recovery copies can be addressed. OAuth is supplied separately per app.
import {MAX_ENVELOPE_BYTES,parseEnvelope,verifyEnvelope,serializeEnvelope} from './envelope.mjs';
import {normalizeBinding,sameBinding} from './local-store.mjs';
import {RemoteRevisionConflict} from './sync.mjs';
export const CORRECTION_PATH='/lexicon-correcciones-v1.json';
const api='https://content.dropboxapi.com/2/files/';
const encoder=new TextEncoder(),hex=/^[0-9a-f]{64}$/u;
const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
const requiredScopes=['files.content.read','files.content.write'];
export async function dropboxContentHash(bytes,{cryptoImpl=globalThis.crypto}={}){
 assert(bytes instanceof Uint8Array&&bytes.byteLength<=MAX_ENVELOPE_BYTES,'Invalid Dropbox content bytes');
 const block=4*1024*1024,n=Math.ceil(bytes.length/block),combined=new Uint8Array(n*32);
 for(let i=0;i<n;i++)combined.set(new Uint8Array(await cryptoImpl.subtle.digest('SHA-256',bytes.subarray(i*block,(i+1)*block))),i*32);
 return [...new Uint8Array(await cryptoImpl.subtle.digest('SHA-256',combined))].map(x=>x.toString(16).padStart(2,'0')).join('');
}
export class DropboxCorrectionError extends Error{
 constructor(status){super('Dropbox correction request failed (HTTP '+status+')');this.name='DropboxCorrectionError';this.status=status;}
}
async function boundedBytes(response){
 const header=response.headers.get('Content-Length');
 if(header!==null&&Number(header)>MAX_ENVELOPE_BYTES)throw Error('Dropbox correction file exceeds size limit');
 const reader=response.body?.getReader?.();
 if(!reader){const blob=await response.blob();assert(blob.size<=MAX_ENVELOPE_BYTES,'Dropbox correction file exceeds size limit');return new Uint8Array(await blob.arrayBuffer());}
 let chunks=[],length=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>MAX_ENVELOPE_BYTES){await reader.cancel();throw Error('Dropbox correction file exceeds size limit');}chunks.push(value);}}
 finally{reader.releaseLock();}
 const result=new Uint8Array(length);let off=0;for(const x of chunks){result.set(x,off);off+=x.byteLength;}return result;
}
function metadata(value,path){
 assert(value&&typeof value.rev==='string'&&value.rev&&value.rev.length<=256&&value.path_lower===path.toLowerCase()&&Number.isSafeInteger(value.size)&&value.size>=0&&value.size<=MAX_ENVELOPE_BYTES&&typeof value.content_hash==='string'&&hex.test(value.content_hash),'Invalid Dropbox file metadata');
 return value;
}
export function createDropboxCorrectionTransport({getSession,clientId,fetchImpl=globalThis.fetch,cryptoImpl=globalThis.crypto}={}){
 assert(typeof getSession==='function'&&typeof fetchImpl==='function'&&typeof clientId==='string'&&clientId.trim()===clientId&&clientId.length>0,'Dedicated Dropbox session provider required');
 const options={cryptoImpl};
 async function request(binding,route,args,body){
  const expected=normalizeBinding(binding);assert(expected.clientId===clientId,'Wrong correction Dropbox registration');
  const session=await getSession();
  assert(session&&sameBinding(expected,{clientId:session.clientId,accountId:session.accountId})&&typeof session.accessToken==='string'&&/^[^\s]+$/u.test(session.accessToken)&&Array.isArray(session.scopes)&&requiredScopes.every(s=>session.scopes.includes(s)),'Dropbox correction account or permissions changed');
  let response;
  try{response=await fetchImpl(api+route,{method:'POST',redirect:'error',cache:'no-store',credentials:'omit',
   ...(typeof globalThis.AbortSignal?.timeout==='function'?{signal:globalThis.AbortSignal.timeout(60000)}:{}),
   headers:{Authorization:'Bearer '+session.accessToken,'Dropbox-API-Arg':JSON.stringify(args),...(body?{'Content-Type':'application/octet-stream'}:{})},...(body?{body}:{})});}
  catch{throw Error('Dropbox correction network failure; pending state retained');}
  if(response.ok)return response;
  if(response.status===409){
   const detail=await response.json().catch(()=>null),e=detail?.error;
   if(route==='download'&&e?.['.tag']==='path'&&e.path?.['.tag']==='not_found')return null;
   if(route==='upload'&&e?.['.tag']==='path'&&(e.reason?.['.tag']==='conflict'||e.path?.reason?.['.tag']==='conflict'))throw new RemoteRevisionConflict();
  }
  throw new DropboxCorrectionError(response.status);
 }
 async function readPath(binding,path){
  const response=await request(binding,'download',{path});
  if(response===null)return null;
  let m;try{m=metadata(JSON.parse(response.headers.get('Dropbox-API-Result')),path);}catch{throw Error('Invalid Dropbox download metadata');}
  const bytes=await boundedBytes(response);
  assert(bytes.byteLength===m.size&&await dropboxContentHash(bytes,options)===m.content_hash,'Dropbox file content hash mismatch');
  const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
  await parseEnvelope(text,options);
  return {revision:m.rev,text};
 }
 async function writePath(binding,path,expectedRevision,text){
  assert(expectedRevision===null||typeof expectedRevision==='string'&&expectedRevision.length>0&&expectedRevision.length<=256,'Expected Dropbox revision required');
  await parseEnvelope(text,options);
  const bytes=encoder.encode(text),hash=await dropboxContentHash(bytes,options);
  const args={path,autorename:false,strict_conflict:true,mute:true,mode:expectedRevision===null?'add':{'.tag':'update',update:expectedRevision},content_hash:hash};
  const response=await request(binding,'upload',args,bytes),m=metadata(await response.json(),path);
  assert(m.size===bytes.byteLength&&m.content_hash===hash,'Dropbox upload metadata integrity mismatch');
  return {revision:m.rev};
 }
 async function archive({binding,envelope}){
  const verified=await verifyEnvelope(envelope,options);
  const path='/lexicon-correcciones-v1-recovery-'+verified.hash+'.json';
  let existing=await readPath(binding,path);
  if(!existing){
   try{await writePath(binding,path,null,serializeEnvelope(verified));}
   catch(e){if(!(e instanceof RemoteRevisionConflict))throw e;}
   existing=await readPath(binding,path);
  }
  assert(existing,'Dropbox recovery copy missing');
  const restored=await parseEnvelope(existing.text,options);
  assert(restored.hash===verified.hash&&restored.datasetId===verified.datasetId,'Dropbox recovery copy differs');
  return {hash:restored.hash,revision:existing.revision};
 }
 return Object.freeze({read:({binding})=>readPath(binding,CORRECTION_PATH),
  write:({binding,expectedRevision,text})=>writePath(binding,CORRECTION_PATH,expectedRevision,text),archive});
}
