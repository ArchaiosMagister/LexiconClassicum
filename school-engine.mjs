import {compact} from './reading-groups.mjs';
import {dependencies} from './dependencies.mjs';
export {dependencies};
import {arbitrateSentence,orderEntries,rankSentence} from './rank-order.mjs';
export {orderEntries,rankSentence};
export {arbitrateSentence} from './rank-order.mjs';
import * as contextRules from './school-context.mjs';
import {suggestUnits} from './school-units.mjs';
export {contextRules,suggestUnits};
export {recognizeUnits} from './school-units.mjs';
export * as courseVocabulary from './school-course.mjs';
export {vocabularyPlan,selectionAt} from './school-recognizer.mjs';
import {annotatePeople,identifyExpressions} from './people.mjs';
export {identifyPeople,identifyExpressions,identifyUnits} from './people.mjs';
// Public browser contract. Input words never go into URLs or request bodies.
import {createLexiconClassicum} from './lexicon-classicum.mjs';
import {referenceURL,unpack} from './reference-assets.mjs';
import {expandGreek,latinVariants,schoolGloss} from './recovery.mjs';
import {schoolLines} from './school-analysis.mjs';
import {vocabulary} from './vocabulary-client.mjs';
import {fold} from './core.mjs';
import {revisedLatin,schoolGlossParts} from './revised-latin.mjs';
import {candidateKey} from './portable-identity.mjs';

export const schema='lexicon-school/1';
const engine=createLexiconClassicum();
const ready=new Map();
async function prepare(language){
  if(!ready.has(language)){
    const task=(async()=>{
      if((await engine.core.morphologyStatus(language)).installed)return;
      if(language==='la')return engine.core.installMorphology('la');
      const response=await fetch(referenceURL('eulexis-local.json.gz'),{signal:AbortSignal.timeout(20000)});
      return engine.core.installMorphology('grc',{file:await unpack(response)});
    })();
    ready.set(language,task.catch(()=>{ready.delete(language);})); // Try the independent indices too.
  }
  await ready.get(language);
}
export async function analyzeWords(words,{language='la',order='ranked'}={}){
  if(!['la','grc'].includes(language)||!Array.isArray(words)||words.length>500)throw TypeError('Consulta escolar no válida');
  if(!words.length)return [];
  await prepare(language);
  const items=await engine.analyzeWords(words.map(w=>language==='grc'&&typeof w==='string'?expandGreek(w):w),{language});
  for(const a of items){
    if(language!=='la'||a.status!=='not-found')continue;
    for(const variant of latinVariants(a.input)){
      const found=await engine.core.analyze(variant,{language});
      a.candidates.push(...found.candidates.map(c=>({...c,via:variant})));
    }
  }
  const valid=items.filter(a=>a.status!=='invalid-input');
  const {rows,errors}=await vocabulary(valid,language,{bundled:true});
  const all=language==='la'?valid.flatMap(a=>a.candidates):[],citations=new Map();
  for(let i=0;i<all.length;i+=100){
    const batch=all.slice(i,i+100),results=await engine.schoolCitations(batch).catch(()=>[]);
    batch.forEach((c,j)=>citations.set(c,results[j]));
  }
  let position=0;
  return items.map((item,i)=>{
    const entries=item.status==='invalid-input'?[]:rows[position++].map(row=>{
      const c=item.candidates[row.index];
      const info=citations.get(c)??row.info;
      const lines=schoolLines(language,row,c?.readings?.length||!row.readings?c??row:row,info);
      // Collatinus indexes both the defective odi and regular odio under odio.
      // Keep the native identifier and align the school lemma with its citation.
      const lemma=language==='la'&&row.lemma==='odio'&&/^odi\s+–/u.test(lines[0]?.entry)?'odi':row.lemma;
      return {lemma,sourceId:c?.sourceId??row.lexicalId??null,schoolId:row.schoolId,source:row.source,credit:row.credit,
        meaning:row.meaning,...(row.senses?{senses:row.senses}:{}),...(row.note?{note:row.note,lexicalNote:row.note}:{}),
        meaningLanguage:row.provisional?'und':row.meaningLanguage||'es',
        provisional:!!row.provisional,exact:c?.exact??null,pos:row.pos,via:c?.via,
        ...(language==='la'&&info?.rawGrammar?{im:info.rawGrammar}:{}),
        head:lines[0]?.entry||row.school||row.lemma,lines,groupedLines:compact(lines),morphos:(c?.readings?.length?c.readings:row.readings??[]).map(r=>r.raw)};
    });
    return {schema,language,input:words[i],entries:order==='source'?entries:orderEntries(entries,words[i],language),errors,selected:null};
  });
}
const missing=value=>!value?.trim()||/^(?:adj|pron|tr|intr|ac|1|\+ (?:ind|Acc)|[-–—…]+|\[traducción pendiente\])$/iu.test(value.trim());
const locked=t=>t.manual||t.locked||t.lexLocked||t.teacherEdited;
const canonical=(word,lang)=>lang==='la'?fold(word):word.normalize('NFC');
// The host supplies segmentation, identities and contextual decisions.
// Only automatic readings can use the shared Spanish dictionary first.
const automatic=c=>!!c.sourceId&&/^(?:Eulexis|Collatinus|Lector Griego)(?: ·|$)/u.test(c.source)&&!c.note;
const supports=t=>!locked(t)&&(!t.cands?.length||t.cands.some(c=>!locked(c)&&(missing(c.trad)||automatic(c))));

// F04 bridge used by Scrinium and Generador. Never replace a choice or decide a homograph.
export async function complete(result,text,locale='es',external=[]){
  if(locked(result??{})||typeof text!=='string'||locale!=='es'||!Array.isArray(result?.tokens))return result;
  // The hosts mark unverified Collatinus glosses explicitly. Update those
  // locally, even for long texts, without a second morphology pass.
  const tokens=result.tokens.map(t=>{
    if(locked(t)||!t.cands?.length||t.w!==text.slice(t.s,t.e))return t;
    let changed=false;
    const cands=t.cands.map(c=>{
      if(locked(c)||c.note||c.language!=='la'||!/^Collatinus(?: ·|$)/u.test(c.source))return c;
      const trad=schoolGloss(c.sourceId,c.lemma)||
        (/^Collatinus · ia · [0-9]+ · revisar$/u.test(c.source)&&revisedLatin(c.sourceId,c.lemma));
      const parts=schoolGlossParts(trad||c.trad,(trad?'rev:':'la:')+c.sourceId);
      if(!trad&&!parts.note)return c;
      if(!trad){
        changed=true;
        return {...c,trad:parts.meaning,note:parts.note};
      }
      changed=true;
      return {...c,localTrad:c.trad,localSource:c.source,trad:parts.meaning,note:parts.note||'',source:'Lexicon · revisión léxica'};
    });
    return changed?{...t,cands}:t;
  });
  for(const language of ['la','grc']){
    const pending=tokens.map((t,n)=>({t,n})).filter(({t})=>supports(t)&&typeof t.w==='string'&&t.w===text.slice(t.s,t.e)&&
      (language==='la'?/^\p{Script=Latin}/u:/^\p{Script=Greek}/u).test(t.w));
    if(!pending.length)continue;
    const words=[...new Set(pending.map(({t})=>t.w))],byWord=new Map();
    for(let i=0;i<words.length;i+=500){
      for(const row of await analyzeWords(words.slice(i,i+500),{language,order:'source'}))byWord.set(row.input,row.entries);
    }
    for(const {t:token,n} of pending){
      const entries=byWord.get(token.w);
      if(!entries?.length)continue;
      const usable=entries.filter(e=>!missing(e.meaning)&&e.meaningLanguage==='es'&&e.exact!==false);
      if(token.cands?.length){
        const cands=token.cands.map(c=>{
          if(locked(c)||c.note||(!missing(c.trad)&&!automatic(c))||!c.lemma||c.language!==language)return c;
          // A corpus proposal carries its own ID, distinct from the native dictionary.
          const support=c.key===JSON.stringify(['lexicon-support/1',language,c.lemma,c.pos]);
          const matches=usable.filter(e=>canonical(e.lemma,language)===canonical(c.lemma,language)&&
            (support?e.pos===c.pos:!!e.sourceId&&String(c.sourceId)===String(e.sourceId)));
          if(matches.length!==1)return c;
          const [entry]=matches;
          if(!missing(c.trad)&&entry.exact!==true&&!(language==='la'&&!entry.via&&entry.source==='Collatinus'))return c;
          return {...c,localTrad:c.trad,localSource:c.source,trad:entry.meaning,note:entry.note||'',...(entry.note?{lexicalNote:entry.note}:{}),
            school:entry.lines,...(!c.im&&entry.im?{im:entry.im}:{}),...(entry.senses?{senses:entry.senses}:{}),source:entry.credit?.startsWith('Lexicon · ')?entry.credit:'Lexicon · '+(entry.credit||entry.source)};
        });
        // A missing form can also have a misleading homograph. Keep the
        // host's choice and offer the attested reading under its own ID.
        if(token.cands.some(c=>missing(c.trad)))for(const e of usable){
          if(!e.schoolId||cands.some(c=>c.lemma===e.lemma&&c.trad))continue;
          const other=proposal(e,language,token.w);
          if(other&&!cands.some(c=>c.lid===other.lid))cands.push(other);
        }
        tokens[n]={...token,cands};
        continue;
      }
      if(token.sel||!usable.length)continue;
      const cands=usable.map(e=>proposal(e,language,token.w)).filter(Boolean);
      if(!cands.length)continue;
      if(cands.length>1||entries.length!==1||usable[0].provisional){
        tokens[n]={...token,cands,decision:'alternatives'};
        continue;
      }
      const [c]=cands;
      tokens[n]={...token,cands,lemma:c.lemma,identity:c.key,cat:c.cat,proper:c.proper,
        sel:{lid:c.lid,morpho:c.morphos.length===1?c.morphos[0]:''},decision:'support-proposal'};
    }
  }
  const annotated=annotatePeople(tokens,text,locked);
  const prior=contextRules.deterministicReadings(tokens,text);
  const constructionSuggestions=[];
  const probabilistic=contextRules.probabilisticReadings(tokens,text,prior,constructionSuggestions);
  const contextual=prior.concat(probabilistic.filter(h=>h.morpho)).sort((a,b)=>a.start-b.start);
  const editorialGreek=contextRules.editorialGreek(text);
  const {ranking,review}=arbitrateSentence(tokens,text,[...probabilistic,...prior,...editorialGreek],external);
  const groups=/\p{Script=Latin}/u.test(text)?suggestUnits(text):null;
  return {...result,...annotated,contextual,probabilistic,constructionSuggestions,dependencySuggestions:dependencies(tokens,text),ranking,editorialGreek,...(external?.length?{review}:{}),unitSuggestions:groups?.suggestions??[],people:mergeSpans(result.people,annotated.people),
    expressions:mergeSpans(result.expressions,identifyExpressions(text))};
}

// A host can persist this ID. School entries have their own stable namespace.
// Do not invent a native identity for a loose lemma match.
function proposal(e,language,word){
  const school=!e.sourceId&&e.schoolId;
  const id=school?2**38+Number(school):Number(e.sourceId);
  if(!Number.isSafeInteger(id)||id<1||id>=2**39||(!school&&!e.sourceId))return;
  const lid=language==='la'?id:2**40+id;
  const key=school?JSON.stringify(['lexicon-school-lemma/1',language,school])
    :candidateKey({source:language==='la'?'Collatinus':'Eulexis',sourceId:e.sourceId});
  return {lid,key,language,sourceId:String(id),lemma:e.lemma,head:e.head,trad:e.meaning,note:e.note||'',...(e.note?{lexicalNote:e.note}:{}),...(e.senses?{senses:e.senses}:{}),
    source:'Lexicon · '+e.source,...(e.im?{im:e.im}:{}),cat:e.pos||'',pos:e.pos||'',cats:e.pos?[e.pos]:[],morphos:e.morphos,
    exact:e.exact,provisional:e.provisional,school:e.lines,proper:/^\p{Lu}/u.test(e.lemma),lig:word,partial:!e.lines.length};
}

function mergeSpans(saved,found){
  if(saved==null)return found;
  if(!Array.isArray(saved))return saved;
  return saved.concat(found.filter(hit=>!saved.some(old=>old&&
    old.start<hit.end&&hit.start<old.end)));
}

// Preserve occurrence-specific translations and decisions, including homographs.
export function buildVocabulary({tokens=[]}={}){
  const groups=new Map(),unresolved=[];
  for(const token of tokens){
    const choices=token.cands?.filter(c=>c.lid!=null&&c.lid===token.sel?.lid)??[];
    const [choice]=choices;
    if(choices.length!==1||!choice.key||!choice.language||!choice.lemma){
      unresolved.push(token);
      continue;
    }
    const id=JSON.stringify([choice.language,choice.key]);
    if(!groups.has(id))groups.set(id,{key:choice.key,language:choice.language,
      lemma:choice.lemma,occurrences:[]});
    groups.get(id).occurrences.push({token,choice});
  }
  return {entries:[...groups.values()],unresolved};
}
