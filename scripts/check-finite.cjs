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
const {default:patterns}=await import('../finite-counts.mjs')
const {predict:before}=await import('../build/pre-finite.mjs')
const split=process.argv[2]||'dev'
for(const lang of ['la','grc']){
 const latin=lang==='la',core=latin?la:gr,cache=new Map()
 const forms=new Set(patterns.filter(r=>r[0]===lang).map(r=>r[1].split(/[<>]/)[0]))
 const known=new Set(),stats={positions:0,prior:0,added:0,right:0,changed:0,loss:0}
 const counts=new Map()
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
    const t={w,s,e:text.length}
    if(forms.has(norm(w,lang))){
     stats.positions++
     if(!cache.has(w))cache.set(w,(await core.analyse(w)).map(e=>({lemma:latin?e.gr:e.lemme,lid:e.lid,morphos:e.formes.map(x=>x.morpho)})))
     t.cands=cache.get(w)
    }
    tokens.push(t)
   }
   const old=before(tokens,text),next=predict(tokens,text)
   stats.prior+=old.length
   if(JSON.stringify(old)!==JSON.stringify(next.filter(h=>!h.evidence.finite&&!h.evidence.syntax&&!h.evidence.clause)))throw Error('Cambio previo '+text)
   for(const h of next.filter(h=>h.evidence.finite)){
    const i=tokens.findIndex(t=>t.s===h.start),r=rows[i],a=h.evidence.finite
    const gold=label(r,lang),guess=[norm(h.lemma,lang),a.tense,a.mood,a.person,a.number].join('|')
    const first=tokens[i].cands[0]
    const initial=first.morphos[0]?.match(/^(\S+) de (\S+) .+, (\d)ª pers\. (\S+)$/u)
    const base=initial?[norm(first.lemma,lang),...initial.slice(1)].join('|'):''
    stats.added++
    counts.set(h.word,(counts.get(h.word)||0)+1)
    if(gold===guess){stats.right++;if(base!==gold)stats.changed++}
    else {if(gold&&base===gold)stats.loss++;console.log('Revisar',file,a.pattern,guess,gold)}
   }
  }
 }
 }
 console.log(lang,stats,[...counts].sort((a,b)=>b[1]-a[1]).slice(0,10))
}
}
main()
