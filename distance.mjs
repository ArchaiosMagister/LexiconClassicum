// Local agreement across one to four intervening words. No inferred reading
// becomes evidence for another decision in this pass.
const pronouns=new Map(Object.entries({
 ego:'1 singular',tu:'2 singular',nos:'1 plural',uos:'2 plural',
 ἐγώ:'1 singular',σύ:'2 singular',ἡμεῖς:'1 plural',ὑμεῖς:'2 plural'
}));
const modals=new Set(('possum debeo soleo coepi incipio desino conor audeo uolo nolo malo cupio licet oportet '+
 'δύναμαι βούλομαι ἐθέλω θέλω μέλλω ἄρχομαι τολμάω δεῖ χρή ἐπιχειρέω').split(' '));
const reporting=new Set(('dico puto credo nego existimo arbitror scio audio uideo iubeo cogo sino ueto '+
 'λέγω φημί νομίζω οἴομαι ἡγέομαι κελεύω').split(' '));
const particles=new Set(('non nunc iam semper saepe etiam quidem enim autem tum tamen adhuc ita sic bene facile statim magnopere minime satis longe paene '+
 'οὐ οὐκ οὐχ μή δέ μέν γάρ δή γε ἤδη νῦν ἔτι ἀεί οὕτως οὕτω καλῶς μάλα πάνυ πολλάκις').split(' '));
const finite=m=>m.match(/ de (?:indicativo|subjuntivo|optativo) .+, ([123])ª pers\. (singular|plural)$/u);
const infinitive=m=>/^infinitivo de /u.test(m);
const inflected=m=>/^(?:nominativo|genitivo|dativo|acusativo|ablativo|vocativo)\b/u.test(m);
const noun=c=>c.pos==='n'||c.cat==='n';
const adj=c=>c.pos==='a'||c.cat==='a';
export function gender(c,m){
 const genders=m.match(/masculino|femenino|neutro/gu);
 if(genders)return genders.length===1?genders[0]:null;
 const g=c.gender??c.genus??c.im??c.indMorph??c.head;
 const key=g?.match?.(/(?:^|[ ,])([mfn])(?:\.|$)/u)?.[1]??g;
 return ({m:'masculino',f:'femenino',n:'neutro'})[key]||
  (['masculino','femenino','neutro'].includes(key)?key:null);
}
function number(m){return m.match(/\b(singular|plural)\b/u)?.[1]}
function subject(a){
 if(pronouns.has(a.word)){
  if(['nos','uos'].includes(a.word)&&!a.t.sel?.morpho?.startsWith('nominativo'))return;
  if(a.t.sel?.morpho&&!a.t.sel.morpho.startsWith('nominativo'))return;
  return pronouns.get(a.word);
 }
 if(!a.rows.length||!a.rows.every(({c,m})=>noun(c)&&/^(nominativo|vocativo)\b/u.test(m)&&
   !m.includes('acusativo')&&number(m)&&!(number(m)==='plural'&&gender(c,m)==='neutro')))return;
 if(a.rows.some(r=>r.m.startsWith('nominativo'))&&a.rows.every(r=>number(r.m)===number(a.rows[0].m)))
  return '3 '+number(a.rows[0].m);
}
const article=r=>r.lemma==='ὁ';
const modifier=r=>article(r)||adj(r.c);
const oblique=r=>/^(acusativo|dativo|genitivo|ablativo) /u.test(r.m)&&!r.m.includes(' o ');
const genitive=x=>x.rows.length&&x.rows.every(r=>r.m.startsWith('genitivo ')&&!r.m.includes(' o '));
const prep=new Map(Object.entries({
 ad:'acusativo',per:'acusativo',apud:'acusativo',post:'acusativo',ex:'ablativo',de:'ablativo',ab:'ablativo',
 ἐν:'dativo',σύν:'dativo',εἰς:'acusativo',ἐκ:'genitivo',ἀπό:'genitivo'
}));
function verbalBridge(words){
 for(let i=0;i<words.length;i++){
  const x=words[i];
  if(particles.has(x.word))continue;
  const cas=prep.get(x.word);
  if(cas){
   const next=words[++i];
   if(!next?.rows.length||!next.rows.every(r=>r.m.startsWith(cas+' ')&&oblique(r)))return false;
  }else if(!x.rows.length||!x.rows.every(oblique))return false;
 }
 return true;
}
function agree(anchor,target,bridge){
 // Never promote an adjective over a possible participle.
 if(anchor.rows.length!==1||[anchor,target].some(x=>x.rows.some(r=>r.m.startsWith('participio'))))return [];
 const matches=new Set();
 for(const a of anchor.rows){
  const {c,m}=a;
  if(!inflected(m)||m.includes(' o ')||!number(m)||!gender(c,m)||m.startsWith('vocativo'))continue;
  const cas=m.split(' ')[0];
  const compatible=r=>r.m.startsWith(cas+' ')&&!r.m.includes(' o ')&&
   number(r.m)===number(m)&&gender(r.c,r.m)===gender(c,m);
  for(const r of target.rows){
   if(article(a)&&anchor.index>target.index||article(r)&&target.index>anchor.index)continue;
   if(!(noun(c)&&modifier(r)||modifier(a)&&noun(r.c))||!compatible(r))continue;
   // Agreement alone cannot separate substantivized adjectives, names
   // and nouns when a second lemma supports the same feature bundle.
   if(target.rows.some(other=>other.c.lid!==r.c.lid&&inflected(other.m)&&
     other.m.includes(cas)&&number(other.m)===number(m)&&
     (other.m.includes(gender(c,m))||gender(other.c,other.m)===gender(c,m))))continue;
   if(cas==='genitivo'&&target.rows.some(o=>o.m.startsWith('acusativo')))continue;
   if(bridge.every(x=>particles.has(x.word)||genitive(x)||
    (article(a)||article(r))&&x.rows.length&&x.rows.every(v=>modifier(v))&&x.rows.some(compatible)))matches.add(r);
  }
 }
 return [...matches];
}
function propose(a,b,bridge){
 const candidates=[];
 function offer(kind,rows){
  if(rows.length===1)candidates.push({kind,...rows[0],anchor:a.t,index:a.index});
 }
 if(verbalBridge(a.t.s>b.t.s?bridge:[...bridge].reverse())){
  const who=subject(a);
  // A postposed noun can belong to another clause. Do not let an
  // infinitive or a capitalized name become a finite verb by agreement.
  if(who&&a.index<b.index&&!/^\p{Lu}/u.test(b.t.w)&&
     !b.rows.some(r=>infinitive(r.m)||r.m.startsWith('participio')))
   offer('subject',b.rows.filter(({m})=>finite(m)?.slice(1).join(' ')===who));
  // A preposed noun with only nominative and vocative alternatives
  // can be the subject of an unambiguous third-person form.
  if(b.t.s<a.t.s&&a.rows.length===1&&subject(b)?.startsWith('3 ')&&
    finite(a.rows[0].m)?.slice(1).join(' ')===subject(b)&&b.rows.every(r=>noun(r.c)))
   offer('nominative',b.rows.filter(r=>r.m.startsWith('nominativo')));
  const acc=bridge.filter(x=>x.rows.length&&x.rows.every(r=>r.m.startsWith('acusativo ')&&oblique(r)));
  const reported=acc.length===1&&bridge.every(x=>particles.has(x.word)||x===acc[0])&&
   acc[0].rows.every(r=>noun(r.c)||r.c.pos==='p')&&a.rows.length===1&&
   reporting.has(a.rows[0].lemma)&&finite(a.rows[0].m);
  if(reported||a.rows.length&&a.rows.every(({lemma,m})=>modals.has(lemma)&&finite(m)))
   offer(reported?'accusative-infinitive':'infinitive',b.rows.filter(r=>infinitive(r.m)));
 }
 offer('agreement',agree(a,b,bridge));
 return candidates;
}
export function syntaxWords(tokens,text,prior,{language,norm,protectedToken},lexicalCue){
 const used=new Map(prior.map(h=>[h.start,h]));
 return tokens.map((t,index)=>{
  if(!t||!Number.isInteger(t.s)||!Number.isInteger(t.e)||t.s<0||t.e<=t.s||t.e>text.length||
    text.slice(t.s,t.e)!==t.w||protectedToken(t))return;
  const lang=language(t.w);
  if(!lang)return;
  const existing=used.get(t.s);
  if(used.has(t.s)&&!existing?.morpho)return;
  const word=norm(t.w,lang);
  if(lexicalCue?.(word)&&!t.sel?.morpho&&!existing&&
     (!t.cands?.length||t.cands.some(c=>c?.lemma&&c.exact!==false&&!c.provisional&&
       (!c.language||c.language===lang)&&(t.sel?.lid==null||t.sel.lid===c.lid)&&norm(c.lemma,lang)===word)))
   return {t,index,lang,word,rows:[]};
  const rows=[];
  for(const c of t.cands??[]){
   if(typeof c?.lemma!=='string'||!c.lemma||c.lid==null||c.exact===false||c.provisional||c.language&&c.language!==lang||!Array.isArray(c.morphos)||!c.morphos.length)return;
   if([t.sel,existing].some(s=>s?.lid!=null&&c.lid!==s.lid))continue;
   for(const m of new Set(c.morphos)){
    if(typeof m!=='string'||!m)return;
    if([t.sel,existing].some(s=>s?.morpho&&s.morpho!==m))continue;
    rows.push({c,m,lemma:norm(c.lemma,lang)});
   }
  }
  if((existing||t.sel||t.cands?.length)&&!rows.length)return;
  return {t,index,lang,word:norm(t.w,lang),rows};
 });
}
export function distanceReadings(tokens,text,prior,helpers){
 const words=syntaxWords(tokens,text,prior,helpers);
 const used=new Map(prior.map(h=>[h.start,h]));
 const hits=[];
 for(const [i,b] of words.entries()){
  if(!b||b.rows.length<2||used.has(b.t.s)||b.t.sel?.morpho)continue;
  const options=[];
  for(const d of [-1,1]){
   const bridge=[];
   for(let j=i+d;Math.abs(j-i)<=5;j+=d){
    const a=words[j],prev=words[j-d];
    if(!a||a.lang!==b.lang||a.t.sent!==b.t.sent)break;
    const gap=d<0?text.slice(a.t.e,prev.t.s):text.slice(prev.t.e,a.t.s);
    if(!/^[^\S\r\n]+$/u.test(gap))break;
    if(bridge.length)options.push(...propose(a,b,bridge));
    bridge.push(a);
   }
  }
  if(options.length!==1)continue;
  if(['nominative','subject'].includes(options[0].kind)){
   const a=options[0].anchor;
   // An adjacent competing subject, coordination or vocative blocks inference.
   const k=options[0].kind==='subject'?i:options[0].index;
   if([words[k-1],words[k+1]].some(x=>x&&x.t!==b.t&&x.t!==a&&subject(x)))continue;
   const subjectIndex=options[0].kind==='subject'?options[0].index:i;
   if([words[subjectIndex-1],words[subjectIndex+1]].some(x=>x&&/^(et|aut|uel|o|καί|ἤ|ὦ)$/u.test(x.word)))continue;
  }
  const [{kind,c,m,anchor}]=options;
  hits.push({start:b.t.s,end:b.t.e,word:b.t.w,lid:c.lid,lemma:c.lemma,morpho:m,certified:false,
   evidence:{model:'syntax/1',case:null,lemma:null,syntax:{kind,anchor:anchor.w,start:anchor.s,end:anchor.e}}});
 }
 return hits;
}
