// Propuestas sobre un análisis recién generado. No aplicar a lecturas guardadas.
// Solo se eligen combinaciones de lema y morfología ya propuestas por el lector.
export function infinitivosLatinos(tokens,text){
 const inf='infinitivo de presente activo';
 const norm=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/\d+$/u,'');
 const governors=new Set(['instituo','constituo','statuo','decerno','coepi','coepio','incipio','paro','conor','cupio','uolo','volo','possum','debeo','soleo']);
 const forms=c=>c?.morphos||[];
 const readings=t=>(t.cands||[]).filter(c=>t.sel?.lid==null||t.sel.lid===c.lid);
 const finite=m=>/ de (indicativo|subjuntivo|imperativo) /u.test(m);
 const result=tokens.slice();
 for(let g=1;g<tokens.length;g++){
  const gov=tokens[g],heads=readings(gov);
  if(heads.length!==1||!governors.has(norm(heads[0].lemma))||
     !forms(heads[0]).some(m=>finite(m)&&/3ª pers\./u.test(m)))continue;
  const chain=[];
  let object=false,link=false;
  for(let i=g-1;i>=0&&g-i<=32;i--){
   const t=tokens[i],right=tokens[i+1],word=norm(t.w);
   if(t.sent!==gov.sent||!/^\s+$/u.test(text.slice(t.e,right.s))||
      !/^[a-z]+$/u.test(word)||/^(tu|vos|te|tibi|si|ut|ne|cum|quod|sed|autem|tamen|qui|quae|ubi|dum)$/u.test(word))break;
   const cs=readings(t),options=cs.filter(c=>forms(c).includes(inf));
   if(!cs.length||t.locked||t.teacherEdited)break;
   if(options.length){
    if(chain.length&&(!object||!link)||options.length!==1||!chain.length&&i!==g-1)break;
    const c=options[0];
    if(forms(c).some(m=>finite(m)&&!m.includes('2ª pers. singular')))break;
    chain.push({i,c});
    object=false;link=false;
   }else{
    if(!chain.length||cs.every(c=>forms(c).some(finite)))break;
    if(/^(et|ac|atque)$/u.test(word)||/que$/u.test(word)&&!['itaque','quoque','neque','atque','ubique','quisque'].includes(word))link=true;
    if(cs.some(c=>forms(c).some(m=>/^acusativo\b/u.test(m))))object=true;
   }
   if(!object)continue;
   for(const {i:index,c} of chain){
    const original=tokens[index];
    result[index]={...original,sel:{...original.sel,lid:c.lid,morpho:inf},
     infinitiveEvidence:{governor:gov.w,start:gov.s,coordinated:chain.length>1,certified:false}};
   }
  }
 }
 return result;
}

// El verbo regente también puede preceder a su complemento. En este orden
// exigimos un acusativo y no atravesamos preposiciones ni otros verbos.
export function infinitivosPosteriores(tokens,text){
 const out=tokens.slice(),inf='infinitivo de presente activo';
 const norm=w=>String(w||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
 const forms=c=>c?.morphos||[];
 const visible=t=>(t.cands||[]).filter(c=>t.sel?.lid==null||t.sel.lid===c.lid);
 for(let g=0;g<tokens.length-2;g++){
  const gov=tokens[g],heads=visible(gov);
  if(heads.length!==1||!['instituo','constituo','statuo','decerno','coepio','coepi','incipio','paro','conor','cupio','uolo','volo','possum','debeo','soleo'].includes(norm(heads[0].lemma))||
    !forms(heads[0]).some(m=>/de (?:indicativo|subjuntivo).*3ª pers\./u.test(m)))continue;
  let acc=false;
  for(let i=g+1;i<Math.min(g+9,tokens.length);i++){
   const t=tokens[i],cs=visible(t);
   if(t.locked||t.teacherEdited||t.sent!==gov.sent||!/^\s+$/u.test(text.slice(tokens[i-1].e,t.s))||!cs.length||
     /^(tu|vos|te|tibi|cum|ab?|ex?|de|ad|in|per|post|ante|propter|apud|si|ut|ne|quod|et|aut|qui|quae|sed)$/u.test(norm(t.w)))break;
   const opts=cs.filter(c=>forms(c).includes(inf));
   if(opts.length){
    if(acc&&opts.length===1&&!out[i].infinitiveEvidence)
     out[i]={...t,sel:{...t.sel,lid:opts[0].lid,morpho:inf},
       infinitiveEvidence:{governor:gov.w,start:gov.s,coordinated:false,certified:false}};
    break;
   }
   if(cs.every(c=>forms(c).some(m=>/ de (?:indicativo|subjuntivo|imperativo) /u.test(m))))break;
   if(cs.some(c=>forms(c).some(m=>m.startsWith('acusativo '))))acc=true;
  }
 }
 return out;
}

// Concordancia inmediata y régimen inequívoco. Nunca fabricar una lectura
// más precisa que la de Eulexis ni eliminar interpretaciones alternativas.
export function contextoGriego(tokens,text){
 const out=tokens.slice();
 const greek=w=>w.toLowerCase().normalize('NFD').replace(/\u0300/gu,'\u0301').normalize('NFC');
 const regimen=new Map([['ἐν','dativo'],['σύν','dativo'],['εἰς','acusativo'],['ἐκ','genitivo'],['ἐξ','genitivo'],['ἀπό','genitivo'],['ἄνευ','genitivo']]);
 const cases=new Map([['τόν','acusativo'],['τήν','acusativo'],['τούς','acusativo'],['τάς','acusativo'],['τοῦ','genitivo'],['τῆς','genitivo'],['τῶν','genitivo'],['τῷ','dativo'],['τῇ','dativo'],['τοῖς','dativo'],['ταῖς','dativo'],['ὁ','nominativo'],['ἡ','nominativo'],['οἱ','nominativo'],['αἱ','nominativo']]);
 for(let i=1;i<tokens.length;i++){
  const prev=tokens[i-1],t=tokens[i],w=greek(prev.w);
  if(prev.sent!==t.sent||!/^\s+$/u.test(text.slice(prev.e,t.s))||t.teacherEdited||t.locked)continue;
  const article=prev.cands?.find(c=>c.lid===prev.sel?.lid&&c.lemma==='ὁ');
  const cas=article?cases.get(w):regimen.get(w);
  if(!cas)continue;
  const tags=article?.morphos.filter(m=>m.includes(cas))||[];
  const fits=m=>m.includes(cas)&&(!article||tags.some(a=>['singular','plural','dual'].some(n=>a.includes(n)&&m.includes(n))&&
    ['masculino','femenino','neutro'].some(g=>a.includes(g)&&m.includes(g))));
  let pairs=(t.cands||[]).flatMap(c=>c.morphos.filter(fits).map(m=>({c,m})));
  if(t.sel&&pairs.some(p=>p.c.lid===t.sel.lid))pairs=pairs.filter(p=>p.c.lid===t.sel.lid);
  if(pairs.length!==1||t.sel&&pairs[0].c.lid!==t.sel.lid)continue;
  const {c,m}=pairs[0];
  if(t.sel?.morpho===m||c.proper&&/^\p{Ll}/u.test(t.w))continue;
  out[i]={...t,sel:{...t.sel,lid:c.lid,morpho:m},caseEvidence:{governor:prev.w,case:cas,certified:false}};
 }
 return out;
}
