// Run synchronization only while the host app is open. Never silently create,
// adopt or resolve a pending upload; those remain explicit UI commands.
const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
export function createCorrectionSyncLifecycle({sync,appNamespace,events=globalThis.window,online=()=>globalThis.navigator?.onLine!==false,locks=globalThis.navigator?.locks,enabled=()=>true,onResult=()=>{},onError=()=>{}}={}){
 assert(sync?.synchronize&&typeof appNamespace==='string'&&/^[a-z0-9][a-z0-9._:-]{0,100}$/u.test(appNamespace)&&typeof events?.addEventListener==='function'&&typeof events?.removeEventListener==='function','Explicit correction sync lifecycle configuration required');
 let running=false,started=false,disposed=false;
 const lockName='lexicon-corrections-sync-pilot:'+appNamespace;
 async function trigger(options={}){
  if(disposed||!enabled()||!online())return {status:'offline-or-disabled'};
  if(running)return {status:'busy'};
  running=true;
  const work=async lock=>{
   if(lock===null)return {status:'busy'};
   if(disposed||!enabled()||!online())return {status:'offline-or-disabled'};
   return sync.synchronize(options);
  };
  try{const result=locks?.request?await locks.request(lockName,{mode:'exclusive',ifAvailable:true},work):await work(undefined);if(!disposed)onResult(result);return result;}
  catch(error){if(!disposed)onError(error);throw error;}
  finally{running=false;}
 }
 const onOnline=()=>{void trigger().catch(()=>{});};
 function start({initial=false}={}){
  assert(!disposed,'Sync lifecycle disposed');
  if(!started){events.addEventListener('online',onOnline);started=true;}
  if(initial)onOnline();
 }
 function dispose(){if(started)events.removeEventListener('online',onOnline);started=false;disposed=true;}
 return Object.freeze({start,trigger,dispose});
}
