"""Resolve the evaluation windows locally through the published school API."""
import json,sys,os
from playwright.sync_api import sync_playwright
rows=json.load(open(sys.argv[1]))
words=sorted({w for r in rows if r['split']!='train' and r['p']>=.78 for w in r['context']})
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),proxy={'server':os.environ['HTTPS_PROXY']} if 'HTTPS_PROXY' in os.environ else None)
 page=b.new_page(service_workers='block')
 page.goto('https://archaiosmagister.github.io/Analyticum/')
 result=json.load(open(sys.argv[2])) if os.path.isfile(sys.argv[2]) else {}
 words=[w for w in words if w not in result]
 for i in range(0,len(words),350):
  batch=words[i:i+350]
  data=page.evaluate("""async words=>{
   const api=await (await import('./cliente.mjs')).lexiconSchool()
   const rows=await api.analyzeWords(words,{language:'la'})
   if(rows.some(r=>r.errors.length))throw Error('Missing indices')
   return rows.map(r=>r.entries.map(({lemma,pos,morphos,exact,provisional},lid)=>({lemma,pos,morphos,exact,provisional,lid,cat:pos,cats:[pos],language:'la'})))
  }""",batch)
  result.update(zip(batch,data,strict=True))
  print(min(i+350,len(words)),len(words),flush=True)
 json.dump(result,open(sys.argv[2],'w'))
