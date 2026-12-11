// Experimental positive grammatical evidence, not a parser, a sense selector,
// a correction, or a filtering/ranking step. No source entry is rewritten.
import {candidateKey} from '../../portable-identity.mjs';
import {fold,tokenize,isWordGap} from '../phraseology/recognizer.mjs';
import {foldGreek,tokenizeGreek} from '../phraseology/greek-phraseology.mjs';

export const CONTEXT_REVIEW_SCHEMA='lexicon-context-review/1';
const profiles={
 la:[
  ['ab','a ab','ablative'],['ex','e ex','ablative'],['de','de','ablative'],
  ['sine','sine','ablative'],['cum','cum','ablative'],['ad','ad','accusative'],
  ['per','per','accusative'],['apud','apud','accusative'],['contra','contra','accusative']
 ],
 grc:[
  ['ἐκ','ἐκ ἐξ','genitive'],['ἀπό','ἀπό','genitive'],['ἄνευ','ἄνευ','genitive'],
  ['πρό','πρό','genitive'],['ἐν','ἐν','dative'],['σύν','σύν','dative'],
  ['εἰς','εἰς ἐς','accusative']
 ]
};
// Restricted additional profiles, only when explicitly requested. Multiple
// allowed cases remain alternatives, not motion/location or sense decisions.
const extraProfiles={
 la:[
  ['ante','ante',['accusative']],['post','post',['accusative']],
  ['inter','inter',['accusative']],['propter','propter',['accusative']],
  ['trans','trans',['accusative']],['extra','extra',['accusative']],
  ['intra','intra',['accusative']],['ob','ob',['accusative']],
  ['iuxta','iuxta',['accusative']],['pro','pro',['ablative']],['prae','prae',['ablative']],
  ['in','in',['accusative','ablative']],['sub','sub',['accusative','ablative']],
  ['super','super',['accusative','ablative']]
 ],
 grc:[
  ['ἀντί','ἀντί',['genitive']],['χωρίς','χωρίς',['genitive']],
  ['διά','διά',['genitive','accusative']],['κατά','κατά',['genitive','accusative']],
  ['μετά','μετά',['genitive','accusative']],['ὑπέρ','ὑπέρ',['genitive','accusative']],
  ['ἐπί','ἐπί',['genitive','dative','accusative']],['παρά','παρά',['genitive','dative','accusative']],
  ['περί','περί',['genitive','dative','accusative']],['πρός','πρός',['genitive','dative','accusative']],
  ['ὑπό','ὑπό',['genitive','dative','accusative']]
 ]
};
const articleForms=new Set('ὁ ἡ τό τοῦ τῆς τῷ τῇ τόν τήν οἱ αἱ τά τῶν τοῖς ταῖς τούς τάς τώ τοῖν'.split(' ').map(foldGreek));
const singleton=(r,k)=>Array.isArray(r[k])&&r[k].length===1?r[k][0]:null;
const includes=(r,k,v)=>Array.isArray(r[k])&&r[k].includes(v);
const common=(r,s,k)=>Array.isArray(r[k])&&Array.isArray(s[k])?[...new Set(r[k].filter(v=>s[k].includes(v)))]:[];
function readingRows(analysis,token,key,language){
 const rows=[];
 analysis.candidates.forEach((c,ci)=>{
  const identity=directKey(c,language);if(!identity)return;
  c.readings.forEach((r,ri)=>{
   if(alignedReading(r,token,key,language))rows.push({c,r,reference:ref(c,ci,r,ri,identity)});
  });
 });
 return rows;
}
function agreement(r,s,{article=false,leftGender=null,rightGender=null}={}){
 const number=singleton(r,'numbers');
 if(!number||number!==singleton(s,'numbers'))return [];
 const genders=common({genders:r.genders?.length?r.genders:leftGender?.genders},{genders:s.genders?.length?s.genders:rightGender?.genders},'genders');
 const cases=common(r,s,'grammaticalCases').filter(c=>!article||c!=='vocative');
 if(!cases.length)return [];
 return genders.map(gender=>({gender,number,cases:[...cases],
  ...(leftGender?{leftGenderEvidence:leftGender.provenance}:{}),...(rightGender?{rightGenderEvidence:rightGender.provenance}:{})}));
}
function nominal(r){
 return (!r.moods?.length||r.moods.every(m=>m==='participle'))&&!r.persons?.length&&
  !r.partsOfSpeech?.some(p=>['preposition','conjunction','adverb','particle','interjection','letter'].includes(p));
}
function article(row,t){
 return foldGreek(row.c.lemma)===foldGreek('ὁ')&&articleForms.has(foldGreek(t.word))&&nominal(row.r);
}
function latinNominalRole(row){
 if(row.c.posRaw==='n'&&nominal(row.r)&&!row.r.moods?.length)return 'noun';
 if(row.c.posRaw==='a'&&nominal(row.r)&&!row.r.moods?.length)return 'adjective';
 if(row.c.posRaw==='v'&&singleton(row.r,'moods')==='participle'&&nominal(row.r))return 'participle';
 return null;
}
const deponentModels=new Set(['imitor','uereor','sequor','patior','morior','potior']);
function nativeDeponentModel(c){
 const g=c.gloss;
 return g&&String(g.sourceId)===String(c.sourceId)&&deponentModels.has(g.model)?g.model:null;
}
function perfectPair(part,aux,key){
 if(part.c.posRaw!=='v'||aux.c.posRaw!=='v'||key(aux.c.lemma)!==key('sum'))return null;
 const p=part.r,a=aux.r,voice=singleton(p,'voices'),model=nativeDeponentModel(part.c);
 if(singleton(p,'moods')!=='participle'||singleton(p,'tenses')!=='perfect'||
  !(['passive','deponent'].includes(voice)||voice==='active'&&model)||!includes(p,'grammaticalCases','nominative'))return null;
 const number=singleton(p,'numbers'),person=singleton(a,'persons'),mood=singleton(a,'moods'),tense=singleton(a,'tenses');
 if(!number||number!==singleton(a,'numbers')||![1,2,3].includes(person)||singleton(a,'voices')!=='active')return null;
 const possible=mood==='indicative'?{present:'perfect',imperfect:'pluperfect',future:'future-perfect'}:
  mood==='subjunctive'?{present:'perfect',imperfect:'pluperfect'}:{};
 if(!Object.hasOwn(possible,tense))return null;
 // Voice/meaning of the complete construction and deponent status are not
 // inferred from a morphological passive tag. Predicative uses remain possible.
 return {number,person,mood,possibleTense:possible[tense],participleVoice:voice,...(voice==='active'&&model?{nativeDeponentModel:model}:{})};
}
function pairRelations(g,d,ga,da,key,language,latinGrammar){
 const left=readingRows(ga,g,key,language),right=readingRows(da,d,key,language),relations=new Map();
 function add(rule,l,r,traits,note){
  let h=relations.get(rule);
  if(!h){h={rule,left:{start:g.start,end:g.end,exact:g.word},right:{start:d.start,end:d.end,exact:d.word},
   pairs:[],note,selected:null,requiresConfirmation:true};relations.set(rule,h);}
  h.pairs.push({left:l.reference,right:r.reference,traits});
 }
 for(const l of left)for(const r of right){
  if(language==='grc'){
   if(article(l,g)&&!article(r,d)&&nominal(r.r)){
    for(const traits of agreement(l.r,r.r,{article:true}))add('adjacent-greek-article-agreement',l,r,traits,'Concordancia compatible con un artículo; no demuestra la función ni distingue sustantivo, adjetivo sustantivado o participio.');
   }
  }else{
   const a=latinNominalRole(l),b=latinNominalRole(r);
   if((a==='noun'&&['adjective','participle'].includes(b))||(b==='noun'&&['adjective','participle'].includes(a))){
    const leftGender=a==='noun'&&!l.r.genders?.length?latinGrammar?.genderFor(l.c):null,
     rightGender=b==='noun'&&!r.r.genders?.length?latinGrammar?.genderFor(r.c):null;
    for(const traits of agreement(l.r,r.r,{leftGender,rightGender}))add('adjacent-latin-nominal-agreement',l,r,{...traits,leftRole:a,rightRole:b},'Concordancia morfológica posible; no prueba dependencia, aposición ni función sintáctica.');
   }
   for(const [p,s,order] of [[l,r,'participle-auxiliary'],[r,l,'auxiliary-participle']]){
    const traits=perfectPair(p,s,key);
    if(traits)add('adjacent-latin-perfect-construction',l,r,{...traits,order},'Posible perfecto perifrástico; conservar también la lectura predicativa y no inferir voz semántica.');
   }
  }
 }
 return [...relations.values()];
}

const copy=v=>structuredClone(v);
const intersects=(a,b)=>a.start<b.end&&b.start<a.end;
const sourceOf=language=>language==='la'?'Collatinus':'Eulexis';
const nonempty=v=>typeof v==='string'&&v.length>0;
const validWord=(word,language)=>language==='la'?/^\p{Script=Latin}[\p{Script=Latin}\p{M}]*$/u.test(word):/^\p{Script=Greek}[\p{Script=Greek}\p{M}]*$/u.test(word);
function directKey(c,language){
 if(c?.source!==sourceOf(language)||c.lemmaStatus!=='engine-attested'||!nonempty(c.lemma)||!Array.isArray(c.readings)||c.prefixes?.length)return null;
 try{return candidateKey(c);}catch{return null;}
}
function alignedReading(r,t,key,language){
 return r&&typeof r.surface==='string'&&validWord(r.surface,language)&&key(r.surface)===key(t.word)&&
  Number.isInteger(r.sourceTagId)&&r.sourceTagId>=0&&nonempty(r.sourceTag)&&
  (language==='la'?!r.enclitic:r.exact===true);
}
function ref(c,ci,r,ri,identity){
 return {candidateIndex:ci,readingIndex:ri,identity,source:c.source,sourceId:c.sourceId,
  lemma:c.lemma,sourceTagId:r.sourceTagId,sourceTag:r.sourceTag};
}
function checkedRanges(text,ranges){
 if(!Array.isArray(ranges)||ranges.some(r=>!r||!Number.isInteger(r.start)||!Number.isInteger(r.end)||r.start<0||r.end<=r.start||r.end>text.length))throw TypeError('Invalid protected ranges');
 return ranges;
}
// The caller may pass evidence() from either experimental phraseology document.
// Verify exact offsets, input and language independently. Stale or duplicated
// evidence is unusable, and gaps/punctuation/protected spans block a pair.
export function reviewGrammaticalContext({text,language,evidence=[],protectedRanges=[],extended=false,latinGrammar=null}={}){
 if(typeof text!=='string'||!['la','grc'].includes(language)||!Array.isArray(evidence)||typeof extended!=='boolean'||latinGrammar!==null&&typeof latinGrammar?.genderFor!=='function')throw TypeError('Exact document, language and evidence required');
 const ranges=checkedRanges(text,protectedRanges);
 const key=language==='la'?fold:foldGreek,tokens=(language==='la'?tokenize:tokenizeGreek)(text),byStart=new Map();
 for(const ev of evidence){
  if(!ev||!Number.isInteger(ev.start))continue;
  if(byStart.has(ev.start))byStart.set(ev.start,null);else byStart.set(ev.start,ev);
 }
 function aligned(t){
  if(t.abbreviation||!validWord(t.word,language)||ranges.some(r=>intersects(t,r)))return null;
  const ev=byStart.get(t.start),a=ev?.analysis;
  return ev?.end===t.end&&ev.exact===t.word&&ev.status==='ok'&&a?.status==='ok'&&a.language===language&&a.input===t.word.normalize('NFC')&&Array.isArray(a.candidates)?a:null;
 }
 const hints=[],activeProfiles=extended?[...profiles[language],...extraProfiles[language]]:profiles[language];
 for(let i=0;i<tokens.length-1;i++){
  const g=tokens[i],d=tokens[i+1],span={start:g.start,end:d.end};
  if(!isWordGap(text.slice(g.end,d.start))||ranges.some(r=>intersects(span,r)))continue;
  const ga=aligned(g),da=aligned(d);if(!ga||!da)continue;
  for(const [lemma,surfaces,regime] of activeProfiles){
   if(!surfaces.split(' ').map(key).includes(key(g.word)))continue;
   const governors=[],allowedCases=Array.isArray(regime)?regime:[regime];
   ga.candidates.forEach((c,ci)=>{
    const identity=directKey(c,language);
    // Latin r is the pinned motor's preposition POS; Greek uses the exact
    // decoded source tag. The numeral or conjunction is never a governor.
    if(!identity||![lemma,...surfaces.split(' ')].map(key).includes(key(c.lemma)))return;
    c.readings.forEach((r,ri)=>{
     if(!alignedReading(r,g,key,language))return;
     if(language==='la'?(c.posRaw==='r'||extended&&lemma==='post'&&c.posRaw==='rd'):Array.isArray(r.partsOfSpeech)&&r.partsOfSpeech.includes('preposition'))
      governors.push(ref(c,ci,r,ri,identity));
    });
   });
   if(!governors.length)continue;
   for(const expectedCase of allowedCases){
   const dependents=[];
   da.candidates.forEach((c,ci)=>{
    const identity=directKey(c,language);if(!identity)return;
    c.readings.forEach((r,ri)=>{
     if(alignedReading(r,d,key,language)&&Array.isArray(r.grammaticalCases)&&r.grammaticalCases.includes(expectedCase))
      dependents.push(ref(c,ci,r,ri,identity));
    });
   });
   if(!dependents.length)continue;
   hints.push({rule:'adjacent-preposition-case',expectedCase,...(allowedCases.length>1?{allowedCases:[...allowedCases]}:{}),
    governor:{start:g.start,end:g.end,exact:g.word,readings:governors},
    dependent:{start:d.start,end:d.end,exact:d.word,readings:dependents},
    note:extended&&language==='la'&&lemma==='post'?'Posible uso preposicional de post; conservar la lectura adverbial.':allowedCases.length>1?'Régimen múltiple: caso compatible, no selección de caso, sentido ni valor espacial.':'La lectura es compatible con el régimen de esta preposición si ambas formas están vinculadas sintácticamente. La proximidad no demuestra esa relación.',
    selected:null,requiresConfirmation:true});
   }
  }
  if(extended)hints.push(...pairRelations(g,d,ga,da,key,language,latinGrammar));
 }
 return {schema:CONTEXT_REVIEW_SCHEMA,language,selected:null,requiresConfirmation:true,hints:copy(hints)};
}
