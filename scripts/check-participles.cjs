const fs=require('node:fs')
const read=p=>fs.readFileSync(__dirname+'/../../lector-'+p,'utf8')
const la=new (require('../../lector-latino/latin.js').LemCore)()
const [m,l,e,r]=['modeles.txt','lexique.txt','extra.json','regimen.txt'].map(f=>read('latino/data/'+f))
la.load(m,l,JSON.parse(e),r)
const gr=new (require('../../lector-griego/greek.js').GreekCore)(async u=>read('griego/'+u))
async function main(){
await gr.init()
const {predict,norm}=await import('../probability.mjs')
const {default:pairs}=await import('../participle-counts.mjs')
const keys=new Set(pairs.map(([lang,key])=>lang+key))
for(const lang of ['la','grc']){
 const latin=lang==='la',core=latin?la:gr
 const known=new Set()
 let evaluated=0,proposals=0,correct=0
 for(const file of fs.readdirSync('build/ud').filter(f=>f.startsWith(lang)&&f.endsWith('.conllu')).sort((a,b)=>Number(b.includes('train'))-Number(a.includes('train')))){
  for(const block of fs.readFileSync('build/ud/'+file,'utf8').trim().split(/\r?\n\r?\n/)){
   const rows=block.split('\n').filter(l=>/^\d+\t/.test(l)).map(l=>l.split('\t'))
   const signature=rows.map(r=>norm(r[1],lang)).join(' ')
   if(file.includes('train')){known.add(signature);continue}
   if(known.has(signature))continue
   for(let i=1;i<rows.length;i++){
    const words=rows.slice(i-1,i+1).map(r=>r[1])
    if(!keys.has(lang+words.map(w=>norm(w,lang)).join(' ')))continue
    evaluated++
    const tokens=[]
    let text=''
    for(const w of words){
     if(text)text+=' '
     const s=text.length
     text+=w
     const cands=(await core.analyse(w)).map(e=>({lemma:latin?e.gr:e.lemme,lid:e.lid,morphos:e.formes.map(x=>x.morpho)}))
     tokens.push({s,e:text.length,w,cands})
    }
    const hit=predict(tokens,text).find(h=>h.evidence.participle)
    if(!hit)continue
    proposals++
    const row=rows[latin?i-1:i],number=hit.morpho.includes('singular')?'Sing':'Plur'
    if(['VerbForm=Part','Case=Nom','Number='+number].every(f=>row[5].split('|').includes(f)))correct++
    else console.log('Revisar',file,text,row[5])
   }
  }
 }
 console.log(lang,{evaluated,proposals,correct})
}
}
main()
