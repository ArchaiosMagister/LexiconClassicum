import evidence from './rank-consensus.mjs';
const consensus=Object.fromEntries(Object.entries(evidence).map(([lang,rows])=>[lang,new Map(rows.map(([w,l,c])=>[w,{lemma:l,case:c}]))]));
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
  models.set(lang,m);
 }
 return models.get(lang);
}
const protectedRow=t=>t?.locked||t?.manual||t?.lexLocked||t?.teacherEdited||t?.atlManualReading||
 t?.confirmed||t?.preferred||t?.note||t?.eHead||t?.eTrad||t?.eNote;
const get=(m,k)=>m.get(k)||0;
export function orderEntries(entries,word,lang,{profile='consensus'}={}){
 if(entries.length<2||entries.some(protectedRow))return entries;
 const m=model(lang),w=wordKey(word,lang),observed=m.forms.get(w);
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
function segment(ts,lang,prior,profile){
 const m=model(lang),words=ts.map(t=>wordKey(t.w,lang));
 const rows=ts.map((t,i)=>{
  const fixed=protectedRow(t)||protectedRow(t.sel)||t.cands?.some(protectedRow);
  const choices=orderEntries(t.cands??[],t.w,lang,{profile});
  const hint=prior.get(t.s);
  const id=t.sel?.lid??hint?.lid;
  const c=id!=null?choices.find(x=>x.lid===id):choices[0];
  const all=c?.morphos??[];
  const required=caseOf(t.sel?.morpho)||caseOf(hint?.morpho)||hint?.evidence?.case?.label;
  const cases=[...new Set(all.map(caseOf).filter(Boolean))].filter(k=>!required||k===required);
  const scores=new Array(6).fill(0);
  if(cases.length>1)for(const feature of features(words,i,m.signature)){
   const v=m.weights.get(feature);
   if(v)for(let k=0;k<6;k++)scores[k]+=v[k]/100;
  }
  const options=cases.map(label=>String(labels.indexOf(label)));
  return {t,c,fixed,hint,options:options.length?options:['x'],scores};
 });
 const contextual=['balanced','cautious','consensus'].includes(profile);
 function logTransition(a,b,z){
  const bg=(get(m.bi,b+z)+1)/(get(m.uni,b)+7);
  const count=get(m.bi,a+b);
  return Math.log((get(m.tri,a+b+z)+12*bg)/(count+12));
 }
 let states=new Map([['^^',{score:0}]]);
 for(const {options,scores} of rows){
  const next=new Map();
  for(const [ab,path] of states)for(const z of options){
   const bc=ab[1]+z;
   const score=path.score+(scores[z]||0)+(contextual ? .55 : .38)*logTransition(ab[0],ab[1],z);
   if(!next.has(bc)||score>next.get(bc).score)next.set(bc,{score,z,path});
  }
  states=next;
 }
 let best=[...states.values()].sort((a,b)=>b.score-a.score)[0];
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
 const result=[];
 for(let i=rows.length-1;i>=0;i--){
  const {t,c,fixed,hint,options,scores}=rows[i],label=labels[best.z];
  // Neuter plurals in -a are syncretic. Avoid promoting a nominative
  // over an accusative on distributional evidence alone.
  const syncretic=['cautious','consensus'].includes(profile)&&lang==='la'&&words[i].endsWith('a')&&
   label==='Nom'&&labels[options[0]]==='Acc';
  const support=profile==='consensus'&&consensus[lang]?.get(words[i]);
  const corroborated=!!support&&support.case===label&&support.lemma===wordKey(c?.lemma||'',lang);
  const governed=profile==='consensus'&&i>0&&governors[lang].get(words[i-1])===label;
  const threshold=profile==='balanced'?1.5:profile!=='consensus'?9:governed&&lang==='la'?4:
   corroborated&&lang==='grc'?(governed?3:4):corroborated?6:lang==='la'?8:9;
  const uncertain=syncretic||profile!=='full'&&options.length>1&&best.z!==options[0]&&
   (contextual?margin(i,best.z,scores,options)<threshold:scores[best.z]-Math.max(...options.filter(k=>k!==best.z).map(k=>scores[k]))<(profile==='guarded'?1:12));
  best=best.path;
  if(uncertain||fixed||!c||c.lid==null||t.sel?.morpho||c.provisional||hint?.morpho)continue;
  const alternatives=(c.morphos??[]).filter(m=>caseOf(m)===label);
  if(!alternatives.length&&t.cands.length<2)continue;
  result.push({start:t.s,end:t.e,word:t.w,lid:c.lid,lemma:c.lemma,
   case:label??null,morpho:alternatives.length===1?alternatives[0]:'',certified:false,model:'UD-order/2',caseConsensus:corroborated});
 }
 return result.reverse();
}
export function rankSentence(tokens,text,prior=[],{profile='consensus'}={}){
 if(typeof text!=='string'||!Array.isArray(tokens))return [];
 const protectedAt=new Map(prior.map(h=>[h.start,h])),result=[];
 let group=[],lang,end=0;
 function flush(){
  if(group.length)result.push(...segment(group,lang,protectedAt,profile));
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
 for(const h of rankSentence(tokens,text,prior,{profile:'balanced'})){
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
