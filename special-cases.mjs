// Latin final/predicative dative and accusative of measure or duration.
// Features use surface forms only. LASLA supplies case, not semantic roles.
const list=s=>new Set(s.split(' '))
const purposes=list('auxilio subsidio praesidio usui saluti curae impedimento odio honori gloriae laudi dedecori probro pudori commodo incommodo detrimento periculo exemplo documento solacio solatio adiumento munimento exitio praedae dono oneri ornamento timori terrori gaudio dolori uoluptati crimini uitio quaestui bono malo damno fructui emolumento spei praemio')
const spatial=list('passus pedes milia millia mille stadium stadia gradus cubita passum pedem')
const duration=list('dies diem noctes noctem horas menses annos annum tempus tempora spatium spatia aetatem biennium triennium quadriennium quinquennium decennium biduum triduum quadriduum')
const copula=list('sum es est sumus estis sunt eram eras erat eramus eratis erant ero eris erit erimus eritis erunt sim sis sit simus sitis sint essem esses esset essemus essetis essent esse fore foret forent fui fuisti fuit fuimus fuistis fuerunt fuere fuerat fuerant fuerit fuerint fuisse')
const recipients=list('mihi tibi sibi nobis uobis ei eis iis illi illis huic his cui quibus suis nostris uestris ipsi ipsis omnibus alicui nemini')
const preps=list('a ab abs e ex de cum sine pro prae sub in ad per post ante inter propter contra intra extra apud ob trans')
const quantifiers=list('duo duas duos tria tres tris quattuor quatuor quinque sex septem octo nouem decem undecim duodecim tredecim quattuordecim quindecim sedecim septendecim duodeuiginti undeuiginti binos ternos quaternos quinos senos uiginti triginta quadraginta quinquaginta sexaginta septuaginta octoginta nonaginta centum mille milia millia multos multas multa plures paucos paucas pauca tot quot totidem complures aliquot omnes omnia omnem totum totam singulos singulas circiter fere amplius minus plus passuum pedum')
export const normalizeLatin=w=>w.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('æ','ae').replaceAll('œ','oe').replaceAll('v','u').replaceAll('j','i')
export function family(w){
 return purposes.has(w)?'Dat':spatial.has(w)||duration.has(w)?'Acc':null
}
function cue(w){
 if(copula.has(w))return 'sum'
 if(recipients.has(w))return 'recipient'
 if(quantifiers.has(w)||/^(?:[0-9]+|[ixulcdm]+|\w+(?:ginta|centos|centa|entos|enta))$/u.test(w))return 'quantity'
 if(preps.has(w))return 'prep'
 if(/^(?:uen|mitt|mis[si]|relinqu|reliq|duc|proficisc|subuen|curr|accurr|arcess|tribu|deder|datur)/u.test(w))return 'transfer'
 if(/^(?:long|lat|alt|profund|dist|patet|pateb|aber|abest|absunt|foss|mur|uall|agger|iter|itiner|castr|mili|passu|pedu|magnitud|longitud|latitud)/u.test(w))return 'distance'
 if(/^(?:dur|man[es]|mans|morat|commorat|uix|uiu|regn|tenu|consump|perman|exspect|obsed|pugn|contin[eu]|perpetu)/u.test(w))return 'duration'
 return ''
}
export function features(words,i){
 const w=words[i],f=new Set(['form='+w,spatial.has(w)?'space':duration.has(w)?'time':'purpose'])
 for(let j=Math.max(0,i-5);j<=Math.min(words.length-1,i+5);j++){
  if(j===i)continue
  const d=j-i,v=words[j],kind=cue(v)
  if(kind){
   f.add(kind)
   f.add((d<0?'left:':'right:')+kind)
   if(Math.abs(d)<=2)f.add('near:'+kind)
   if(Math.abs(d)===1)f.add(d+':'+kind)
  }
  if(Math.abs(d)<=2){
   f.add(d+'='+v)
   f.add(d+'~'+v.slice(-2))
  }
 }
 if(spatial.has(w)&&f.has('near:quantity'))f.add('measured')
 if(f.has('quantity')&&(f.has('duration')||f.has('distance')))f.add('extent')
 if(f.has('recipient')&&f.has('sum'))f.add('double')
 return [...f]
}
export function estimate(model,keys){
 let z=model.bias
 for(const k of keys)z+=model.weights[k]??0
 return 1/(1+Math.exp(-z))
}

export function scoreCase(models,words,i){
 const label=family(words[i])
 if(!label||preps.has(words[i-1]))return
 const keys=features(words,i)
 if(duration.has(words[i])&&!keys.includes('near:quantity')&&!keys.includes('near:duration'))return
 if(spatial.has(words[i])&&!keys.includes('near:quantity'))return
 // Thousands of men or coins are not evidence of distance.
 if(/^(milia|millia)$/.test(words[i])&&!words.some(w=>/^(passuum|pedum|stadiorum|passus|pedes|stadia)$/.test(w)))return
 const cues=label==='Dat'?['sum','transfer']:['quantity','distance','duration']
 if(!cues.some(k=>keys.includes(k)))return
 const probability=estimate(models[label],keys)
 if(probability<(label==='Dat'?.80:.84))return
 return {label,probability,trainingSize:models[label].n}
}

export function specialReadings(tokens,text,taken,models,{caseOf,protectedToken}){
 const result=[]
 const words=tokens.map(t=>normalizeLatin(t.w||''))
 for(let i=0;i<tokens.length;i++){
  const t=tokens[i]
  if(!family(words[i])||taken.has(t.s)||t.sel?.morpho||protectedToken(t)||!t.cands?.length)continue
  if(!Number.isInteger(t.s)||!Number.isInteger(t.e)||text.slice(t.s,t.e)!==t.w)continue
  const allowed=t.cands.filter(c=>t.sel?.lid==null||t.sel.lid===c.lid)
  const unit=({pedes:'pes',passus:'passus',milia:'mille',millia:'mille'})[words[i]]
  const nouns=allowed.filter(c=>(c.pos==='n'||unit==='mille'&&c.pos==='m')&&c.lid!=null&&
   !c.provisional&&c.exact!==false&&(!unit||normalizeLatin(c.lemma||'')===unit))
  if(nouns.length!==1||(!unit&&allowed[0]!==nouns[0]))continue
  const c=nouns[0],forms=c.morphos??[]
  if(new Set(forms.map(caseOf).filter(Boolean)).size<2)continue
  const adjacent=(a,b)=>a.sent===b.sent&&!protectedToken(a)&&!protectedToken(b)&&
    text.slice(a.s,a.e)===a.w&&text.slice(b.s,b.e)===b.w&&/^\s+$/u.test(text.slice(a.e,b.s))
  let left=i,right=i
  while(left>0&&i-left<5&&adjacent(tokens[left-1],tokens[left]))left--
  while(right+1<tokens.length&&right-i<5&&adjacent(tokens[right],tokens[right+1]))right++
  const window=words.slice(left,right+1)
  if(unit&&!features(window,i-left).includes('near:quantity'))continue
  const evidence=scoreCase(models,window,i-left)
  if(!evidence)continue
  const valid=forms.filter(m=>caseOf(m)===evidence.label)
  if(!valid.length)continue
  result.push({start:t.s,end:t.e,word:t.w,lid:c.lid,lemma:c.lemma,
   morpho:valid.length===1?valid[0]:'',certified:false,
   evidence:{model:'LASLA/latin-cases-1',lemma:null,case:evidence}})
 }
 return result
}
