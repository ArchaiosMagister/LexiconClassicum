const fs=require('node:fs')
const read=p=>fs.readFileSync(__dirname+'/../../lector-'+p,'utf8')
const la=new (require('../../lector-latino/latin.js').LemCore)()
const [m,l,e,r]=['modeles.txt','lexique.txt','extra.json','regimen.txt'].map(f=>read('latino/data/'+f))
la.load(m,l,JSON.parse(e),r)
const gr=new (require('../../lector-griego/greek.js').GreekCore)(async u=>read('griego/'+u))
async function main(){
await gr.init()
const {predict:old}=await import('../build/baseline-prob.mjs'),{predict,caseOf,norm}=await import('../probability.mjs')
const known=new Set()
function blocks(f){
 return fs.readFileSync('build/ud/'+f,'utf8').trim().split(/\r?\n\r?\n/).map(block=>
  block.split('\n').filter(l=>/^\d+\t/.test(l)).map(l=>l.split('\t')))
}
const signature=(sentence,lang)=>sentence.map(row=>norm(row[1],lang)).join(' ')
for(const lang of ['la','grc'])for(const bank of ['PROIEL','Perseus']){
 for(const sentence of blocks(lang+bank+'-train.conllu'))known.add(signature(sentence,lang))
}
for(const f of fs.readdirSync('build/ud').filter(f=>/-(dev|test)\.conllu$/.test(f))){
 const latin=f.startsWith('la'),core=latin?la:gr
 let n=0,more=0,right=0,wrong=0,gain=0,lost=0,base=0
 for(const sentence of blocks(f)){
 if(known.has(signature(sentence,latin?'la':'grc')))continue
 for(let i=1;i<sentence.length;i++){
 const [,w,l,pos,,features]=sentence[i]
 const cas=features.match(/Case=(\w+)/)?.[1]
 if(!cas)continue
 n++
 const conv=a=>a.map(e=>({lemma:latin?e.gr:e.lemme,lid:e.lid,morphos:e.formes.map(x=>x.morpho)}))
 let text=''
 const t=sentence.slice(Math.max(0,i-2),i+1).map(([,w])=>{if(text)text+=' ';let s=text.length;text+=w;return {w,s,e:text.length}})
 const target=t.at(-1)
 target.cands=conv(await core.analyse(w))
 const a=old(t,text),b=predict(t,text).filter(h=>!h.evidence.finite&&!h.evidence.syntax&&!h.evidence.clause)
 base+=a.length
 if(JSON.stringify(a)!==JSON.stringify(b)){
 if(a.length)throw Error(text)
 more++
 const first=caseOf(target.cands[0].morphos[0])
 if(b[0].evidence.case.label===cas){right++;if(first!==cas)gain++}else {wrong++;if(first===cas)lost++}
 if(process.env.VERBOSE)console.log(b[0].evidence.case.label===cas?'OK':'BAD',text,cas,b[0].evidence.case.label,b[0].morpho)
 }}}
 console.log(f,JSON.stringify({n,base,more,right,wrong,gain,lost}))
}}
main()
