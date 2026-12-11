// Unified Greek experimental facade: one shared morphological batch,
// multiword grouping unchanged, simple-name decisions attached to individual tokens.
import {createGreekPhraseology,tokenizeGreek} from './greek-phraseology.mjs';
import {createGreekOnomastics,GREEK_CASES} from './greek-onomastics.mjs';
import {formatVocabularyEntry} from './vocabulary-format.mjs';
export const GREEK_LEXICAL_SCHEMA='lexicon-greek-lexical-pilot/1';
const locales=new Set(['es','ca-valencia']),copy=value=>structuredClone(value);
const require=(ok,msg)=>{if(!ok)throw Error(msg);};
const nonempty=v=>typeof v==='string'&&v.trim().length>0&&v.length<=4096;
const key=(id,locale)=>JSON.stringify([id,locale]);
const nameId=/^grc:proper:[a-z0-9-]+$/u;
const groupContains=(g,t)=>g.members.some(m=>m.start===t.start&&m.end===t.end);
const cross=(t,r)=>t.start<r.end&&r.start<t.end;
const format=choice=>formatVocabularyEntry({kind:'word',headword:choice.headword,meaning:choice.meaning,headwordRuns:[{text:choice.headword,italic:false}]});
export function createGreekLexicalPilot({phraseData,nameData}={}){
  const phraseology=createGreekPhraseology(phraseData),onomastics=createGreekOnomastics(nameData);
  function lookup(query){
    const phrases=phraseology.lookup(query),names=onomastics.lookup(query);
    const matches=[...phrases.matches.map(m=>({...m,unit:'multiword'})),...names.matches.map(m=>({...m,unit:'simple-name'}))];
    return {schema:GREEK_LEXICAL_SCHEMA,language:'grc',query:phrases.query,matches,ambiguous:matches.length>1,selected:null,requiresConfirmation:true};
  }
  function detect(text,options={}){
    return {...phraseology.detect(text,options),properNames:options.names===false?[]:onomastics.detect(text,{protectedRanges:options.protectedRanges,includeLowercase:options.includeLowercase??false}).suggestions};
  }
  async function openDocument({documentId,revision,text,core,protectedRanges=[],includeLowercase=false}={}){
    require(typeof includeLowercase==='boolean','Invalid lowercase-name option');
    // Keep an isolated copy of the exact document and do not call morphology again for names.
    const ranges=copy(protectedRanges),phrase=await phraseology.openDocument({documentId,revision,text,core,protectedRanges:ranges});
    const result=onomastics.detect(text,{protectedRanges:ranges,includeLowercase,evidence:phrase.evidence()});
    const candidates=new Map(result.suggestions.map(h=>[h.occurrenceId,h]));
    const tokens=new Map(tokenizeGreek(text).map(t=>[t.start,t]));
    let choices=new Map(),closed=false;
    const alive=()=>{require(!closed,'Closed Greek lexical document');};
    const groups=()=>phrase.plan({mode:'all'}).groups;
    function anchor(c){
      require(nonempty(c?.occurrenceId)&&nameId.test(c?.entryId)&&locales.has(c.locale)&&Number.isInteger(c.start)&&Number.isInteger(c.end)&&c.start>=0&&c.end>c.start&&c.occurrenceId==='grc:proper@'+c.start+'-'+c.end,'Invalid name choice identity');
      const t=tokens.get(c.start);
      require(t&&t.key!==null&&t.end===c.end&&t.word===c.exact&&!ranges.some(r=>cross(t,r)),'Invalid name choice anchor');
      require(nonempty(c.lemma)&&nonempty(c.headword)&&c.headword===c.headword.trim()&&nonempty(c.meaning)&&c.meaning===c.meaning.trim(),'Invalid name choice fields');
      require(c.selectedCase===null||GREEK_CASES.includes(c.selectedCase),'Invalid selected name case');
      return t;
    }
    function makeChoice(h,c,{locale,meaning,headword,selectedCase=null}){
      require(locales.has(locale)&&(selectedCase===null||c.possibleCases.includes(selectedCase)),'Invalid language or case decision');
      const gloss=meaning??c.translations[locale],citation=headword??c.citation.headword;
      require(nonempty(gloss)&&nonempty(citation),'Complete the chosen translation and citation explicitly');
      return {occurrenceId:h.occurrenceId,entryId:c.entryId,identity:c.identity,locale,start:h.start,end:h.end,exact:h.exact,
        lemma:c.lemma,headword:citation.trim(),meaning:gloss.trim(),selectedCase,detached:false,scope:'document-occurrence'};
    }
    function acceptName({occurrenceId,entryId,locale='es',meaning,headword,selectedCase=null}={}){
      alive();const h=candidates.get(occurrenceId),c=h?.candidates.find(x=>x.entryId===entryId);
      require(h&&c,'Name candidate unavailable');
      require(!groups().some(g=>groupContains(g,h)),'Separate the confirmed multiword group first');
      const next=makeChoice(h,c,{locale,meaning,headword,selectedCase});anchor(next);format(next);
      choices.set(key(occurrenceId,locale),next);return copy(next);
    }
    function editName({occurrenceId,locale='es',meaning,headword,selectedCase}={}){
      alive();const old=choices.get(key(occurrenceId,locale));require(old&&!old.detached,'Confirm the current name candidate first');
      return acceptName({occurrenceId,entryId:old.entryId,locale,meaning:meaning??old.meaning,headword:headword??old.headword,selectedCase:selectedCase===undefined?old.selectedCase:selectedCase});
    }
    function nameChoices(){
      alive();const current=groups();return [...choices.values()].map(c=>({...copy(c),suppressedByGroup:current.some(g=>groupContains(g,c))}));
    }
    function nameCandidates(){
      alive();const current=groups();return result.suggestions.map(h=>({...copy(h),suppressedByGroup:current.some(g=>groupContains(g,h)),choices:[...choices.values()].filter(c=>c.occurrenceId===h.occurrenceId).map(copy)}));
    }
    function vocabularyPlan(options={}){
      alive();const locale=options.locale??'es';require(locales.has(locale),'Invalid vocabulary locale');
      const base=phrase.vocabularyPlan(options);
      return {...base,individuals:base.individuals.map(t=>{
        const c=choices.get(key('grc:proper@'+t.start+'-'+t.end,locale));
        return c&&!c.detached?{...t,properName:{...copy(c),...format(c)}}:t;
      })};
    }
    function snapshot(){
      alive();return {schema:GREEK_LEXICAL_SCHEMA,language:'grc',documentId,revision,phraseology:phrase.snapshot(),names:[...choices.values()].map(copy)};
    }
    function restore(saved){
      alive();require(saved?.schema===GREEK_LEXICAL_SCHEMA&&saved.language==='grc'&&saved.documentId===documentId&&saved.revision===revision&&Array.isArray(saved.names),'Incompatible Greek lexical snapshot');
      const next=new Map();
      for(const raw of saved.names){
        anchor(raw);const k=key(raw.occurrenceId,raw.locale);require(!next.has(k),'Duplicate name choice');
        const h=candidates.get(raw.occurrenceId),c=h?.candidates.find(x=>x.entryId===raw.entryId);
        const current=Boolean(c&&c.identity===raw.identity&&(raw.selectedCase===null||c.possibleCases.includes(raw.selectedCase)));
        // A missing catalogue identity/reading is retained as a detached decision,
        // never projected into vocabulary until the teacher explicitly reconfirms.
        const v=current?makeChoice(h,c,{locale:raw.locale,meaning:raw.meaning,headword:raw.headword,selectedCase:raw.selectedCase}):
          {occurrenceId:raw.occurrenceId,entryId:raw.entryId,identity:JSON.stringify(['lexicon-greek-onomastics/1','grc',raw.entryId]),locale:raw.locale,start:raw.start,end:raw.end,exact:raw.exact,
            lemma:raw.lemma,headword:raw.headword,meaning:raw.meaning,selectedCase:raw.selectedCase,detached:true,scope:'document-occurrence'};
        format(v);next.set(k,v);
      }
      // The inherited phrase restore validates its entire state before changing it.
      phrase.restore(copy(saved.phraseology));choices=next;return snapshot();
    }
    return Object.freeze({schema:GREEK_LEXICAL_SCHEMA,language:'grc',documentId,revision,
      detect(){alive();return {...phrase.detect(),properNames:nameCandidates()};},
      evidence(){alive();return phrase.evidence();},
      contextAt(offset){alive();return {...phrase.contextAt(offset),properName:nameCandidates().find(h=>h.start<=offset&&offset<h.end)??null};},
      plan(options){alive();return phrase.plan(options);},vocabularyPlan,nameCandidates,nameChoices,acceptName,editName,
      clearName({occurrenceId,locale='es'}={}){alive();require(locales.has(locale),'Invalid locale');return choices.delete(key(occurrenceId,locale));},
      accept(...args){alive();return phrase.accept(...args);},groupManual(...args){alive();return phrase.groupManual(...args);},edit(...args){alive();return phrase.edit(...args);},separate(...args){alive();return phrase.separate(...args);},
      snapshot,restore,close(){if(!closed)phrase.close();closed=true;}
    });
  }
  return Object.freeze({schema:GREEK_LEXICAL_SCHEMA,language:'grc',
    stats:{multiword:phraseology.stats,properNames:onomastics.stats},lookup,detect,openDocument,
    entry:id=>onomastics.entry(id)??phraseology.entry(id),nameParadigm:onomastics.paradigm,formatName:onomastics.format});
}
