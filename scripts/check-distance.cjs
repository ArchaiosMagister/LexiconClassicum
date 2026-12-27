const fs=require('node:fs')
const read=p=>fs.readFileSync(__dirname+'/../../lector-'+p,'utf8')
const la=new (require('../../lector-latino/latin.js').LemCore)()
const [m,l,e,r]=['modeles.txt','lexique.txt','extra.json','regimen.txt'].map(f=>read('latino/data/'+f))
la.load(m,l,JSON.parse(e),r)
const gr=new (require('../../lector-griego/greek.js').GreekCore)(async u=>read('griego/'+u))
async function main(){
await gr.init()
const {predict,norm}=await import('../probability.mjs')
const {corpus,label}=await import('./fit-finite.mjs')
const clauses=process.argv.includes('--clauses')
const {predict:before}=await import(clauses?'../build/pre-clause.mjs':'../build/pre-distance.mjs')
const {deterministicReadings}=await import('../school-context.mjs')
const dict=JSON.parse(require('node:zlib').gunzipSync(Buffer.from(JSON.parse(fs.readFileSync('build/site2/build/reference/grc-lector.json')),'base64'))).dict
const split=process.argv[2]||'dev'
function match(r,lemma,m,lang,kind){
 const f=Object.fromEntries(r[5].split('|').map(v=>v.split('=')))
 if(norm(r[2],lang)!==norm(lemma,lang))return false
 if(kind==='participle'){
  const cs={Nom:'nominativo',Acc:'acusativo',Gen:'genitivo',Dat:'dativo',Abl:'ablativo'}
  const g={Masc:'masculino',Fem:'femenino',Neut:'neutro'}
  return f.VerbForm==='Part'&&m.startsWith('participio')&&m.includes(cs[f.Case])&&
   m.includes(g[f.Gender])&&m.includes({Sing:'singular',Plur:'plural'}[f.Number])
 }
 if(kind.endsWith('infinitive'))return f.VerbForm==='Inf'&&m.startsWith('infinitivo')
 if(kind==='subject'){
  const parts=m.match(/^(\S+) de (\S+) .+, (\d)ª pers\. (\S+)$/u)
  return !!parts&&label(r,lang)===[norm(lemma,lang),...parts.slice(1)].join('|')
 }
 const gender={Masc:'masculino',Fem:'femenino',Neut:'neutro'}[f.Gender]
 return m.startsWith(({Nom:'nominativo',Acc:'acusativo',Dat:'dativo',Abl:'ablativo',Gen:'genitivo'})[f.Case])&&
 m.includes(({Sing:'singular',Plur:'plural'})[f.Number])&&(!gender||!/(masculino|femenino|neutro)/.test(m)||m.includes(gender))
}
// These are attachment checks, not a reconstruction of the entire parse.
// UD can attach the marker to the predicate instead of its auxiliary.
function attachment(span,anchor,target){
 const [id,,,,,features,parent,relation]=target
 const aRel=anchor[7].split(':')[0],tRel=relation.split(':')[0]
 if(span.mood){
  if(!features.includes('Mood='+(span.mood==='indicativo'?'Ind':'Sub')))return false
  return aRel==='mark'&&(anchor[6]===id||(['aux','cop'].includes(tRel)&&anchor[6]===parent))
 }
 if(!features.includes('VerbForm=Part'))return false
 const subject=anchor[6]===id&&aRel==='nsubj'
 if(span.kind.endsWith('absolute'))return subject&&tRel==='advcl'
 return subject||parent===anchor[0]&&['acl','amod'].includes(tRel)
}
for(const lang of ['la','grc']){
 const latin=lang==='la',core=latin?la:gr,cache=new Map(),known=new Set()
 const stats={positions:0,prior:0},spans={}
 for(const type of ['train',...(split==='test'?['dev']:[]),split]){
 for(const file of fs.readdirSync('build/ud').filter(f=>f.startsWith(lang)&&f.endsWith('-'+type+'.conllu'))){
  for(const rows of corpus(file)){
   const sig=rows.map(r=>norm(r[1],lang)).join(' ')
   if(known.has(sig))continue
   known.add(sig)
   if(type!==split)continue
   let text=''
   const tokens=[]
   for(const row of rows){
    const w=row[1]
    if(text)text+=' '
    const s=text.length
    text+=w
    if(!cache.has(w))cache.set(w,(await core.analyse(w)).map(e=>({lemma:latin?e.gr:e.lemme,lid:e.lid,exact:e.exact,
     pos:latin?e.formes[0]?.t?.[0]:dict[e.lid]?.[5],im:e.indMorph,morphos:e.formes.map(x=>x.morpho)})))
    tokens.push({s,e:text.length,w,cands:cache.get(w)})
   }
   stats.positions+=tokens.length
   const prior=deterministicReadings(tokens,text)
   const suggestions=[]
   const old=before(tokens,text,prior),next=predict(tokens,text,prior,suggestions)
   for(const span of suggestions){
    const group=span.mood?'subordinate':span.kind
    const count=spans[group]??={total:0,attached:0,shared:0}
    count.total++
    const anchor=rows[tokens.findIndex(t=>t.s===span.anchorStart)]
    const target=rows[tokens.findIndex(t=>t.s===span.targetStart)]
    if(attachment(span,anchor,target))count.attached++
    else if(group==='participle-agreement'&&anchor[6]===target[6]&&anchor[6]!=='0'&&target[5].includes('VerbForm=Part'))count.shared++
    else if(process.env.VERBOSE)console.log('CHECK',span.kind,span.text,anchor[7],target[7])
   }
   const added=h=>clauses?h.evidence.clause:h.evidence.syntax
   stats.prior+=old.length+prior.length
   if(JSON.stringify(old)!==JSON.stringify(next.filter(h=>!added(h)&&!h.evidence.clause)))throw Error('Cambio previo '+text)
   for(const h of next.filter(added)){
    const i=tokens.findIndex(t=>t.s===h.start),r=rows[i],a=added(h),first=tokens[i].cands[0]
    const kind=clauses?(a.mood?'subject':'participle'):a.kind
    const right=match(r,h.lemma,h.morpho,lang,kind)
    const base=match(r,first.lemma,first.morphos[0],lang,kind)
    const st=stats[a.kind]??={added:0,right:0,gain:0,loss:0}
    st.added++
    if(right){st.right++;if(!base)st.gain++}else if(base){st.loss++;console.log('LOSS',h.word,first.lemma,first.morphos[0])}
    if(!right||process.env.VERBOSE)console.log(right?'OK':'BAD',a.kind,text.slice(Math.min(a.start,h.start),Math.max(a.end,h.end)),h.lemma,h.morpho,r[2],r[5])
   }
  }
 }
 }
 console.log(lang,JSON.stringify(stats),clauses?JSON.stringify(spans):"")
}
}
main()
