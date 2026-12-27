import {syntaxWords,gender} from './distance.mjs';

const markers=new Map(Object.entries({
 ut:'subjunctive',ne:'subjunctive',quamuis:'concessive',quin:'subjunctive',
 ἵνα:'purpose',ἐάν:'conditional',ὅταν:'temporal',ἐπειδάν:'temporal'
}));
const indicativeMarkers=new Map(Object.entries({
 quia:'causal',postquam:'temporal',ὅτι:'indicative',ἐπεί:'indicative',ἐπειδή:'indicative'
}));
const prefixes=new Map(Object.entries({
 ea:'femenino singular',hac:'femenino singular',qua:'femenino singular',his:'plural',iis:'plural',
 τοῦ:'singular',τῆς:'femenino singular',τῶν:'plural'
}));
const adverbs=new Set('non iam nunc semper etiam quidem bene saepe tum sic tamen adhuc statim οὐ οὐκ μή δέ μέν γάρ γε νῦν ἤδη ἔτι εὖ'.split(' '));
const labels={
 'ablative-absolute':'Posible ablativo absoluto','genitive-absolute':'Posible genitivo absoluto',
 'participle-agreement':'Concordancia de participio',subjunctive:'Nexo con subjuntivo',
 indicative:'Nexo con indicativo',purpose:'Posible subordinada final',conditional:'Posible subordinada condicional',
 temporal:'Posible subordinada temporal',concessive:'Posible subordinada concesiva',causal:'Posible subordinada causal'
};
const subjects=new Map(Object.entries({ego:'1 singular',tu:'2 singular',ἐγώ:'1 singular',σύ:'2 singular',ἡμεῖς:'1 plural',ὑμεῖς:'2 plural'}));
const cases=/\b(nominativo|genitivo|acusativo|dativo|ablativo|vocativo)\b/gu;
const finite=/ de (indicativo|subjuntivo|optativo|imperativo) /u;
const participle=m=>m.startsWith('participio de ');
const noun=c=>c.pos==='n'||c.cat==='n';
const governs=new Set('a ab abs cum de e ex in pro sine sub prae coram ἀπό ἐκ ἐξ διά κατά μετά παρά περί ὑπό ὑπέρ πρό ἀντί ἐπί'.split(' '));
function features(row){
 const {m,c}=row,cs=m.match(cases),n=m.match(/\b(singular|plural)\b/u)?.[1];
 if(cs?.length!==1||!n||cs[0]==='vocativo')return;
 const genders=m.match(/masculino|femenino|neutro/gu)??[gender(c,m)];
 return {cas:cs[0],n,genders};
}
function participialPair(p,a,words,text){
 if(!a.rows.length)return;
 const pairs=[];
 for(const head of a.rows){
  if(!noun(head.c))continue;
  if(/[mfn]\. (?:y|o) [mfn]\./iu.test(head.c.im||''))continue;
  const f=features(head);
  if(!f||!f.genders[0])continue;
  for(const row of p.rows){
   if(!participle(row.m))continue;
   const g=features(row);
   if(!g||g.cas!==f.cas||g.n!==f.n)continue;
   const shared=f.genders.filter(gender=>g.genders.includes(gender));
   if(shared.length)pairs.push({row,head,...f,genders:shared});
  }
 }
 // Homonymous nouns with identical features can support a span,
 // never a choice between their lexical identities.
 const sameHead=pairs.length>1&&pairs.every(x=>x.row===pairs[0].row&&x.cas===pairs[0].cas&&
   x.n===pairs[0].n);
 if(sameHead)pairs[0].genders=[...new Set(pairs.flatMap(x=>x.genders))];
 if(sameHead)pairs.splice(1);
 // Dat./abl. plural is often syncretic on both sides. A possible
 // absolute can be indexed, but must not settle either token's case.
 const syncretic=p.lang==='la'&&pairs.length===2&&new Set(pairs.map(x=>x.cas)).size===2&&
  pairs.every(x=>['ablativo','dativo'].includes(x.cas)&&x.n==='plural'&&
   x.row.c.lid===pairs[0].row.c.lid&&x.head.c.lid===pairs[0].head.c.lid);
 if(syncretic)pairs.splice(pairs.findIndex(x=>x.cas==='dativo'),1);
 if(pairs.length!==1)return;
 const {row,head,cas,n,genders}=pairs[0];
 if(row.m.startsWith('participio de futuro'))return;
 // A finite reading of the same Greek verb (e.g. φασί) is not
 // excluded by a neighbouring dative. Two participles can swap roles.
 if(p.lang==='grc'&&p.rows.some(v=>v.lemma===row.lemma&&finite.test(v.m)))return;
 if(a.rows.some(v=>participle(v.m))&&p.rows.some(v=>noun(v.c)))return;
 if(genders.length>1&&!(sameHead&&cas==='genitivo'&&p.lang==='grc'))return;
 // Combined Greek case labels are alternatives, not absent evidence.
 if(a.rows.some(r=>r!==head&&noun(r.c)&&(r.m.match(cases)?.length??0)>1&&
    p.rows.some(v=>participle(v.m)&&(v.m.match(cases)??[]).some(c=>r.m.includes(c)))))return;
 // A distinct adjective or verbal noun can agree just as well.
 const competing=p.rows.some(r=>r!==row&&features(r)?.cas===cas&&features(r).n===n);
 if(competing&&!syncretic)return;
 const left=Math.min(p.index,a.index),right=Math.max(p.index,a.index);
 const prior=words[left-1],after=words[right+1];
 const beforeGap=text.slice(prior?.t.e??0,words[left].t.s);
 const afterGap=text.slice(words[right].t.e,after?.t.s??text.length);
 const absoluteCase=p.lang==='la'?'ablativo':'genitivo';
 let kind='participle-agreement',prefixStart;
 if(cas===absoluteCase){
  const prefix=prior&&prefixes.get(prior.word);
  if(prefix){
   if(prior.lang!==a.lang||prior.t.sent!==a.t.sent||!/^[ \t]+$/u.test(beforeGap)||
     !(genders[0]+' '+n).endsWith(prefix))return;
   if(prior.word==='τοῦ'&&genders[0]==='femenino')return;
   prefixStart=prior.t.s;
  }
  const start=prefixStart??words[left].t.s;
  const boundary=start===0||/[,;:·.!?]\s*$/u.test(text.slice(Math.max(0,start-12),start))||
   start<12&&!text.slice(0,start).trim();
  const closed=/^\s*[,;:·.!?]/u.test(afterGap)||right===words.length-1;
  if(prior&&governs.has(prior.word)&&!/[,:;·]/u.test(beforeGap))return;
  const articleBetween=p.lang==='grc'&&p.index+2===a.index&&words[p.index+1]?.word;
  if(articleBetween&&prefixes.has(articleBetween)&&
     (!(genders[0]+' '+n).endsWith(prefixes.get(articleBetween))||articleBetween==='τοῦ'&&genders[0]==='femenino'))return;
  // Greek often places the genitive article between the participle and
  // its subject. Require a second predicate, without crossing punctuation.
  const postposed=articleBetween&&prefixes.has(articleBetween)&&!prefixStart&&
   words.slice(right+1,right+9).some(w=>w&&w.t.sent===a.t.sent&&w.lang==='grc'&&
    /^[\p{Script=Greek}\p{M} \t]+$/u.test(text.slice(words[right].t.e,w.t.e))&&
    w.rows.length&&w.rows.every(r=>finite.test(r.m)));
  if(articleBetween&&prefixes.has(articleBetween)&&!postposed&&!boundary)return;
  if(postposed||boundary&&(closed||prefix&&after&&after.t.sent===a.t.sent))kind=p.lang==='la'?'ablative-absolute':'genitive-absolute';
  else if(p.lang==='la')return;
 }
 if(kind==='participle-agreement'&&(!a.rows.every(r=>noun(r.c))||
   a.rows.some(r=>r!==head&&!r.m.startsWith('vocativo'))))return;
 if(cas==='acusativo'&&p.index<a.index&&row.m.includes('activo'))return;
 if(kind==='participle-agreement'&&cas==='acusativo'&&row.m.includes('perfecto')&&
   p.rows.some(r=>r.m.includes('nominativo')&&r.m.includes('neutro')))return;
 if(p.lang==='grc'&&p.rows.some(r=>r!==row&&noun(r.c)))return;
 if(after?.rows.some(r=>['sum','εἰμί'].includes(r.lemma))&&cas==='nominativo')return;
 return {kind,target:p,anchor:a,row,cas,number:n,gender:genders.length===1?genders[0]:null,head:sameHead?null:head.c.lemma,prefixStart,syncretic,spanOnly:sameHead||competing};
}
function subordinate(words,i,linked){
 const a=words[i],indicative=indicativeMarkers.has(a.word),kind=markers.get(a.word)??indicativeMarkers.get(a.word);
 if(!kind)return;
 // At a clause boundary ne may introduce an independent prohibition.
 if(a.word==='ne'&&(!i||!linked(i-1,i)))return;
 if(a.t.sel?.morpho&&!/conjunción|adverbio|partícula/u.test(a.t.sel.morpho))return;
 let subject;
 for(let j=i+1;j<=i+5&&linked(j-1,j);j++){
  const t=words[j];
  if(markers.has(t.word)||indicativeMarkers.has(t.word))return;
  if(t.rows.some(r=>['qui','quis','ὅς','ὅστις'].includes(r.lemma)))return;
  if(adverbs.has(t.word))continue;
  const forms=t.rows.filter(r=>finite.test(r.m));
  if(forms.length){
   const mood=indicative?'indicativo':'subjuntivo';
   if(indicative&&forms.some(r=>!r.m.includes(' de indicativo ')))return;
   if(!indicative&&a.lang==='grc'&&forms.some(r=>r.m.includes(' de indicativo ')))return;
   if(t.rows.some(r=>r.m==='uso adverbial'||features(r)&&!participle(r.m)))return;
   const fits=forms.filter(r=>r.m.includes(' de '+mood+' ')&&(!subject||
    r.m.endsWith(subject.replace(' ','ª pers. '))));
   if(fits.length!==1)return;
   const [row]=fits;
   if(forms.some(r=>r!==row&&r.m.includes('indicativo')&&!r.m.startsWith('futuro ')&&a.lang==='la'))return;
   return {kind,target:t,anchor:a,row,mood,spanOnly:indicative};
  }
  const who=subjects.get(t.word);
  if(who){
   if(subject)return;
   subject=who;
  }else if(!t.rows.length)return;
  else if(t.rows.every(r=>noun(r.c)&&r.m.startsWith('nominativo ')&&!r.m.includes(' o '))){
   const numbers=new Set(t.rows.map(r=>features(r)?.n));
   if(subject||numbers.size!==1||numbers.has(undefined))return;
   if(t.lang==='grc'&&numbers.has('plural')&&t.rows.some(r=>r.m.includes('neutro')))return;
   subject='3 '+[...numbers][0];
  }else if(!t.rows.every(r=>/^(acusativo|genitivo|dativo|ablativo) /u.test(r.m)&&!r.m.includes(' o ')))return;
 }
}
export function clauseReadings(tokens,text,prior,helpers,suggestions){
 // Only exact readings may establish a construction. Keep every
 // original candidate on the token and respect selections of variants.
 const exact=tokens.map(t=>{
  if(!t?.cands?.length)return t;
  // Only ignore a verbatim copy of the dictionary note, on this pass.
  // Never alter the candidate returned to the host or a token-level note.
  const cands=t.cands.map(c=>c?.note&&c.lexicalNote===c.note?{...c,note:''}:c);
  if(helpers.protectedToken({...t,cands}))return t;
  return {...t,cands:cands.some(c=>c?.exact===true)?cands.filter(c=>c?.exact!==false):cands};
 });
 const words=syntaxWords(exact,text,prior,helpers,w=>markers.has(w)||indicativeMarkers.has(w)||adverbs.has(w)||prefixes.has(w));
 const occupied=new Set(prior.map(h=>h.start)),options=new Map(),hits=[];
 const linked=(i,j)=>{
  const a=words[i],b=words[j];
  return a&&b&&a.lang===b.lang&&a.t.sent===b.t.sent&&/^[^\S\r\n]+$/u.test(text.slice(a.t.e,b.t.s));
 };
 function offer(option){
  if(!option)return;
  const i=option.target.index;
  options.set(i,options.has(i)?null:option);
 }
 for(const [i,p] of words.entries()){
  if(!p)continue;
  offer(subordinate(words,i,linked));
  if(!p.rows.some(r=>participle(r.m)))continue;
  for(const d of [-1,1]){
   for(let j=i+d;Math.abs(j-i)<=3&&linked(Math.min(j,j-d),Math.max(j,j-d));j+=d){
    const a=words[j];
    if(adverbs.has(a.word))continue;
    if(d===1&&j===i+1&&a.lang==='grc'&&prefixes.has(a.word)&&p.rows.some(r=>participle(r.m)&&r.m.includes('genitivo')))continue;
    offer(participialPair(p,a,words,text));
    break;
   }
  }
 }
 for(const option of options.values()){
  if(!option)continue;
  const {target,anchor,row,prefixStart,spanOnly,syncretic,...detail}=option,{t}=target;
  const start=prefixStart??Math.min(t.s,anchor.t.s),end=Math.max(t.e,anchor.t.e);
  const clause={...detail,label:labels[detail.kind],start,end,anchor:anchor.t.w,anchorStart:anchor.t.s,targetStart:t.s};
  suggestions?.push({...clause,...(syncretic?{ambiguousCase:true}:{}),text:text.slice(start,end),certified:false});
  if(spanOnly||syncretic||occupied.has(t.s)||t.sel?.morpho||target.rows.length<2)continue;
  hits.push({start:t.s,end:t.e,word:t.w,lid:row.c.lid,lemma:row.c.lemma,morpho:row.m,certified:false,
   evidence:{model:'clauses/1',clause,case:null,lemma:null}});
 }
 return hits;
}
