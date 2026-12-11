// Simple-name lexical evidence, separate from multiword grouping and entity resolution.
import {foldGreek,tokenizeGreek} from './greek-phraseology.mjs';
import {formatVocabularyEntry} from './vocabulary-format.mjs';
export const GREEK_ONOMASTICS_SCHEMA='lexicon-greek-onomastics/1';
export const GREEK_CASES=Object.freeze(['nominative','genitive','dative','accusative','vocative']);
const locales=new Set(['es','ca-valencia']);
const copy=value=>structuredClone(value);
const nonempty=v=>typeof v==='string'&&v.trim().length>0&&v.length<=4096;
const word=/^(?=\p{L})\p{Script=Greek}(?:(?=\p{L})\p{Script=Greek}|\p{M})*$/u;
const idPattern=/^grc:proper:[a-z0-9-]+$/u;
const isCapitalized=s=>/^\p{Lu}/u.test(s.normalize('NFD'));
const compare=(a,b)=>a<b?-1:a>b?1:0;
const require=(ok,msg)=>{if(!ok)throw Error(msg);};
const exactKeys=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
function validCases(cases){return Array.isArray(cases)&&cases.length>0&&new Set(cases).size===cases.length&&cases.every(c=>GREEK_CASES.includes(c));}
function validateRanges(text,ranges=[]){
  require(Array.isArray(ranges)&&ranges.every(r=>Number.isInteger(r?.start)&&Number.isInteger(r?.end)&&r.start>=0&&r.end>r.start&&r.end<=text.length),'Invalid protected ranges');
  return ranges;
}
const crosses=(t,r)=>t.start<r.end&&r.start<t.end;
function citationSurface(s){return s.normalize('NFD').replace(/\u0300/gu,'\u0301').normalize('NFC');}
function citation(entry){
  const genitives=entry.forms.filter(f=>f.possibleCases.includes('genitive')).map(f=>citationSurface(f.surfaces[0].surface));
  const distinct=[...new Set(genitives)];
  // Do not choose among several variants, or create a missing genitive.
  const headword=entry.lemma+(distinct.length===1?', '+distinct[0]:'');
  return {headword,headwordRuns:[{text:headword,italic:false}],genitives:distinct,
    lemmaAttested:entry.forms.some(f=>f.key===foldGreek(entry.lemma)&&f.possibleCases.includes('nominative')),
    genitiveAvailable:distinct.length>0,genitiveAmbiguous:distinct.length>1,requiresConfirmation:true};
}
export function createGreekOnomastics(data){
  require(data?.schema===GREEK_ONOMASTICS_SCHEMA&&data.language==='grc'&&Array.isArray(data.sources)&&Array.isArray(data.entries),'Invalid onomastic catalogue');
  const catalogue=new Map(),byLemma=new Map(),byForm=new Map(),sourceIds=new Set(data.sources.map(s=>s.id));
  require(sourceIds.size===data.sources.length&&data.sources.every(s=>nonempty(s.id)&&nonempty(s.revision)&&/^[0-9a-f]{40}$/u.test(s.sha)&&nonempty(s.urn)&&nonempty(s.url)),'Invalid onomastic sources');
  const add=(map,key,value)=>{const a=map.get(key)??[];a.push(value);map.set(key,a);};
  for(const raw of data.entries){
    const e=copy(raw);
    require(idPattern.test(e.id)&&!catalogue.has(e.id)&&e.language==='grc'&&e.kind==='proper-name-lexeme'&&e.referentPolicy==='lexeme-not-entity'&&word.test(e.lemma)&&['m','f','n'].includes(e.gender)&&['singular','plural'].includes(e.number)&&['myth','person','place'].includes(e.category),'Invalid name identity');
    require(nonempty(e.translations?.es)&&(e.translations['ca-valencia']===null||nonempty(e.translations['ca-valencia']))&&Array.isArray(e.forms)&&e.forms.length>0,'Missing name data');
    const seen=new Set();
    for(const f of e.forms){
      require(typeof f.key==='string'&&f.key===foldGreek(f.key)&&!seen.has(f.key)&&validCases(f.possibleCases)&&Number.isSafeInteger(f.occurrences)&&f.occurrences>0&&Array.isArray(f.surfaces)&&f.surfaces.length>0&&Array.isArray(f.evidence)&&f.evidence.length>0,'Invalid name form');
      seen.add(f.key);const surfaceSet=new Set();
      for(const s of f.surfaces){
        require(typeof s?.surface==='string'&&word.test(s.surface)&&isCapitalized(s.surface)&&foldGreek(s.surface)===f.key&&!surfaceSet.has(s.surface)&&Number.isSafeInteger(s.count)&&s.count>0,'Invalid name surface');
        surfaceSet.add(s.surface);
      }
      require(f.surfaces.reduce((n,s)=>n+s.count,0)===f.occurrences,'Name occurrence count mismatch');
      require(f.evidence.every(v=>sourceIds.has(v?.source)&&/^\d+(?:\.\d+){1,2}$/u.test(v.ref)&&Number.isSafeInteger(v.paragraph)&&v.paragraph>=1&&surfaceSet.has(v.surface)),'Unanchored name evidence');
      require(new Set(f.evidence.map(v=>v.source)).size===f.evidence.length,'Duplicate source locator');
      add(byForm,f.key,{entry:e,form:f});
    }
    const covered=GREEK_CASES.filter(c=>e.forms.some(f=>f.possibleCases.includes(c)));
    require(Array.isArray(e.possibleCasesAttested)&&exactKeys(covered,e.possibleCasesAttested),'Name case-coverage mismatch');
    e.identity=JSON.stringify([GREEK_ONOMASTICS_SCHEMA,'grc',e.id]);
    e.requiresConfirmation=true;e.referentUnresolved=true;e.citation=citation(e);
    catalogue.set(e.id,e);add(byLemma,foldGreek(e.lemma),e);
  }
  function lookup(query){
    require(typeof query==='string'&&query.trim()&&query.length<=240,'Invalid name query');
    const q=query.trim(),matches=new Map();
    function addMatch(entry,via,form){
      const m=matches.get(entry.id)??{entry:copy(entry),via:[],form:null};
      if(!m.via.includes(via))m.via.push(via);if(form)m.form=copy(form);matches.set(entry.id,m);
    }
    if(catalogue.has(q))addMatch(catalogue.get(q),'identity');
    else if(word.test(q)){
      const k=foldGreek(q);
      for(const entry of byLemma.get(k)??[])addMatch(entry,'editorial-lemma');
      for(const {entry,form} of byForm.get(k)??[])addMatch(entry,'attested-surface',form);
    }
    return {schema:GREEK_ONOMASTICS_SCHEMA,language:'grc',query:q,matches:[...matches.values()].sort((a,b)=>compare(a.entry.id,b.entry.id)),ambiguous:matches.size>1,selected:null,requiresConfirmation:true};
  }
  function paradigm(id){
    const e=catalogue.get(id);if(!e)return null;
    return {id:e.id,language:'grc',number:e.number,gender:e.gender,lemma:e.lemma,kind:'attested-form-possibilities',
      cases:GREEK_CASES.map(c=>({case:c,forms:e.forms.filter(f=>f.possibleCases.includes(c)).map(copy)})),
      requiresConfirmation:true};
  }
  function detect(text,{protectedRanges=[],includeLowercase=false,evidence=[]}={}){
    require(typeof text==='string','Exact Greek text required');
    require(typeof includeLowercase==='boolean'&&Array.isArray(evidence),'Invalid onomastic detection options');
    const ranges=validateRanges(text,protectedRanges),tokens=tokenizeGreek(text),byStart=new Map(evidence.map(e=>[e.start,e]));
    const suggestions=[];
    for(const t of tokens){
      if(t.key===null||!word.test(t.word)||!includeLowercase&&!isCapitalized(t.word)||ranges.some(r=>crosses(t,r)))continue;
      const matches=byForm.get(t.key);if(!matches?.length)continue;
      const ev=byStart.get(t.start);
      const aligned=ev?.start===t.start&&ev.end===t.end&&ev.exact===t.word&&ev.analysis?.input===t.word.normalize('NFC')&&ev.analysis?.language==='grc'&&Array.isArray(ev.analysis.candidates);
      const morphology=aligned?copy(ev.analysis):null;
      const candidates=matches.map(({entry,form})=>{
        const engineMatches=(morphology?.candidates??[]).filter(c=>c?.source==='Eulexis'&&c.lemmaStatus==='engine-attested'&&(typeof c.sourceId==='string'||typeof c.sourceId==='number')&&String(c.sourceId).trim()&&typeof c.lemma==='string'&&word.test(c.lemma)&&foldGreek(c.lemma)===foldGreek(entry.lemma)&&Array.isArray(c.readings)&&c.readings.length);
        return {entryId:entry.id,identity:entry.identity,lemma:entry.lemma,gender:entry.gender,number:entry.number,category:entry.category,
          translations:copy(entry.translations),citation:copy(entry.citation),possibleCases:copy(form.possibleCases),evidence:copy(form.evidence),
          ...(entry.note?{note:entry.note}:{}),engineMatches:copy(engineMatches),requiresConfirmation:true,referentUnresolved:true};
      }).sort((a,b)=>compare(a.entryId,b.entryId));
      // No automatic entity selection, including unique forms or unique engine reading.
      suggestions.push({occurrenceId:'grc:proper@'+t.start+'-'+t.end,start:t.start,end:t.end,exact:t.word,tokenIndex:t.index,
        candidates,morphology,morphologyStatus:aligned?ev.status:ev?.exact===t.word?ev.status??'not-requested':'not-requested',
        selected:null,ambiguous:candidates.length>1,requiresConfirmation:true});
    }
    return {language:'grc',schema:GREEK_ONOMASTICS_SCHEMA,tokens,automatic:[],suggestions};
  }
  function format(id,{locale='es',meaning,headword}={}){
    const e=catalogue.get(id);require(e&&locales.has(locale),'Unknown name or locale');
    const gloss=meaning??e.translations[locale],head=headword??e.citation.headword;
    require(nonempty(gloss)&&nonempty(head),'Translation or citation requires explicit completion');
    return formatVocabularyEntry({kind:'word',meaning:gloss,headword:head.trim(),headwordRuns:[{text:head.trim(),italic:false}]});
  }
  return Object.freeze({schema:GREEK_ONOMASTICS_SCHEMA,language:'grc',
    stats:{entries:catalogue.size,forms:[...catalogue.values()].reduce((n,e)=>n+e.forms.length,0),collisions:[...byForm.values()].filter(v=>v.length>1).length},
    entry:id=>catalogue.has(id)?copy(catalogue.get(id)):null,lookup,paradigm,detect,format});
}
