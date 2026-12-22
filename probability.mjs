import {counts} from './proiel-counts.mjs';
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
 grc:new Set('εἰς ἐς ἀνά ἀντί ἀπό ἐν ἐκ ἐξ πρό σύν'.split(' '))
};
// Restrict Greek lexical priors to grammatical words. Do not rank variant
// dictionary headwords for a noun or resolve enclitic/interrogative accent.
const grammatical=new Set('ὁ καί δέ γάρ μέν ἀπό ἐκ εἰς ἐν σύν οὐ μή ἀλλά ἐάν περί πρός διά'.split(' '));
export function predict(tokens,text,prior=[]){
 if(typeof text!=='string'||!Array.isArray(tokens))return [];
 const occupied=new Set(prior.map(h=>h.start)),out=[];
 for(let i=1;i<tokens.length;i++){
  const t=tokens[i],p=tokens[i-1];
  if(!t?.cands?.length||!p||occupied.has(t.s)||t.sent!==p.sent||t.sel?.morpho||
    protectedToken(t)||protectedToken(p)||!Number.isInteger(t.s)||!Number.isInteger(p.s)||
    !Number.isInteger(t.e)||!Number.isInteger(p.e)||p.s<0||t.e>text.length||
    p.w!==text.slice(p.s,p.e)||t.w!==text.slice(t.s,t.e)||!/^\s+$/u.test(text.slice(p.e,t.s)))continue;
  const lang=language(t.w);
  if(!lang||lang!==language(p.w))continue;
  const prev=norm(p.w,lang),lemma=index.get(lang+'l:'+prev+' '+norm(t.w,lang)),cas=index.get(lang+'c:'+prev);
  if(!lemma&&!cas)continue;
  const choices=t.cands.filter(c=>t.sel?.lid==null||t.sel.lid===c.lid);
  if(!choices.length||choices.some(c=>!c.lemma||c.lid==null||c.provisional||c.exact===false||c.language&&c.language!==lang))continue;
  const key=c=>norm(c.lemma,lang).replace(/\d+$/u,'');
  const multi=new Set(choices.map(key)).size>1;
  if(multi&&!lemma)continue;
  const eligible=multi?choices.filter(c=>key(c)===lemma.label):choices;
  if(eligible.length!==1)continue;
  const [c]=eligible;
  const morphos=[...new Set(c.morphos??[])].filter(Boolean);
  const cases=new Set(morphos.map(caseOf));
  if(multi&&lang==='grc'&&!grammatical.has(lemma.label))continue;
  const useCase=governors[lang].has(prev)&&cas&&cases.size>1&&!cases.has(undefined)&&cases.has(cas.label);
  if(!multi&&!useCase)continue;
  const compatible=useCase?morphos.filter(m=>caseOf(m)===cas.label):morphos;
  out.push({start:t.s,end:t.e,word:t.w,lid:c.lid,lemma:c.lemma,
   morpho:compatible.length===1?compatible[0]:'',certified:false,
   evidence:{model:'PROIEL/1',previous:p.w,lemma:multi?{...lemma}:null,case:useCase?{...cas}:null}});
 }
 return out;
}
