// Adaptador de Lexicon Classicum. Solo admite el motor del mismo origen.
// Una revisión por sesión, incluso si se publica otra con un examen abierto.
let lexiconSession;
async function lexiconSchool(){
  if(!globalThis.location||!/^https?:$/u.test(location.protocol)||navigator.onLine===false)return null;
  if(!lexiconSession){
    lexiconSession=(async()=>{
      const base=new URL('/LexiconClassicum/',location.origin);
      const response=await fetch(new URL('engine-v1.json',base),{
        cache:'no-store',redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(2500)
      });
      if(!response.ok)throw Error('Lexicon no disponible');
      const {schema,revision}=await response.json();
      if(schema!=='lexicon-school/1'||!/^[a-f0-9]{64}$/u.test(revision))throw Error('Revisión de Lexicon incompatible');
      const api=await import(new URL('engine-v1/'+revision+'/school-engine.mjs',base).href);
      if(api.schema!==schema)throw Error('Contrato de Lexicon incompatible');
      return api;
    })().catch(()=>null);
  }
  return lexiconSession;
}
async function withLexiconSchool(fallback,operation){
  let timer;
  try{
    return await Promise.race([
      lexiconSchool().then(api=>api?operation(api):fallback),
      new Promise(resolve=>{timer=setTimeout(()=>resolve(fallback),8000);})
    ]);
  }catch{return fallback;}
  finally{clearTimeout(timer);}
}
export {lexiconSchool,withLexiconSchool};
