const fs=require('node:fs'),zlib=require('node:zlib')
const dir='build/deps/'
const mode=process.argv[2]
const language=process.argv[3]
function* sentences(path){
 for(const block of fs.readFileSync(path,'utf8').trim().split(/\r?\n\r?\n/)){
  const rows=block.split('\n').filter(l=>/^\d+\t/.test(l)).map(l=>l.split('\t'))
  if(rows.length)yield rows
 }
}
function signature(rows){
 return rows.map(r=>r[1]).join(' ').normalize('NFD').toLowerCase().replace(/\p{M}/gu,'').replace(/v/g,'u').replace(/j/g,'i').replace(/[^\p{L}]+/gu,' ').trim()
}
const files=folder=>fs.readdirSync(folder).filter(f=>f.endsWith('.conllu')).sort().map(f=>folder+'/'+f)
function reserve(target){
 const fresh=!!target
 const known=new Set(),chunks=new Set()
 const exclude=rows=>{
  const sig=signature(rows)
  known.add(sig)
  const w=sig.split(' ')
  for(let i=0;i+8<=w.length;i++)chunks.add(w.slice(i,i+8).join(' '))
 }
 for(const f of [...files('build/ud'),...files('build/blind/old'),...(fresh?files('build/blind'):[])])for(const rows of sentences(f))exclude(rows)
 if(target==='la_llct')for(const rows of sentences('build/fresh/la_ittb-ud-train.conllu'))exclude(rows)
 for(const name of fresh?[target]:['la_circse','la_udante','grc_ptnk']){
  const out=fs.openSync(dir+name+'.jsonl','w')
  let kept=0,duplicates=0,short=0,overlap=0,tokens=0
  const sources=files(fresh?'build/fresh':'build/blind').filter(f=>f.includes('/'+name+'-'))
  if(sources.length!==(fresh?1:3))throw Error('Missing splits '+name)
  for(const f of sources)for(const rows of sentences(f)){
   const sig=signature(rows),w=sig.split(' ')
   if(w.length<3){short++;continue}
   if(known.has(sig)){duplicates++;continue}
   if(w.some((_,i)=>i+8<=w.length&&chunks.has(w.slice(i,i+8).join(' ')))){overlap++;continue}
   known.add(sig)
   kept++;tokens+=rows.length
   fs.writeSync(out,JSON.stringify(rows)+'\n')
  }
  fs.closeSync(out)
  console.log(name,{kept,tokens,short,duplicates,overlap})
 }
}
async function cache(){
 const latin=language==='la',read=p=>fs.readFileSync(__dirname+'/../../lector-'+p,'utf8')
 let core,dict
 if(latin){
  core=new (require('../../lector-latino/latin.js').LemCore)()
  const [m,l,e,r]=['modeles.txt','lexique.txt','extra.json','regimen.txt'].map(f=>read('latino/data/'+f))
  core.load(m,l,JSON.parse(e),r)
 }else{
  core=new (require('../../lector-griego/greek.js').GreekCore)(async u=>read('griego/'+u))
  await core.init()
  dict=JSON.parse(zlib.gunzipSync(Buffer.from(JSON.parse(fs.readFileSync('build/site2/build/reference/grc-lector.json')),'base64'))).dict
 }
 const cache=new Map(),known=new Set()
 const sources=mode==='fresh'?[process.argv[4]||'la_ittb']:mode==='blind'?(latin?['la_circse','la_udante']:['grc_ptnk']):['train','dev']
 for(const name of sources){
  const out=fs.openSync(dir+language+'-'+name+'.jsonl','w')
  const rowsList=mode!=='fit'?fs.readFileSync(dir+name+'.jsonl','utf8').trim().split('\n').map(l=>JSON.parse(l)):
   files('build/ud').filter(f=>f.includes('/'+language)&&f.endsWith('-'+name+'.conllu')).flatMap(f=>[...sentences(f)])
  for(const rows of rowsList){
   const sig=signature(rows)
   if(known.has(sig))continue
   known.add(sig)
   let text=''
   const tokens=[]
   for(const row of rows){
    const w=row[1]
    if(text)text+=' '
    const s=text.length
    text+=w
    if(!cache.has(w))cache.set(w,(await core.analyse(w)).map(e=>({lemma:latin?e.gr:e.lemme,lid:e.lid,exact:e.exact,
     pos:latin?e.formes[0]?.t?.[0]:dict[e.lid]?.[5],im:e.indMorph,morphos:[...new Set(e.formes.map(x=>x.morpho))]})))
    tokens.push({s,e:text.length,w,cands:cache.get(w)})
   }
   fs.writeSync(out,JSON.stringify({text,tokens,rows:rows.map(r=>[r[0],r[3],r[5],r[6],r[7]])})+'\n')
  }
  fs.closeSync(out)
  console.log(language,name,cache.size)
 }
}
if(mode==='reserve')reserve()
else if(mode==='fresh'&&language==='la'){reserve(process.argv[4]||'la_ittb');cache().catch(e=>{console.error(e);process.exitCode=1})}
else if(['blind','fit'].includes(mode)&&['la','grc'].includes(language))cache().catch(e=>{console.error(e);process.exitCode=1})
else throw Error('reserve | (fit|blind) (la|grc)')
