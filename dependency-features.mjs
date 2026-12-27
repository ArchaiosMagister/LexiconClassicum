import {gender} from './distance.mjs';

const functionWords=new Set(('is hic ille iste qui quis idem ipse omnis ullus nullus suus meus tuus noster uester unus alius alter multus totus quidam quicumque aliquis omnis solus ipse tantus talis quantus '+
 'αὐτός οὗτος ὅδε ἐκεῖνος πᾶς τις τίς ἄλλος πολύς ἕκαστος μόνος ἐμός σός ἡμέτερος ὑμέτερος εἷς οὐδείς μηδείς τοιοῦτος ἕτερος').split(' '));
const boundaries=new Set('et sed aut nec neque quod si nisi ut cum quia quam qui quae ubi dum postquam quoniam καί ἀλλά ἤ εἰ ὅτι ὅταν ἐάν ἵνα ὅς ἥ ὅ'.split(' '));
const particles=new Set('autem enim tamen iam etiam quidem non δέ μέν γάρ γε οὐ μή οὐκ δή'.split(' '));
const preps=new Set('ad per in ex de ab a inter ante post cum sine pro apud e εἰς ἐν ἐκ ἐξ ἐπί πρός ἀπό διά μετά κατά ὑπό ὑπέρ σύν'.split(' '));
const article=/^(ὁ|ἡ|τό|τοῦ|τῆς|τῷ|τῇ|τόν|τήν|οἱ|αἱ|τά|τῶν|τοῖς|ταῖς|τούς|τάς)$/u;
const protectedItem=x=>x&&(x.manual||x.teacherEdited||x.lexLocked||x.locked||x.preferred||x.confirmed||
 x.atlManualReading||x.eTrad||x.eHead||x.eNote||x.note);
const cases=/\b(nominativo|genitivo|dativo|acusativo|ablativo)\b/gu;
function describe(t,text){
 if(!t||t.cands!=null&&!Array.isArray(t.cands)||!Number.isInteger(t.s)||!Number.isInteger(t.e)||t.s<0||t.e<=t.s||t.e>text.length||
    text.slice(t.s,t.e)!==t.w||protectedItem(t)||protectedItem(t.sel)||
    t.cands?.some(c=>protectedItem(c)&&!(c.note&&c.note===c.lexicalNote&&!protectedItem({...c,note:''}))))return;
 const w=t.w.normalize('NFC').toLowerCase();
 const greek=/^\p{Script=Greek}[\p{Script=Greek}\p{M}]*$/u.test(w);
 if(!greek&&!/^\p{Script=Latin}[\p{Script=Latin}\p{M}]*$/u.test(w))return;
 const key=w.normalize('NFD').replace(greek?/\u0300/gu:/\p{M}/gu,greek?'\u0301':'').normalize('NFC');
 const x={t,greek,word:key,prep:preps.has(key),particle:particles.has(key),boundary:boundaries.has(key),
  article:greek&&article.test(key),upper:/^\p{Lu}/u.test(t.w),n:[],a:[],v:[],p:[],forms:0,lemmas:0};
 for(const c of t.cands??[]){
  if(c?.lid==null||typeof c.lemma!=='string'||!c.lemma||c.provisional||c.exact===false||!Array.isArray(c.morphos)||
     c.language&&c.language!==(greek?'grc':'la')||t.sel?.lid!=null&&c.lid!==t.sel.lid)continue;
  x.lemmas++;
  if(functionWords.has(c.lemma.toLowerCase().replace(/v/g,'u')))x.pronominal=true;
  if(c.proper||/^\p{Lu}/u.test(c.lemma))x.proper=true;
  if(c.pos==='p'||c.pos==='ap')x.pronominal=true;
  if(c.pos==='r')x.prep=true;
  const pos=c.pos||c.cat;
  for(const m of new Set(c.morphos)){
   if(typeof m!=='string'||t.sel?.morpho&&t.sel.morpho!==m)continue;
   x.forms++;
   const num=m.match(/\b(singular|plural)\b/u)?.[1];
   if(!num)continue;
   if(/ de (indicativo|subjuntivo|optativo|imperativo) /u.test(m)){
    x.finite=true;
    if(/3ª pers\./u.test(m))x.v.push({num});
    if(['sum','εἰμί'].includes(c.lemma))x.copula=true;
    continue;
   }
   if(m.includes('infinitivo'))x.inf=true;
   if(m.includes('pasivo'))x.passive=true;
   if(m.includes('plural'))x.plural=true;
   if(m.includes('acusativo'))x.acc=true;
   const role=m.startsWith('participio de ')?'p':pos==='n'?'n':pos==='a'&&!x.article?'a':'';
   if(!role)continue;
   const cs=m.match(cases)??[];
   for(const cas of cs){
    const g=gender(c,m);
    if(role==='n'&&!greek&&/[mfn]\. (?:y|o) [mfn]\./iu.test(c.im||''))continue;
    const genders=g?[g]:m.match(/masculino|femenino|neutro/gu)??[];
    x[role].push({num,cas,genders,combined:cs.length>1||genders.length>1});
    if(cas==='genitivo')x.gen=true;
    if(cas==='nominativo'&&role==='n')x.nom=true;
   }
  }
 }
 return x;
}
function matches(n,b,role){
 const out=new Set();
 let exact=false;
 for(const f of n.n)for(const g of b[role]){
  if(f.num!==g.num)continue;
  if(role==='v'){
   if(f.cas!=='nominativo'||n.greek&&f.num==='plural'&&f.genders.includes('neutro'))continue;
  }else if(f.cas!==g.cas||!f.genders.some(v=>g.genders.includes(v)))continue;
  out.add(f.cas);
  if(!f.combined&&!g.combined)exact=true;
 }
 return out.size?{cs:out,exact}:null;
}
const traits=x=>[x.upper,x.forms,x.lemmas,x.n.length,x.a.length,x.p.length,x.v.length,x.nom,x.gen,x.prep,
 x.article,x.boundary,x.finite,x.copula,x.particle,x.pronominal,x.proper,x.inf,x.passive,x.plural,x.acc].map(v=>Number(v||0));
export function pairs(tokens,text){
 if(!Array.isArray(tokens)||typeof text!=='string')return [];
 const words=tokens.map(t=>describe(t,text)),edges=[];
 const linked=(a,b)=>a&&b&&a.greek===b.greek&&a.t.sent===b.t.sent&&
  /^[^\S\r\n]+$/u.test(text.slice(a.t.e,b.t.s));
 const prev=i=>linked(words[i-1],words[i])?words[i-1]:null;
 const next=i=>linked(words[i],words[i+1])?words[i+1]:null;
 for(const [i,n] of words.entries()){
  if(!n?.n.length||n.article||n.boundary)continue;
  for(const step of [-1,1]){
   const middle=[];
   for(let j=i+step;Math.abs(j-i)<=10;j+=step){
    const b=step===1?next(j-1):prev(j+1);
    if(!b||b.boundary)break;
    for(const role of ['v','a','p']){
     if(!b[role].length)continue;
     const m=matches(n,b,role);
     if(!m)continue;
     const count=fn=>middle.filter(fn).length;
     const neighbor=x=>x?[x.article,x.prep,x.nom,x.gen,x.finite,x.n.length,x.boundary,x.particle]:[0,0,0,0,0,0,0,0];
     const features=[n.greek,role==='v',role==='a',role==='p',step,Math.abs(j-i),m.exact,m.cs.size,
      ...['nominativo','genitivo','dativo','acusativo','ablativo'].map(c=>m.cs.has(c)),
      ...traits(n),...traits(b),...neighbor(prev(i)),...neighbor(next(i)),...neighbor(prev(j)),...neighbor(next(j)),
      count(x=>x.finite),count(x=>x.n.length),count(x=>x.gen),count(x=>x.nom),count(x=>x.p.length),
      count(x=>x.a.length),count(x=>x.prep),count(x=>x.article),count(x=>x.particle),
      count(x=>!x.forms),count(x=>x.n.length&&matches(x,b,role)),!prev(i),!next(i),!prev(j),!next(j)];
     const first=Math.min(i,j),last=Math.max(i,j);
     features.push(prev(first)?.article,prev(first)?.prep,prev(first)?.finite,next(last)?.finite,
      prev(first)?.pronominal,count(x=>x.pronominal),count(x=>x.acc),count(x=>x.inf),
      count(x=>x.article||x.particle||x.gen)===middle.length,
      count(x=>x.finite||x.nom||x.p.length)===0,
      n.n.length===n.forms,b[role].length===b.forms,
      n.n.every(f=>m.cs.has(f.cas)),b[role].every(f=>m.cs.has(f.cas)),
      n.n.some(f=>f.genders.includes('neutro')),n.n.some(f=>f.genders.includes('femenino')));
     edges.push({i,j,role,features:features.map(v=>Number(v||0))});
    }
    middle.push(b);
   }
  }
 }
 const counts=new Map();
 for(const {i,j,role} of edges)for(const key of [role+'n'+i,role+j])counts.set(key,1+(counts.get(key)||0));
 for(const {i,j,role,features} of edges)features.push(counts.get(role+'n'+i),counts.get(role+j));
 return edges;
}
