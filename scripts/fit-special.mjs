// Run from the project root. CIRCSE / LASLA / LiLa, CC BY-NC-SA 4.0.
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {normalizeLatin,family,features,estimate} from '../special-cases.mjs'
const dir=process.argv[2]||'build/lasla'
const ovid=process.argv.includes('--ovid')
const blind=ovid||process.argv.includes('--blind')
const files=readFileSync(ovid?'scripts/lasla-ovid.txt':blind?'scripts/lasla-blind.txt':'scripts/lasla-files.txt','utf8').trim().split('\n')
const data=[],stats={},seen=new Set()
for(const file of files){
 const split=ovid?'ovid':blind?'blind':/^(Curtius|Tacitus|PseudoCaesar|Sallustius)/.test(file)?'test':file.startsWith('Plinius')?'dev':'train'
 const count=stats[split]??={files:0,sentences:0,words:0}
 count.files++
 const raw=readFileSync(join(dir,file),'utf8')
 if(!raw.startsWith('# global.columns'))throw Error(file)
 for(const block of raw.trim().split(/\r?\n\r?\n/u)){
  const rows=block.split('\n').filter(l=>/^\d+\t/u.test(l)).map(l=>l.split('\t'))
  const words=rows.map(r=>normalizeLatin(r[1]))
  const signature=words.join(' ')
  if(!words.length||seen.has(signature))continue
  seen.add(signature)
  count.sentences++
  count.words+=words.length
  for(let i=0;i<rows.length;i++){
   const target=family(words[i]),cas=rows[i][5].match(/\bCase=(\w+)(?:\||$)/)?.[1]
   if(!target||!cas)continue
   const unit=/^(passus|pedes|milia|millia)$/.test(words[i])
   if(!unit&&rows[i][3]!=='NOUN')continue
   data.push({split,target,y:Number(target===cas&&['NOUN','NUM'].includes(rows[i][3])),cas,word:words[i],keys:features(words,i),
    context:words.slice(Math.max(0,i-5),i+6),index:Math.min(i,5),id:rows[i][11]})
  }
 }
}
console.log(stats)
function fit(train){
 const counts=new Map()
 for(const r of train)for(const k of r.keys)counts.set(k,(counts.get(k)||0)+1)
 const weights=Object.fromEntries([...counts].filter(([,n])=>n>=5).map(([k])=>[k,0]))
 const keys=Object.keys(weights)
 const model={weights,bias:0,n:train.length}
 // Full-batch binary logistic regression, L2 penalty, unpenalized intercept.
 const examples=train.map(r=>({...r,keys:r.keys.filter(k=>Object.hasOwn(weights,k))}))
 const rate=3/(train.length*Math.max(...examples.map(r=>r.keys.length+1))+8)
 for(let epoch=0;epoch<1300;epoch++){
  let b=0
  const grad=Object.fromEntries(keys.map(k=>[k,-2*weights[k]]))
  for(const r of examples){
   const err=r.y-estimate(model,r.keys)
   b+=err
   for(const k of r.keys)grad[k]+=err
  }
  model.bias+=rate*b
  for(const k of keys)weights[k]+=rate*grad[k]
 }
 return JSON.parse(JSON.stringify(model,(_,v)=>typeof v==='number'?+v.toFixed(6):v))
}
const models=blind?(await import('../special-weights.mjs')).default:{}
for(const target of ['Dat','Acc']){
 const subset=data.filter(r=>r.target===target)
 const model=blind?models[target]:models[target]=fit(subset.filter(r=>r.split==='train'))
 for(const split of ovid?['ovid']:blind?['blind']:['train','dev','test']){
  const rows=subset.filter(r=>r.split===split)
  const strong=rows.filter(r=>estimate(model,r.keys)>=.9)
  console.log(target,split,rows.length,'positive',rows.filter(r=>r.y).length,'>=.90',strong.length,'correct',strong.filter(r=>r.y).length)
 }
}
if(!blind)writeFileSync('special-weights.mjs','// CIRCSE / LASLA / LiLa, CC BY-NC-SA 4.0. See docs/casos-especiales.md\nexport default '+JSON.stringify(models)+'\n')
if(process.argv[3])writeFileSync(process.argv[3],JSON.stringify(data.map(r=>({...r,p:estimate(models[r.target],r.keys)}))))
