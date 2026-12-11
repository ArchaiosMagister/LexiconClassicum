// Experimental common document review. The language-specific sessions remain
// the only owners of confirmed phrase/name choices. No correction-store writes.
import {reviewGrammaticalContext} from './contextual-evidence.mjs';
export const REVIEW_SCHEMA='lexicon-document-review/1';
export function createExperimentalDocumentReview({latin,greek}={}){
 const engines={la:latin,grc:greek};
 function engine(language){
  if(!Object.hasOwn(engines,language)||engines[language]?.language!==language||
   typeof engines[language].openDocument!=='function')throw TypeError('Expected language-specific lexical pilot');
  return engines[language];
 }
 return Object.freeze({schema:REVIEW_SCHEMA,
  lookup(language,query){return engine(language).lookup(query);},
  async openDocument({language,text,documentId,revision,core,protectedRanges=[],extended=true,latinGrammar=null,...options}={}){
   if(typeof extended!=='boolean'||typeof text!=='string')throw TypeError('Exact document and context policy required');
   const ranges=structuredClone(protectedRanges),base=await engine(language).openDocument({
    ...options,text,documentId,revision,core,protectedRanges:ranges});
   function grammaticalContext(){
    return reviewGrammaticalContext({language,text,evidence:base.evidence(),protectedRanges:ranges,extended,latinGrammar});
   }
   function reviewAt(offset){
    if(!Number.isInteger(offset)||offset<0||offset>=text.length)throw RangeError('Invalid document offset');
    const evidence=base.evidence().find(e=>e.start<=offset&&offset<e.end)??null;
    const context=grammaticalContext(),hints=context.hints.filter(h=>
     [h.governor,h.dependent,h.left,h.right].some(t=>t&&t.start<=offset&&offset<t.end));
    return {schema:REVIEW_SCHEMA,documentId,revision,language,offset,evidence,
     lexical:base.contextAt(offset),hints,selected:null,requiresConfirmation:true};
   }
   // The existing snapshot/restore and explicit teacher actions are forwarded
   // unmodified. Contextual hints are recomputed, not persisted as corrections.
   return Object.freeze({...base,reviewSchema:REVIEW_SCHEMA,grammaticalContext,reviewAt});
  }
 });
}
