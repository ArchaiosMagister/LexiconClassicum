import specialWeights from './special-weights.mjs';
import {specialReadings} from './special-cases.mjs';
import {clauseReadings} from './clauses.mjs';
import {distanceReadings} from './distance.mjs';
import finiteCounts from './finite-counts.mjs';
import {counts} from './proiel-counts.mjs';
import contextCounts from './context-counts.mjs';
import reader from './rank-reader.mjs';
const greekSupport=new Map(reader.grc.map(([word,lemma,cas])=>[word,{lemma,cas}]));
export function norm(word,lang){
 const lower=word.normalize('NFC').toLowerCase();
 return lang==='la'?lower.normalize('NFD').replace(/\p{M}/gu,'').replace(/v/g,'u').replace(/j/g,'i'):lower.normalize('NFD').replace(/\u0300/gu,'\u0301').normalize('NFC');
}

const index=new Map(counts.map(([lang,key,label,hits,total])=>[lang+key,{label,hits,total,probability:(hits+1)/(total+2)}]));
const labels={nominativo:'Nom',genitivo:'Gen',dativo:'Dat',acusativo:'Acc',ablativo:'Abl',vocativo:'Voc'};
export const caseOf=m=>labels[String(m).toLowerCase().match(/\b(nominativo|genitivo|dativo|acusativo|ablativo|vocativo)\b/u)?.[1]];
const language=w=>/^\p{Script=Greek}[\p{Script=Greek}\p{M}]*$/u.test(w)?'grc':
 /^\p{Script=Latin}[\p{Script=Latin}\p{M}]*$/u.test(w)?'la':null;
const fixed=t=>t?.locked||t?.manual||t?.lexLocked||t?.teacherEdited||t?.atlManualReading||t?.note||
 t?.preferred||t?.confirmed||t?.eTrad||t?.eHead||t?.eNote;
const protectedToken=t=>fixed(t)||fixed(t.sel)||t.cands?.some(fixed);
// The preceding article alone cannot establish agreement across embedded
// genitives. Only estimate government after a preposition with a stable case.
const governors={
 la:new Set('a ab abs ad apud contra coram de ex extra inter ob per praeter pro propter sine supra trans'.split(' ')),
 grc:new Set('εἰς ἐς ἀνά ἀντί ἀπό ἐν ἐκ ἐξ πρό σύν μέχρι ἄχρι ἐνώπιον'.split(' '))
};
// Restrict Greek lexical priors to grammatical words. Do not rank variant
// dictionary headwords for a noun or resolve enclitic/interrogative accent.
const grammatical=new Set('ὁ καί δέ γάρ μέν ἀπό ἐκ εἰς ἐν σύν οὐ μή ἀλλά ἐάν περί πρός διά'.split(' '));
// Only fold printed variants for this lookup. Keep rank features and offsets intact.
function governorKey(p,lang){
 const key=norm(p.w,lang);
 if(lang==='la')return key.replace(/æ/g,'ae').replace(/ſ/g,'s');
 return key.replace(/[ϰϖϱϲ]/gu,ch=>({ϰ:'κ',ϖ:'π',ϱ:'ρ',ϲ:'σ'})[ch]).replace(/σ$/u,'ς');
}
function governs(p,lang,prev){
 if(governors[lang].has(prev))return true;
 // secundum can also be an adjective (secundum animal).
 if(lang!=='la'||prev!=='secundum')return false;
 const matches=p.cands?.filter(c=>p.sel?.lid==null||p.sel.lid===c.lid);
 return matches?.length===1&&matches[0].pos==='r'&&matches[0].exact!==false&&
  !matches[0].provisional&&norm(matches[0].lemma||'',lang)==='secundum';
}
const contexts=new Map(contextCounts.map(([lang,pattern,label,hits,total])=>
 [lang+pattern,{pattern,label,hits,total,probability:(hits+1)/(total+2)}]));
const elision=/^ἀ[πφ]['’ʼ᾽]$/iu;
function contextCase(tokens,i,text,lang,prev){
 const p=tokens[i-1],t=tokens[i];
 const prep=prev.replace(/['ʼ᾽]/gu,'’');
 const direct=contexts.get(lang+prep+' '+norm(t.w,lang))??contexts.get(lang+prep);
 if(direct)return direct;
 const q=tokens[i-2];
 if(lang!=='grc'||!q||q.sent!==t.sent||protectedToken(q)||!Number.isInteger(q.s)||!Number.isInteger(q.e)||
    q.s<0||q.e<=q.s||q.w!==text.slice(q.s,q.e)||!/^\s+$/u.test(text.slice(q.e,p.s)))return;
 if(t.cands.some(c=>norm(c.lemma||'',lang)==='ὁ'))return;
 return contexts.get(lang+norm(q.w,lang)+' '+prev+' *');
}
export function predict(tokens,text,prior=[],constructions){
 if(typeof text!=='string'||!Array.isArray(tokens))return [];
 const occupied=new Set(prior.map(h=>h.start)),out=[];
 for(let i=1;i<tokens.length;i++){
  const t=tokens[i],p=tokens[i-1];
  if(!t?.cands?.length||!p||occupied.has(t.s)||t.sent!==p.sent||t.sel?.morpho||
    protectedToken(t)||protectedToken(p)||!Number.isInteger(t.s)||!Number.isInteger(p.s)||
    !Number.isInteger(t.e)||!Number.isInteger(p.e)||p.s<0||t.e>text.length||
    p.w!==text.slice(p.s,p.e)||t.w!==text.slice(t.s,t.e)||!/^\s+$/u.test(text.slice(p.e,t.s)))continue;
  const lang=language(t.w);
  if(!lang||(lang!==language(p.w)&&!(lang==='grc'&&elision.test(p.w))))continue;
  const prev=governorKey(p,lang),lemma=index.get(lang+'l:'+norm(p.w,lang)+' '+norm(t.w,lang)),cas=index.get(lang+'c:'+prev);
  const governed=cas&&governs(p,lang,prev);
  const contextual=governed?null:contextCase(tokens,i,text,lang,prev);
  if(!lemma&&!governed&&!contextual)continue;
  const choices=t.cands.filter(c=>t.sel?.lid==null||t.sel.lid===c.lid);
  if(!choices.length||choices.some(c=>!c.lemma||c.lid==null||c.provisional||c.exact===false||c.language&&c.language!==lang))continue;
  const key=c=>norm(c.lemma,lang).replace(/\d+$/u,'');
  const multi=new Set(choices.map(key)).size>1;
  const byCase=multi&&!lemma;
  let eligible=choices;
  if(byCase){
   // Require exhaustive nominal alternatives and independent Greek support.
   if(!governed||cas.total<100||cas.probability<.95||
      choices.some(x=>!x.morphos?.length||x.morphos.some(m=>!caseOf(m))))continue;
   eligible=choices.filter(x=>x.morphos.some(m=>caseOf(m)===cas.label));
   if(lang==='grc'){
    const support=greekSupport.get(norm(t.w,lang));
    if(!support||support.cas!==cas.label||eligible.length!==1||support.lemma!==key(eligible[0]))continue;
   }
  }else if(multi)eligible=choices.filter(c=>key(c)===lemma.label);
  if(eligible.length!==1)continue;
  const [c]=eligible;
  const morphos=[...new Set(c.morphos??[])].filter(Boolean);
  const cases=new Set(morphos.map(caseOf));
  if(multi&&!byCase&&lang==='grc'&&!grammatical.has(lemma.label))continue;
  // Secondary evidence only fills gaps for a unique lemma, never breaks a tie.
  const evidence=governed?cas:!multi&&contextual;
  const useCase=evidence&&(byCase||cases.size>1)&&!cases.has(undefined)&&cases.has(evidence.label);
  if(!multi&&!useCase)continue;
  const compatible=useCase?morphos.filter(m=>caseOf(m)===evidence.label):morphos;
  out.push({start:t.s,end:t.e,word:t.w,lid:c.lid,lemma:c.lemma,
   morpho:compatible.length===1?compatible[0]:'',certified:false,
   evidence:{model:useCase&&contextual?'PROIEL+Perseus/1':'PROIEL/1',previous:p.w,lemma:multi&&!byCase?{...lemma}:null,case:useCase?{...evidence}:null}});
 }
 addParticiples(tokens,text,prior,out);
 addFinite(tokens,text,prior,out);
 for(const h of distanceReadings(tokens,text,[...prior,...out],{language,norm,protectedToken}))out.push(h);
 for(const h of clauseReadings(tokens,text,[...prior,...out],{language,norm,protectedToken},constructions))out.push(h);
 const taken=new Set([...prior,...out].map(h=>h.start));
 out.push(...specialReadings(tokens,text,taken,specialWeights,{caseOf,protectedToken}));
 out.sort((a,b)=>a.start-b.start);
 return out;
}

import participles from './participle-counts.mjs';
const participlePairs=new Map(participles.map(([lang,pattern,number,hits])=>
 [lang+pattern,{pattern,number,hits,total:hits,probability:(hits+1)/(hits+2)}]));

function addParticiples(tokens,text,prior,out){
 const taken=new Map([...prior,...out].map(h=>[h.start,h]));
 for(let i=1;i<tokens.length;i++){
  const a=tokens[i-1],b=tokens[i];
  if(!a?.cands?.length||!b?.cands?.length||a.sent!==b.sent||
    [a,b].some(t=>protectedToken(t)||!Number.isInteger(t.s)||!Number.isInteger(t.e)||
      t.s<0||t.e<=t.s||t.e>text.length||text.slice(t.s,t.e)!==t.w)||
    !/^\s+$/u.test(text.slice(a.e,b.s)))continue;
  const lang=language(a.w);
  if(!lang||lang!==language(b.w))continue;
  const pattern=norm(a.w,lang)+' '+norm(b.w,lang);
  const rule=participlePairs.get(lang+pattern);
  if(!rule)continue;
  const latin=lang==='la',[target,anchor]=latin?[a,b]:[b,a];
  if(taken.has(target.s)||target.sel?.morpho)continue;
  const valid=c=>c.lemma&&c.lid!=null&&!c.provisional&&c.exact!==false&&(!c.language||c.language===lang);
  const support=latin?'sum':'ὁ', previous=taken.get(anchor.s);
  if(previous?.lemma&&norm(previous.lemma,lang)!==support)continue;
  if(!anchor.cands.some(c=>valid(c)&&norm(c.lemma,lang)===support&&
    (anchor.sel?.lid==null||anchor.sel.lid===c.lid)&&(previous?.lid==null||previous.lid===c.lid)))continue;
  const choices=target.cands.filter(c=>target.sel?.lid==null||target.sel.lid===c.lid);
  if(choices.some(c=>!valid(c)||!c.morphos?.length))continue;
  const matches=[];
  let count=0;
  for(const c of choices)for(const m of new Set(c.morphos)){
   count++;
   if(/^participio\b/iu.test(m)&&caseOf(m)==='Nom'&&m.includes(rule.number)&&
      (latin||m.includes(['ὁ','οἱ'].includes(norm(a.w,lang))?'masculino':'femenino')))matches.push([c,m]);
  }
  if(count<2||matches.length!==1)continue;
  const [[c,morpho]]=matches;
  const hit={start:target.s,end:target.e,word:target.w,lid:c.lid,lemma:c.lemma,morpho,certified:false,
   evidence:{model:'PROIEL+Perseus/participio-1',participle:{...rule},lemma:null,case:null}};
  taken.set(target.s,hit);
  out.push(hit);
 }
}

const finiteIndex=new Map(finiteCounts.map(([lang,key,label,total,hits,forms])=>
 [lang+key,{key,label,total,hits,forms}]));
const subjects=new Map(Object.entries({
 ego:'1singular',tu:'2singular',nos:'1plural',uos:'2plural',
 ἐγώ:'1singular',σύ:'2singular',ἡμεῖς:'1plural',ὑμεῖς:'2plural'
}));
const weakCues=new Set(['δέ','δ̓','γάρ','μέν','καί','τε','autem','et','igitur','enim']);
function addFinite(tokens,text,prior,out){
 const occupied=new Set([...prior,...out].map(h=>h.start));
 const valid=t=>t&&Number.isInteger(t.s)&&Number.isInteger(t.e)&&t.s>=0&&t.s<t.e&&t.e<=text.length&&
  t.w===text.slice(t.s,t.e)&&!protectedToken(t);
 for(const [i,t] of tokens.entries()){
  if(!t?.cands?.length||t.sel?.morpho||occupied.has(t.s)||!valid(t))continue;
  const lang=language(t.w);
  // Written vowel length may distinguish forms that UD merges (est / ēst).
  if(!lang||lang==='la'&&/[\u0304\u0306]/u.test(t.w.normalize('NFD')))continue;
  const word=norm(t.w,lang),rules=[],persons=[];
  for(const delta of [-1,1]){
   const u=tokens[i+delta];
   if(!valid(u)||u.sent!==t.sent||language(u.w)!==lang)continue;
   const gap=delta<0?text.slice(u.e,t.s):text.slice(t.e,u.s);
   if(!/^[^\S\r\n]+$/u.test(gap))continue;
   const cue=norm(u.w,lang);
   if(subjects.has(cue))persons.push(subjects.get(cue));
   const rule=finiteIndex.get(lang+word+(delta<0?'<':'>')+cue);
   if(rule)rules.push(rule);
  }
  if(!rules.length||rules.some(r=>r.label!==rules[0].label))continue;
  const rule=rules.sort((a,b)=>b.total-a.total)[0];
  const [lemma,tense,mood,person,number]=rule.label.split('|');
  if(persons.some(p=>p!==person+number))continue;
  const choices=t.cands.filter(c=>t.sel?.lid==null||t.sel.lid===c.lid);
  if(choices.some(c=>!c.lemma||c.lid==null||c.exact===false||c.provisional||
    c.language&&c.language!==lang||!c.morphos?.length))continue;
  const matches=[];
  let count=0;
  for(const c of choices)for(const m of new Set(c.morphos)){
   count++;
   if(typeof m==='string'&&norm(c.lemma,lang)===lemma&&m.startsWith(tense+' de '+mood+' ')&&
      m.endsWith(', '+person+'ª pers. '+number))matches.push([c,m]);
  }
  if(count<2||matches.length!==1)continue;
  const [[c,morpho]]=matches;
  // A single connective cannot safely identify a speaker.
  if(rules.length===1&&weakCues.has(rule.key.split(/[<>]/u)[1])&&
    c.morphos.some(m=>/([123])ª pers\./u.test(m)&&!m.includes(person+'ª pers.')))continue;
  out.push({start:t.s,end:t.e,word:t.w,lid:c.lid,lemma:c.lemma,morpho,certified:false,
   evidence:{model:'PROIEL+Perseus/personal-1',lemma:null,case:null,finite:{
    pattern:rule.key,total:rule.total,hits:rule.total,probability:(rule.total+1)/(rule.total+2),
    formHits:rule.hits,formTotal:rule.forms,person,number,mood,tense}}});
 }
}
