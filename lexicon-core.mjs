import {CORE_VERSION,CORE_SCHEMA,requireLanguage,normalizeWord,normalizeEngineCandidates,makeAnalysis,dictionaryLemma} from './lexicon-contract.mjs';
import {compoundProposals} from './lexicon-compounds.mjs';
import {entryEvidence} from './lexicon-entry-evidence.mjs';
export {CORE_VERSION,CORE_SCHEMA} from './lexicon-contract.mjs';
const FILES=Object.freeze({latin:'morph-worker.js',greek:'eulexis-worker.mjs',gaffiot:'dictionary-worker.mjs',bailly:'bailly-worker.mjs'});
function errorText(e){return String(e?.message??e);}
function connect(worker,timeoutMs){
  let seq=0,dead=false;
  const pending=new Map();
  function close(reason='Lexicon worker closed'){
    if(dead)return;dead=true;worker.terminate();
    for(const p of pending.values()){clearTimeout(p.timer);p.reject(Error(reason));}pending.clear();
  }
  worker.addEventListener('message',({data})=>{
    const p=pending.get(data?.id);if(!p)return;
    pending.delete(data.id);clearTimeout(p.timer);
    data.error?p.reject(Error(data.error)):p.resolve(data.result);
  });
  worker.addEventListener('error',()=>close('Lexicon worker failed'));
  worker.addEventListener('messageerror',()=>close('Lexicon worker message failed'));
  return {get dead(){return dead;},close,call(method,args={}){
    if(dead)return Promise.reject(Error('Lexicon worker closed'));
    return new Promise((resolve,reject)=>{
      const id=++seq,timer=setTimeout(()=>close('Lexicon worker timeout'),timeoutMs);
      pending.set(id,{resolve,reject,timer});
      try{worker.postMessage({id,method,args});}catch(e){pending.delete(id);clearTimeout(timer);reject(e);}
    });
  }};
}
export function createLexiconCore({workerFactory=(url,options)=>new Worker(url,options),timeoutMs=180000}={}){
  if(typeof workerFactory!=='function'||!Number.isFinite(timeoutMs)||timeoutMs<=0)throw TypeError('Invalid Lexicon Core configuration');
  const workers=new Map();let closed=false;
  const check=()=>{if(closed)throw Error('Lexicon Core closed');};
  function rpc(which,method,args={}){
    check();
    let w=workers.get(which);
    if(!w||w.dead){
      const file=FILES[which];
      w=connect(workerFactory(new URL('./'+file,import.meta.url),file.endsWith('.mjs')?{type:'module'}:{}),timeoutMs);
      workers.set(which,w);
    }
    return w.call(method,args);
  }
  const engine=language=>requireLanguage(language)==='la'?'latin':'greek';
  const dictionary=language=>requireLanguage(language)==='la'?'gaffiot':'bailly';
  async function dictionaryMatches(language,candidate){
    const decomposed=candidate.lemmaStatus==='decomposed';
    const queries=decomposed?compoundProposals(candidate.baseLemma,candidate.prefixes):[dictionaryLemma(candidate.lemma,language)];
    const matches=new Map();
    for(const query of new Set(queries.filter(Boolean))){
      const result=await rpc(dictionary(language),'search',{query,exactOnly:true});
      for(const hit of result.hits){
        if(!matches.has(hit.ordinal))matches.set(hit.ordinal,{ordinal:hit.ordinal,head:hit.head,source:language==='la'?'Gaffiot 2016':'Bailly 2020 4.8',kind:hit.kind,via:[]});
        matches.get(hit.ordinal).via.push(query);
      }
    }
    return {...candidate,dictionaryMatches:[...matches.values()],dictionaryStatus:matches.size?(decomposed?'compound-candidates':'matched'):(decomposed?'compound-unresolved':'not-found')};
  }
  async function enrich(language,candidates){
    try{
      const s=await rpc(dictionary(language),'status');
      if(!s.installed)return candidates.map(c=>({...c,dictionaryStatus:'not-installed'}));
      return await Promise.all(candidates.map(c=>dictionaryMatches(language,c)));
    }catch(error){return candidates.map(c=>({...c,dictionaryStatus:'unavailable',dictionaryError:errorText(error)}));}
  }
  async function makeResult(word,language,notation,raw,resolveDictionary){
    let candidates=normalizeEngineCandidates(language,raw);
    if(resolveDictionary&&candidates.length)candidates=await enrich(language,candidates);
    return makeAnalysis({language,word,notation,candidates});
  }
  async function analyze(word,{language='la',notation='unicode',resolveDictionary=false}={}){
    check();const q=normalizeWord(word,language,notation);
    try{return await makeResult(q,language,notation,await rpc(engine(language),'analyze',{query:q}),resolveDictionary);}
    catch(error){return makeAnalysis({language,word:q,notation,status:'unavailable',error:errorText(error)});}
  }
  async function analyzeMany(words,{language='la',notation='unicode',resolveDictionary=false}={}){
    check();requireLanguage(language);
    if(!Array.isArray(words)||words.length>500)throw TypeError('Expected at most 500 words');
    const queries=words.map(w=>normalizeWord(w,language,notation));
    const unique=[...new Set(queries)],results=new Map();
    // Bound a worker request; preserve duplicate input order and all ambiguity.
    for(let i=0;i<unique.length;i+=64){
      const batch=unique.slice(i,i+64);
      try{
        const raw=await rpc(engine(language),'analyzeMany',{queries:batch});
        if(!Array.isArray(raw)||raw.length!==batch.length)throw Error('Invalid batch response');
        for(let j=0;j<batch.length;j++){
          const item=raw[j],q=batch[j];
          results.set(q,item.error?makeAnalysis({language,word:q,notation,status:'unavailable',error:item.error}):await makeResult(q,language,notation,item.result,resolveDictionary));
        }
      }catch(error){for(const q of batch)results.set(q,makeAnalysis({language,word:q,notation,status:'unavailable',error:errorText(error)}));}
    }
    return queries.map(q=>results.get(q));
  }
  async function status(language){
    check();requireLanguage(language);
    const safe=async(which)=>{try{return await rpc(which,'status');}catch(error){return {installed:false,error:errorText(error)};}};
    const [morphology,lexicon]=await Promise.all([safe(engine(language)),safe(dictionary(language))]);
    return {schema:CORE_SCHEMA,version:CORE_VERSION,language,morphology,lexicon};
  }
  async function installMorphology(language,{file}={}){
    check();requireLanguage(language);
    return language==='la'?rpc('latin','install'):rpc('greek','import',{file});
  }
  async function installDictionary(language,{file,download=false}={}){
    check();requireLanguage(language);
    if(download){if(language!=='la'||file)throw TypeError('Only explicit Gaffiot download is supported');return rpc('gaffiot','download');}
    if(!file)throw TypeError('Select a local dictionary file');
    return rpc(dictionary(language),'import',{file});
  }
  async function lookup(query,{language='la'}={}){
    check();requireLanguage(language);
    if(typeof query!=='string'||!query.trim()||query.length>120)throw TypeError('Invalid lemma query');
    const result=await rpc(dictionary(language),'search',{query:query.trim(),exactOnly:true});
    return {...result,language,source:language==='la'?'Gaffiot 2016':'Bailly 2020 4.8'};
  }
  async function entry(ordinal,{language='la',meanings=false}={}){
    check();requireLanguage(language);if(!Number.isInteger(ordinal)||ordinal<0)throw TypeError('Invalid dictionary ordinal');
    const raw=await rpc(dictionary(language),'entry',{ordinal});
    return {...entryEvidence(language,raw,{meanings}),ordinal};
  }
  return Object.freeze({version:CORE_VERSION,schema:CORE_SCHEMA,status,installMorphology,installDictionary,analyze,analyzeMany,lookup,entry,
    close(){if(closed)return;closed=true;for(const w of workers.values())w.close();workers.clear();}});
}
