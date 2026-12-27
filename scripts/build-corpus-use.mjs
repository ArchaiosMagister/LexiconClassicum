import {passage} from './perseus-references.mjs';
// UD Perseus, CC BY-NC-SA 2.5. Source revisions and attribution in docs/corpus-uso.md.
import {readFileSync,writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {lemmaKey} from '../corpus-use.mjs';

for(const lang of ['la','grc']){
 const tags=new Map(),records=new Map(),sentences=[],seen=new Set();
 let total=0;
 for(const part of lang==='la'?['train','test']:['train','dev','test']){
  const raw=readFileSync('build/ud/'+lang+'Perseus-'+part+'.conllu','utf8');
  for(const block of raw.trim().split(/\r?\n\r?\n/u)){
   const id=block.match(/^# sent_id = (.+)$/mu)?.[1];
   const text=block.match(/^# text = (.+)$/mu)?.[1]?.normalize('NFC');
   if(!id||!text||seen.has(id))throw Error('Frase ausente o repetida '+id);
   seen.add(id);
   const index=sentences.push([id,text,passage(id)])-1,words=new Map();
   let offset=0;
   for(const line of block.split(/\r?\n/u)){
    const [n,form,lemma,pos,,features,parent,rel]=line.split('\t');
    if(!/^\d+$/u.test(n))continue;
    const surface=form.normalize('NFC');
    while(/\s/u.test(text[offset]??''))offset++;
    const start=offset;
    if(!text.startsWith(surface,start))throw Error('Forma no alineada '+id+' '+n);
    offset+=surface.length;
    if(pos==='PUNCT'||!lemma||!(/\p{L}/u.test(lemma)))continue;
    const key=lemmaKey(lang,lemma);
    if(!records.has(key))records.set(key,{count:0,occurrences:[],examples:[],pairs:new Map()});
    const row=records.get(key);
    row.count++;total++;
    words.set(n,{key,lemma,parent,rel:rel.split(':')[0],row,pos});
    const tag=pos+'|'+features;
    if(!tags.has(tag))tags.set(tag,tags.size);
    row.occurrences.push([index,start,surface.length,tags.get(tag)]);
    if(row.examples.at(-1)?.[0]!==index)row.examples.push([index,surface,start]);
   }
   for(const word of words.values()){
    const governor=words.get(word.parent);
    if(!governor||governor.key===word.key||!['obj','iobj','amod','nmod','nsubj','obl','advmod'].includes(word.rel))continue;
    if(![word,governor].every(w=>['NOUN','VERB','ADJ','ADV','PROPN'].includes(w.pos)))continue;
    for(const [a,b] of [[word,governor],[governor,word]]){
     const key=b.key+'|'+word.rel+'|'+(a===word);
     const pair=a.row.pairs.get(key)??[b.lemma,word.rel,a===word,0,index];
     pair[3]++;
     a.row.pairs.set(key,pair);
    }
   }
  }
 }
 const entries=Object.create(null);
 let rank=0,previous=0,i=0;
 for(const [key,row] of [...records].sort((a,b)=>b[1].count-a[1].count)){
  i++;
  if(previous!==row.count)rank=i;
  previous=row.count;
  const pairs=[...row.pairs.values()].filter(p=>p[3]>=2).sort((a,b)=>b[3]-a[3]).slice(0,6);
  // Prefer manageable excerpts and different works when possible.
  const length=([n])=>Math.abs(sentences[n][1].length-100);
  const examples=[],works=new Set();
  for(const item of row.examples.sort((a,b)=>length(a)-length(b))){
   const work=sentences[item[0]][0].split('.')[0];
   if(works.has(work))continue;
   works.add(work);examples.push(item);
   if(examples.length===3)break;
  }
  for(const item of row.examples){
   if(examples.length===3)break;
   if(!examples.includes(item))examples.push(item);
  }
  entries[key]=[row.count,rank,examples,pairs];
 }
 const occurrences=Object.fromEntries([...records].map(([key,row])=>[key,row.occurrences]));
 writeFileSync('concordance-'+lang+'.json.gz',gzipSync(JSON.stringify({tags:[...tags.keys()],occurrences}),{level:9}));
 console.log(lang,total,records.size,sentences.length);
 writeFileSync('perseus-'+lang+'.json.gz',gzipSync(JSON.stringify({total,entries,sentences}),{level:9}));
}
