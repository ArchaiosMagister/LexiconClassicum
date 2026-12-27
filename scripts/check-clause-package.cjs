// Run against the local, bundled version of the public school engine.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const examples=[
 ['urbe capta','ablative-absolute','capta'],
 ['his rebus cognitis','ablative-absolute',null],
 ['ἡλίου ἀνατέλλοντος','genitive-absolute',null],
 ['ut legam','subjunctive','legam'],
 ['ἐὰν γένηται','conditional',null],
 ['λόγον λαλούμενον','participle-agreement','λαλούμενον']
]
async function main(){
 const url=new URL(process.argv[2]||'http://127.0.0.1:8431/')
 assert.equal(url.hostname,'127.0.0.1')
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
 try{
  const page=await browser.newPage()
  await page.route('**/*',r=>new URL(r.request().url()).origin===url.origin?r.continue():r.abort())
  await page.goto(url.href)
  await page.waitForSelector('html:not([data-lexicon-start])')
  const results=await page.evaluate(async examples=>{
   const {revision}=await (await fetch('./engine-v1.json')).json()
   const api=await import('./engine-v1/'+revision+'/school-engine.mjs')
   const input=['rex','iam','nunc','tamen','venit'];
   let offset=0;
   const sentence=input.map((w,i)=>{
    const start=offset;
    offset+=w.length+1;
    const cands=i===0?[{lemma:'rex',lid:1,pos:'n',im:'regis, m.',morphos:['nominativo singular']}]:
     i===4?[{lemma:'venio',lid:2,pos:'v',morphos:['presente de indicativo activo, 3ª pers. singular']}]:[];
    return {s:start,e:offset-1,w,cands};
   });
   const [subject]=api.dependencies(sentence,input.join(' '));
   if(subject?.kind!=='v'||subject.distance!==4||subject.certified!==false)throw Error('Falta el sujeto a distancia');
   const out=[]
   for(const [text] of examples){
    const language=/[a-z]/.test(text)?'la':'grc'
    const entries=await api.analyzeWords(text.split(' '),{language})
    let s=0
    const tokens=entries.map(r=>{
     const start=s
     s+=r.input.length+1
     const cands=r.entries.map(c=>({...c,language,lid:c.sourceId,trad:c.meaning}))
     return {w:r.input,s:start,e:s-1,sent:0,cands}
    })
    const result=await api.complete({tokens},text)
    const span=result.constructionSuggestions.find(a=>a.text===text)
    const hits=result.probabilistic.filter(h=>h.evidence.clause)
    out.push([text,span?.kind,hits.map(h=>h.word),span?.certified])
   }
   return out
  },examples)
  assert.deepEqual(results,examples.map(([text,kind,word])=>[text,kind,word?[word]:[],false]))
  console.log('Construcciones verificadas en el motor local',results.length)
 }finally{await browser.close()}
}
main().catch(error=>{console.error(error);process.exitCode=1})
