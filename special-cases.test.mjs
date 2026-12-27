import test from 'node:test'
import assert from 'node:assert/strict'
import {predict} from './probability.mjs'

function sample(text,word,lemma,forms){
 const tokens=Array.from(text.matchAll(/\p{L}+/gu),({0:w,index:s},i)=>({
  w,s,e:s+w.length,i,sent:0,cands:w===word?[{language:'la',lemma,morphos:forms,lid:7,pos:'n'}]:[]
 }))
 const target=tokens.find(t=>t.w===word)
 const run=(prior=[])=>predict(tokens,text,prior).find(h=>h.evidence?.model==='LASLA/latin-cases-1')
 return {target,run,tokens}
}
test('dativo predicativo y de finalidad frente al ablativo',()=>{
 for(const [text,w,lemma] of [
  ['Caesar sociis auxilio venit','auxilio','auxilium'],
  ['legionem castris praesidio reliquit','praesidio','praesidium'],
  ['id militibus impedimento erat','impedimento','impedimentum']
 ]){
  const {run}=sample(text,w,lemma,['ablativo singular','dativo singular'])
  const h=run()
  assert.equal(h.morpho,'dativo singular')
  assert.equal(h.certified,false)
  assert.ok(h.evidence.case.probability>=.8)
 }
})
test('extensión, distancia y duración',()=>{
 for(const [text,w,lemma] of [
  ['fossam pedes quindecim latam','pedes','pes'],
  ['aberat ea regio quinquaginta stadia ab aditu','stadia','stadium'],
  ['tres dies mansit','dies','dies'],
  ['septem noctes mansit','noctes','nox']
 ]){
  const {run}=sample(text,w,lemma,['nominativo plural','acusativo plural'])
  assert.equal(run()?.morpho,'acusativo plural',text)
 }
})
test('se abstiene ante correcciones, puntuación, casos imposibles y preposiciones',()=>{
 const forms=['ablativo singular','dativo singular']
 const {run,target}=sample('Caesar sociis auxilio venit','auxilio','auxilium',forms)
 assert.equal(run([{start:target.s}]),undefined)
 target.manual=true
 assert.equal(run(),undefined)
 for(const text of ['auxilio. Venit','Caesar sine auxilio venit']){
  assert.equal(sample(text,'auxilio','auxilium',forms).run(),undefined)
 }
 assert.equal(sample('Caesar sociis auxilio venit','auxilio','auxilium',['nominativo singular','ablativo singular']).run(),undefined)
 assert.equal(sample('centum milia nummum','milia','mille',['nominativo plural','acusativo plural']).run(),undefined)
})
