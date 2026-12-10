import {createLexiconCore} from './lexicon-core.mjs';
import {createLexiconParadigms} from './lexicon-paradigms.mjs';
import {createMorpheusReader} from './morpheus-reader.mjs';
import {normalizeWord} from './lexicon-contract.mjs';

export const LEXICON_VERSION = '1.0.0-rc.1';
export const LEXICON_SCHEMA = 'lexicon-classicum/1';

export function createLexiconClassicum(options = {}) {
  const core = createLexiconCore({...options, latinGeneration:true});
  const paradigms = createLexiconParadigms({...options,latinCall:core.latinParadigmCall});
  const morpheus = createMorpheusReader(options);

  async function search(query,{language='la',analyze=false}={}) {
    const state = await core.dictionaryStatus(language).catch(error=>({installed:false,error:error.message}));
    const lookup = state.installed ? await core.lookup(query,{language}) : {hits:[],exactCount:0,truncated:false};
    let word;
    try { word = normalizeWord(query,language); } catch { /* Phrases and numbered heads are dictionary-only. */ }
    let analysis = null;
    const hits = new Map(lookup.hits.map(hit=>[hit.ordinal,hit]));
    if (word && (analyze || !lookup.exactCount)) {
      analysis = await core.analyze(word,{language,resolveDictionary:state.installed});
      for (const candidate of analysis.candidates) {
        for (const hit of candidate.dictionaryMatches) {
          if (!hits.has(hit.ordinal)) hits.set(hit.ordinal,{...hit,kind:'forma'});
        }
      }
    }
    const results = [...hits.values()];
    return {...lookup,hits:results.slice(0,70),truncated:lookup.truncated||results.length>70,dictionary:state,analysis};
  }

  async function forCandidate(candidate,options = {}) {
    const original = await paradigms.forCandidate(candidate,options);
    // Morpheus rows correspond by query spelling, independently of identity.
    const generated = candidate.source==='Eulexis'&&candidate.lemmaStatus!=='decomposed'
      ? await morpheus.query(candidate.sourceId,options.generated).catch(error=>({status:'unavailable',error:error.message}))
      : null;
    return {original,generated};
  }

  return Object.freeze({version:LEXICON_VERSION,schema:LEXICON_SCHEMA,core,paradigms,morpheus,search,forCandidate,
    close(){core.close();paradigms.close();morpheus.close();}});
}
