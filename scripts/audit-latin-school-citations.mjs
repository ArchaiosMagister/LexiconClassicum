// Real native engine audit; aggregate only, no dictionary or teacher data.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {adaptLatinMotor} from '../latin-paradigms-adapter.mjs';
import {COLL_PINNED} from './collatinus-assets.mjs';
const ctx=vm.createContext({console:{log(){},warn(){},error(){}},setTimeout,clearTimeout,TextEncoder,TextDecoder,URL,AbortController,atob,btoa});
ctx.window=ctx;ctx.self=ctx;
for(const [f,size,sha] of COLL_PINNED.filter(x=>x[0].endsWith('.js'))){
 const b=await readFile(new URL('../vendor/collatinus/'+f,import.meta.url));
 assert.equal(b.length,size);assert.equal(createHash('sha1').update('blob '+size+'\0').update(b).digest('hex'),sha);
 vm.runInContext(f==='motor.js'?adaptLatinMotor(b.toString('utf8')):b.toString('utf8'),ctx,{filename:f});
}
await ctx.api.call('warm');
const fold=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').replace(/#\d+$/u,'').normalize('NFC').toLowerCase();
const cases=[
 ['amem','amo',/^amo, amavi, amatum \(1ª\)$/u],
 ['monerem','moneo',/^moneo, monui, monitum \(2ª\)$/u],
 ['mittam','mitto',/^mitto, misi, missum \(3ª\)$/u],
 ['ceperam','capio',/^capio, cepi, captum \(mx\.\)$/u],
 ['tulerunt','fero',/^fero, tuli, latum \(irr\.\)$/u],
 ['sunt','sum',/^sum, fui – \(irr\.\)$/u],
 ['profectus','proficiscor',/^proficiscor, profectus sum \(3ª\)$/u],
 ['audet','audeo',/^audeo, ausus sum \(2ª\)$/u],
 ['regis','rex',/^rex, regis \(m\.\)$/u],
 ['rosae','rosa',/^rosa, (?:–ae|rosae)$/u]
];
const fixtures=[];
for(const [word,lemma,expected] of cases){
 const tokens=await ctx.api.call('analyze',{text:word,noModel:true});
 const candidates=(tokens[0]?.cands??[]).filter(c=>fold(c.lemma)===lemma);
 assert(candidates.length,word+' no original identity');
 const proposed=await Promise.all(candidates.map(c=>ctx.api.call('latinParadigm',{sourceId:c.lid,schoolOnly:true})));
 const hit=proposed.find(p=>p.status==='candidate'&&expected.test(p.citation.entry));
 assert(hit,word+' expected '+expected+' got '+JSON.stringify(proposed));
 assert.equal(hit.certified,false);assert.equal(hit.selected,null);
 fixtures.push({word,lemma,entry:hit.citation.entry});
}
const first=await ctx.api.call('latinCatalogue',{limit:1000});
const stats={identities:first.total,examined:0,status:{},byPOS:{},errors:0};
for(let offset=0;offset<first.total;offset+=1000){
 const page=offset===0?first:await ctx.api.call('latinCatalogue',{offset,limit:1000});
 for(let start=0;start<page.rows.length;start+=100){
  const rows=page.rows.slice(start,start+100);
  const result=await ctx.api.call('latinParadigms',{sourceIds:rows.map(r=>r.sourceId),schoolOnly:true});
  assert.equal(result.length,rows.length);
  for(let i=0;i<rows.length;i++){
   const row=rows[i],p=result[i];
   assert.equal(p.sourceId,row.sourceId);assert.equal(p.selected,null);assert.equal(p.certified,false);
   stats.examined++;stats.status[p.status]=(stats.status[p.status]??0)+1;
   const pos=row.partOfSpeech||'unknown';stats.byPOS[pos]??={};
   stats.byPOS[pos][p.status]=(stats.byPOS[pos][p.status]??0)+1;
   if(p.status==='unavailable')stats.errors++;
   if(p.status==='candidate')assert(typeof p.citation?.entry==='string'&&p.citation.entry&&p.citation.complete);
  }
 }
}
assert.equal(stats.examined,stats.identities);
console.log(JSON.stringify({stats,fixtures},null,2));
