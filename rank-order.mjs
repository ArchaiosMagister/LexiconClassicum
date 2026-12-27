import evidence from './rank-consensus.mjs';
const consensus=Object.fromEntries(Object.entries(evidence).map(([lang,rows])=>[lang,new Map(rows.map(([w,l,c])=>[w,{lemma:l,case:c}]))]));
import reader from './rank-reader.mjs';
for(const [lang,rows] of Object.entries(reader))for(const [w,l,c] of rows){
 const entry=consensus[lang].get(w);
 if(c&&entry?.lemma===l&&entry.case===c)entry.reader=true;
}
import vocatives from './vocative-guard.mjs';
import latin from './rank-la.mjs';
import greek from './rank-grc.mjs';
import {features,labels,wordKey} from './rank-features.mjs';
import {caseOf} from './probability.mjs';

const models=new Map();
function model(lang){
 if(!models.has(lang)){
  const data=lang==='la'?latin:greek;
  const m=Object.fromEntries(['signature','tri','bi','uni','lemmas','forms'].map(k=>[k,new Map(data[k])]));
  m.weights=new Map(data.weights.map(([key,...values])=>[key,values]));
  m.transitions=new Map();
  models.set(lang,m);
 }
 return models.get(lang);
}
const protectedRow=t=>t?.locked||t?.manual||t?.lexLocked||t?.teacherEdited||t?.atlManualReading||
 t?.confirmed||t?.preferred||t?.note||t?.eHead||t?.eTrad||t?.eNote;
const get=(m,k)=>m.get(k)||0;
export function orderEntries(entries,word,lang,{profile='consensus'}={}){
 if(entries.length<2||entries.some(protectedRow))return entries;
 return orderKnown(entries,word,lang,profile,wordKey(word,lang));
}
function orderKnown(entries,word,lang,profile,w){
 const m=model(lang),observed=m.forms.get(w);
 const score=(c,i)=>{
  const l=wordKey(c.lemma||'',lang);
  const hits=observed?.find(([key])=>key===l)?.[1]||0;
  const freq=get(m.lemmas,l);
  const exact=c.exact===false?-2.5:c.exact===true ? .35:0;
  const proper=/^\p{Lu}/u.test(c.lemma);
  const caps=proper&&/^\p{Ll}/u.test(word)?-1.6:0;
  return 3*Math.log1p(hits)+.40*Math.log1p(freq)+exact+caps-.65*Math.log1p(i);
 };
 const ranked=entries.map((c,i)=>({c,s:score(c,i)})).sort((a,b)=>b.s-a.s);
 if(profile!=='full'&&ranked[0].c!==entries[0]){
  const lead=ranked[0].c;
  const support=observed?.find(([key])=>key===wordKey(lead.lemma||'',lang))?.[1]||0;
  const total=observed?.reduce((sum,[,n])=>sum+n,0)||0;
  if(profile!=='guarded'&&profile!=='balanced'){
   const backed=profile==='consensus'&&consensus[lang]?.get(w)?.lemma===wordKey(lead.lemma||'',lang);
   const minimum=backed?12:['cautious','consensus'].includes(profile)?30:100;
   if(support<minimum||support!==total)return entries;
   // Form frequency cannot distinguish homographs compatible with the same case.
   const sourceCases=new Set((entries[0].morphos??[]).map(caseOf).filter(Boolean));
   if((lead.morphos??[]).some(m=>sourceCases.has(caseOf(m))))return entries;
  }
  if(profile==='balanced'&&(support<4||support<.9*total))return entries;
  if(lead.provisional||lead.exact===false&&entries[0].exact===true||support<3||support<.8*total)return entries;
 }
 return ranked.map(o=>o.c);
}

// Viterbi on adjacent case tags, with a non-nominal state. Only attested
// alternatives participate. The result is a view, never a persisted choice.
// A single-case governor or an unambiguous article can corroborate
// the best path. Never assign a case absent from the candidate analyses.
const governors={
 la:new Map([['Acc','ad apud per post ante contra inter ob propter trans'],['Abl','ab a ex e de sine pro prae']].flatMap(([k,s])=>s.split(' ').map(w=>[w,k]))),
 grc:new Map([['Acc','τόν τήν τούς τάς εἰς'],['Dat','τῷ τῇ τοῖς ταῖς ἐν σύν'],['Gen','τοῦ τῆς τῶν ἐκ ἐξ ἀπό']].flatMap(([k,s])=>s.split(' ').map(w=>[w,k])))
};
// An article can support a noun over a finite verb even for rare forms.
const articles=new Map([
 ['τόν',['Acc','masculino','singular']],['τήν',['Acc','femenino','singular']],
 ['τούς',['Acc','masculino','plural']],['τάς',['Acc','femenino','plural']],
 ['τῆς',['Gen','femenino','singular']],['τῇ',['Dat','femenino','singular']],
 ['ταῖς',['Dat','femenino','plural']],['τῶν',['Gen','','plural']],
 ['τοῦ',['Gen','','singular']],['τῷ',['Dat','','singular']],['τοῖς',['Dat','','plural']]
]);
const grammaticalGreek=new Set(['τε','ὁ','σύ','ἐγώ','ὦ']);
function greekReading(t,w,c,m,prev,base,nominals){
 const article=nominals&&articles.get(prev);
 // A lower-case common noun after its article can compete with a
 // personification. Require agreement and an exact, unique common reading.
 if(article&&/^\p{Ll}/u.test(t.w)&&c.pos==='n'&&/^\p{Lu}/u.test(c.lemma)){
  const [target,gender,number]=article;
  const common=t.cands.filter(x=>x.pos==='n'&&/^\p{Ll}/u.test(x.lemma)&&x.exact===true&&
   !x.provisional&&x.lid!=null&&x.morphos?.some(s=>caseOf(s)===target&&s.includes(gender)&&s.includes(number)));
  if(common.length===1)return {...common[0],target};
 }
 if(article&&!base&&c.pos==='v'){
  const [target,gender,number]=article;
  const nouns=t.cands.filter(x=>x.pos==='n'&&x.exact===true&&!x.provisional&&x.lid!=null&&
   x.morphos?.some(s=>caseOf(s)===target&&s.includes(gender)&&s.includes(number)));
  if(nouns.length===1)return {...nouns[0],target};
 }
 const observed=m.forms.get(w);
 if(!observed?.length||observed[0][1]<(nominals?8:40))return;
 const [lemma,count]=observed[0],total=observed.reduce((n,r)=>n+r[1],0);
 if(lemma===wordKey(c.lemma||'','grc')||count<.95*total)return;
 const matches=t.cands.filter(x=>x.exact===true&&!x.provisional&&x.lid!=null&&wordKey(x.lemma||'','grc')===lemma);
 if(matches.length!==1)return;
 const noun=matches[0];
 if(nominals&&noun.pos==='n'){
  if(/^\p{Lu}/u.test(c.lemma)&&/^\p{Ll}/u.test(noun.lemma)&&count<.98*total)return;
  const target=article?.[0]||base||governors.grc.get(prev);
  if(!target||!noun.morphos?.some(s=>caseOf(s)===target&&
    (!article||s.includes(article[1])&&s.includes(article[2]))))return;
  if(c.pos==='a'&&new Set(c.morphos.map(caseOf)).size>1&&(!article||base!==target))return;
  return {...noun,target};
 }
 if(count<40||count<.98*total)return;
 if(!grammaticalGreek.has(lemma)&&matches[0].pos!=='v')return;
 if(!matches[0].morphos?.length)return;
 return matches[0];
}

const copulas=new Map([
 ...'est erat sit esset fuit erit'.split(' ').map(w=>[w,'singular']),
 ...'sunt erant sint essent fuerunt erunt'.split(' ').map(w=>[w,'plural'])
]);
function copular(rows,words,i,text){
 const token=rows[i];
 if(!copulas.has(words[i+1])&&!copulas.has(words[i-1]))return false;
 if(token.c?.pos==='v'&&token.t.cands.some(c=>c.pos==='n'))return false;
 if(/^(quisquis|quicumque)$/u.test(wordKey(token.c?.lemma||'','la')))return false;
 const number=copulas.get(words[i+1]);
 if(!number&&copulas.has(words[i-1])){
  const verb=rows[i-1],{t,c}=rows[i];
  return !verb.fixed&&verb.c?.lemma==='sum'&&/^\s+$/u.test(text.slice(verb.t.e,t.s))&&
   c.morphos.some(s=>s.startsWith('participio de perfecto pasivo')&&caseOf(s)==='Nom'&&s.includes(copulas.get(words[i-1])));
 }
 if(!number||governors.la.has(words[i-1])||/^(in|sub|super|cum|ante|circa|apud|praeter|extra|intra|inter|iuxta|secundum|propter|ob|trans|supra|infra|post|per)$/u.test(words[i-1]))return false;
 const {t,c}=rows[i],verb=rows[i+1];
 if(verb.fixed||verb.c?.lemma!=='sum'||!/^\s+$/u.test(text.slice(t.e,verb.t.s)))return false;
 if(/^(meus|tuus|suus|noster|uester)$/u.test(wordKey(c.lemma,'la')))return false;
 if(rows[i+2]?.c?.morphos?.some(s=>s.startsWith('participio de futuro activo')))return false;
 return c.morphos.some(s=>caseOf(s)==='Nom'&&s.includes(number));
}

const accusativeIndex=String(labels.indexOf('Acc'));
const emptyScores=new Array(6).fill(0);
// Prefer an unambiguous syntactic fit, retaining every competing reading.
function latinContext(rows,words,i,text){
 const {t}=rows[i];
 const adjacent=j=>rows[j]&&!rows[j].fixed&&/^\s+$/u.test(j<i?
  text.slice(rows[j].t.e,t.s):text.slice(t.e,rows[j].t.s));
 const unique=predicate=>{
  const hits=t.cands.filter(predicate);
  return hits.length===1&&!hits[0].provisional&&hits[0].lid!=null?hits[0]:null;
 };
 const target=governors.la.get(words[i-1]);
 if(target&&rows[i-1]?.c?.pos==='r'&&adjacent(i-1)&&
    t.cands.every(x=>['n','a','p','ap'].includes(x.pos)&&x.morphos?.some(caseOf))){
  const lead=unique(x=>x.morphos.some(r=>caseOf(r)===target));
  if(lead)return {lead,target};
 }
 // Quam intensifies a superlative, including adverbial superlatives.
 if(words[i]==='quam'&&adjacent(i+1)&&rows[i+1].t.cands?.some(x=>x.morphos?.some(r=>r.includes('superlativo')))){
  const lead=unique(x=>x.lemma==='quam'&&x.pos==='d');
  if(lead)return {lead};
 }
 if(words[i]==='quo'&&words[i+1]==='usque'&&adjacent(i+1)){
  const lead=unique(x=>x.lemma==='quo'&&x.pos==='cd');
  if(lead)return {lead};
 }
 // A feminine possessive supports an abstract noun in -ia over
 // a neuter plural participle. Require an overt singular ablative option.
 if(/ia$/u.test(words[i])&&t.cands.some(x=>x.pos==='v'&&x.morphos?.some(r=>/participio.*neutro plural/u.test(r)))&&
    [i-1,i+1].some(j=>adjacent(j)&&/^(meus|tuus|suus|noster|vester)$/iu.test(rows[j].c?.lemma)&&
     rows[j].c.morphos?.some(r=>/ablativo femenino singular/u.test(r)))){
  const lead=unique(x=>x.pos==='n'&&x.morphos?.includes('ablativo singular'));
  if(lead)return {lead};
 }
}

function segment(ts,lang,prior,profile,text,patterns){
 const m=model(lang);
 // Lowercase Latin already in the model alphabet needs no Unicode folding.
 const words=ts.map(t=>lang==='la'&&/^[a-ik-uw-z]+$/u.test(t.w)?t.w:wordKey(t.w,lang));
 const rows=ts.map((t,i)=>{
  const protectedChoices=t.cands?.some(protectedRow);
  const fixed=protectedRow(t)||protectedRow(t.sel)||protectedChoices;
  const hint=prior.get(t.s);
  const id=t.sel?.lid??hint?.lid;
  const choices=t.cands??[];
  let c=id!=null?choices.find(x=>x.lid===id):choices[0];
  // Consensus can only promote a unanimous lemma with at least twelve
  // observations. Avoid sorting when the first candidate cannot change.
  if(id==null&&choices.length>1&&!protectedChoices){
   const observed=m.forms.get(words[i]);
   if(profile!=='consensus'||observed?.length===1&&observed[0][1]>=12)
    c=orderKnown(choices,t.w,lang,profile,words[i])[0];
  }
  const all=c?.morphos??[];
  const required=(t.sel?.morpho&&caseOf(t.sel.morpho))||(hint?.morpho&&caseOf(hint.morpho))||hint?.evidence?.case?.label;
  const cases=[];
  for(const reading of all){
   const k=caseOf(reading);
   if(k&&(!required||required===k)&&!cases.includes(k))cases.push(k);
  }
  const scores=cases.length>1?new Array(6).fill(0):emptyScores;
  if(cases.length>1)for(const feature of features(words,i,m.signature)){
   const v=m.weights.get(feature);
   if(v)for(let k=0;k<6;k++)scores[k]+=v[k]/100;
  }
  const options=cases.map(label=>String(labels.indexOf(label)));
  return {t,c,fixed,hint,options:options.length?options:['x'],scores};
 });
 const contextual=['balanced','cautious','consensus'].includes(profile);
 function logTransition(a,b,z){
  const key=a+b+z;
  const cached=m.transitions.get(key);
  if(cached!==undefined)return cached;
  const bg=(get(m.bi,b+z)+1)/(get(m.uni,b)+7);
  const count=get(m.bi,a+b);
  const value=Math.log((get(m.tri,key)+12*bg)/(count+12));
  m.transitions.set(key,value);
  return value;
 }
 // Keep a single path until a genuine case ambiguity requires branching.
 let single={score:0},pair='^^',states;
 for(const {options,scores} of rows){
  if(single&&options.length===1){
   const z=options[0];
   single={score:single.score+(scores[z]||0)+(contextual ? .55 : .38)*logTransition(pair[0],pair[1],z),z,path:single};
   pair=pair[1]+z;
   continue;
  }
  const next=new Map();
  for(const [ab,path] of single?[[pair,single]]:states)for(const z of options){
   const bc=ab[1]+z;
   const score=path.score+(scores[z]||0)+(contextual ? .55 : .38)*logTransition(ab[0],ab[1],z);
   if(!next.has(bc)||score>next.get(bc).score)next.set(bc,{score,z,path});
  }
  states=next;
  single=null;
  if(states.size===1)[pair,single]=states.entries().next().value;
 }
 let best=single??[...states.values()].sort((a,b)=>b.score-a.score)[0];
 const path=[];
 for(let node=best;node.path;node=node.path)path.push(node.z);
 path.push('^','^');path.reverse();
 // Conditional score includes all three overlapping transitions affected by z.
 function margin(i,z,scores,options){
  const [a,b,,c,d]=path.slice(i,i+5);
  function local(k){
   return scores[k]+.55*(logTransition(a,b,k)+(c?logTransition(b,k,c):0)+(d?logTransition(k,c,d):0));
  }
  return local(z)-Math.max(...options.filter(k=>k!==z).map(local));
 }
 const nominals=patterns==='consensus';
 const result=[];
 for(let i=rows.length-1;i>=0;i--){
  const {t,c,fixed,hint,options,scores}=rows[i];
  const z=best.z;
  best=best.path;
  if(fixed||!c||c.lid==null||t.sel?.morpho||c.provisional||hint?.morpho)continue;
  if(z==='x'&&t.cands.length<2)continue;
  if(nominals&&lang==='la'&&!hint&&!t.sel&&t.cands.length>1){
   const match=latinContext(rows,words,i,text);
   if(match){
    const {lead,target}=match;
    const readings=target?lead.morphos.filter(r=>caseOf(r)===target):[];
    result.push({start:t.s,end:t.e,word:t.w,lid:lead.lid,lemma:lead.lemma,case:target??null,
     morpho:readings.length===1?readings[0]:'',certified:false,model:'UD-order/2',caseConsensus:false});
    continue;
   }
  }
  const object=nominals&&lang==='la'&&labels[options[0]]==='Nom'&&options.includes(accusativeIndex)&&
   !hint&&i>0&&!rows[i-1].fixed&&rows[i-1].c?.pos==='r'&&governors.la.get(words[i-1])==='Acc'&&
   /^\s+$/u.test(text.slice(rows[i-1].t.e,t.s));
  const label=object?'Acc':labels[z];
  // Neuter plurals in -a are syncretic. Avoid promoting a nominative
  // over an accusative on distributional evidence alone.
  const syncretic=['cautious','consensus'].includes(profile)&&lang==='la'&&words[i].endsWith('a')&&
   label==='Nom'&&labels[options[0]]==='Acc';
  const support=profile==='consensus'&&consensus[lang]?.get(words[i]);
  const corroborated=!!support&&support.case===label&&support.lemma===wordKey(c?.lemma||'',lang);
  const governed=profile==='consensus'&&i>0&&governors[lang].get(words[i-1])===label;
  // Only reconsider an initial vocative. The reader cannot override
  // a competing oblique case or choose a different lemma.
  const readerBacked=corroborated&&support.reader&&labels[options[0]]==='Voc'&&label!=='Voc';
  const subject=patterns&&profile==='consensus'&&lang==='la'&&labels[options[0]]==='Voc'&&label==='Nom'&&
   (m.signature.get(words[i])==='0'||options.length===2)&&!vocatives.has(words[i])&&words[i-1]!=='o'&&
   !/^\s*[,!?]/u.test(text.slice(t.e,t.e+6))&&!/[,!?]\s*$/u.test(text.slice(Math.max(0,t.s-6),t.s));
  const threshold=profile==='balanced'||readerBacked||subject?1.5:profile!=='consensus'?9:governed&&lang==='la'?4:
   corroborated&&lang==='grc'?(governed?3:4):corroborated?6:lang==='la'?8:9;
  const nominative=nominals&&lang==='la'&&labels[options[0]]==='Acc'&&label==='Nom'&&
   !hint&&copular(rows,words,i,text);
  const uncertain=!object&&!nominative&&(syncretic||profile!=='full'&&options.length>1&&z!==options[0]&&
   (contextual?margin(i,z,scores,options)<threshold:scores[z]-Math.max(...options.filter(k=>k!==z).map(k=>scores[k]))<(profile==='guarded'?1:12)));
  if(patterns&&profile==='consensus'&&lang==='grc'&&!hint&&!t.sel&&t.cands.length>1){
   const prev=i&&!rows[i-1].fixed&&/^\s+$/u.test(text.slice(rows[i-1].t.e,t.s))?words[i-1]:null;
   const lead=greekReading(t,words[i],c,m,prev,uncertain?labels[options[0]]:label,nominals);
   if(lead){
    const cases=new Set(lead.morphos.map(caseOf));
    const compatible=lead.target?lead.morphos.filter(s=>caseOf(s)===lead.target):lead.morphos;
    result.push({start:t.s,end:t.e,word:t.w,lid:lead.lid,lemma:lead.lemma,case:lead.target??(cases.size===1?caseOf(lead.morphos[0])??null:null),
     morpho:compatible.length===1?compatible[0]:'',certified:false,model:'UD-order/2',caseConsensus:false});
    continue;
   }
  }
  if(uncertain)continue;
  const alternatives=(c.morphos??[]).filter(m=>caseOf(m)===label);
  if(!alternatives.length&&t.cands.length<2)continue;
  result.push({start:t.s,end:t.e,word:t.w,lid:c.lid,lemma:c.lemma,
   case:label??null,morpho:alternatives.length===1?alternatives[0]:'',certified:false,model:'UD-order/2',caseConsensus:corroborated,...(readerBacked?{reader:'Genuensis'}:{})});
 }
 return result.reverse();
}
export function rankSentence(tokens,text,prior=[],{profile='consensus'}={}){
 const mode=profile==='reader'||profile==='patterns'?'consensus':profile;
 return rankSegments(tokens,text,prior,mode,null,profile==='reader'?false:profile);
}
function rankSegments(tokens,text,prior,profile,targets,patterns=false){
 if(typeof text!=='string'||!Array.isArray(tokens))return [];
 const protectedAt=new Map(prior.map(h=>[h.start,h])),result=[];
 let group=[],lang,end=0;
 function flush(){
  if(group.length&&(!targets||group.some(t=>targets.has(t.s))))result.push(...segment(group,lang,protectedAt,profile,text,patterns));
  group=[];
 }
 for(const t of tokens){
  if(!t||!Number.isInteger(t.s)||!Number.isInteger(t.e)||t.s<end||t.e<=t.s||t.e>text.length||text.slice(t.s,t.e)!==t.w)return [];
  end=t.e;
  const prev=group.at(-1),current=/^\p{Script=Greek}/u.test(t.w)?'grc':/^\p{Script=Latin}/u.test(t.w)?'la':null;
  if(prev&&(current!==lang||prev.sent!==t.sent||/[.;:?!·\n]/u.test(text.slice(prev.e,t.s))))flush();
  if(!current)continue;
  lang=current;group.push(t);
 }
 flush();
 return result;
}

// Optional readers provide span-aligned data, never native IDs or executable code.
// Disagreements remain advisory even when the external and balanced votes agree.
export function arbitrateSentence(tokens,text,prior=[],external=[]){
 const ranking=rankSentence(tokens,text,prior);
 const review=[];
 if(!Array.isArray(external)||!external.length||!Array.isArray(tokens))return {ranking,review};
 const votes=new Map(),fixed=new Set(prior.map(x=>x.start));
 for(const x of external){
  if(!x||!Number.isInteger(x.start))continue;
  votes.set(x.start,votes.has(x.start)?null:x);
 }
 const preferred=new Map(ranking.map(x=>[x.start,x]));
 const index=new Map(tokens.map(t=>[t?.s,t]));
 // Revisit only sentences with a real disagreement. Keep the entire
 // sentence for trigram scoring, including neighbours without votes.
 const targets=new Set();
 for(const [start,x] of votes){
  const t=index.get(start);
  if(!x||!t||t.sel||fixed.has(start)||x.end!==t.e||x.word!==t.w||
     typeof x.lemma!=='string'||!x.lemma||protectedRow(t)||t.cands?.some(protectedRow))continue;
  const lang=/^\p{Script=Greek}/u.test(t.w)?'grc':'la';
  const h=preferred.get(start),c=orderEntries(t.cands??[],t.w,lang)[0];
  const base=h??c;
  if(base&&wordKey(base.lemma||'',lang)===wordKey(x.lemma,lang)&&
     (!x.case||x.case===(h?.case??caseOf(c?.morphos?.[0])))&&
     t.cands.filter(k=>wordKey(k.lemma||'',lang)===wordKey(x.lemma,lang)).length===1)continue;
  targets.add(start);
 }
 if(!targets.size)return {ranking,review};
 for(const h of rankSegments(tokens,text,prior,'balanced',targets)){
  if(!targets.has(h.start))continue;
  const x=votes.get(h.start),t=index.get(h.start);
  if(!x||x.end!==h.end||x.word!==h.word||typeof x.lemma!=='string'||!x.lemma||
     fixed.has(h.start)||t?.sel||!h.lemma)continue;
  const lang=/^\p{Script=Greek}/u.test(h.word)?'grc':'la';
  if(wordKey(x.lemma,lang)!==wordKey(h.lemma,lang))continue;
  const agreed=h.case&&x.case===h.case?h.case:null;
  const current=preferred.get(h.start);
  const c=orderEntries(t.cands,h.word,lang)[0];
  if((current?.lid??c?.lid)===h.lid&&(!agreed||agreed===(current?.case??caseOf(c?.morphos?.[0]))))continue;
  review.push({start:h.start,end:h.end,word:h.word,lid:h.lid,lemma:h.lemma,
   case:agreed,certified:false,reason:'reader-agreement'});
 }
 return {ranking,review};
}
