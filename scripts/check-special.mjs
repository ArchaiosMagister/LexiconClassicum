import {readFileSync} from 'node:fs'
import {contextRules,rankSentence} from '../school-engine.mjs'
import {caseOf} from '../probability.mjs'
import {scoreCase} from '../special-cases.mjs'
import models from '../special-weights.mjs'
const [samples,dictionary]=process.argv.slice(2).map(p=>JSON.parse(readFileSync(p)))
for(const split of [...new Set(samples.map(r=>r.split))].filter(s=>s!=='train'))for(const target of ['Dat','Acc']){
 const stats={targets:0,passes:0,passesCorrect:0,issued:0,correct:0,baselineCorrect:0,baselineSilent:0}
 for(const row of samples){
  if(row.split!==split||row.target!==target)continue
  stats.targets++
  const words=row.context
  if(!scoreCase(models,words,row.index))continue
  stats.passes++
  stats.passesCorrect+=row.y
  let text=''
  const raw=words.map((w,i)=>{
   if(i)text+=' '
   const s=text.length
   text+=w
   if(!dictionary[w])throw Error('Missing '+w)
   return {i,w,s,e:text.length,sent:0,cands:dictionary[w]}
  })
  const pos=raw[row.index].s
  const fixed=contextRules.deterministicReadings(raw,text)
  const likely=contextRules.probabilisticReadings(raw,text,fixed)
  const h=likely.find(h=>h.start===pos&&h.evidence?.model==='LASLA/latin-cases-1')
  if(!h)continue
  stats.issued++
  stats.correct+=row.y
  // The new stage only appends hints, leaving the previous stages unchanged.
  const prior=[...fixed,...likely.filter(h=>h.evidence?.model!=='LASLA/latin-cases-1')]
  const old=rankSentence(raw,text,prior).find(h=>h.start===pos)||
    rankSentence(raw,text,prior,{profile:'full'}).find(h=>h.start===pos&&h.lid===raw[row.index].cands[0].lid)
  const baseline=old?.case||caseOf(old?.morpho)
  if(!baseline)stats.baselineSilent++
  if(baseline===row.cas)stats.baselineCorrect++
  if(process.env.DETAIL)console.log(row.id,row.cas,baseline,h.evidence.case.probability.toFixed(2),text)
 }
 console.log(split,target,JSON.stringify(stats))
}
