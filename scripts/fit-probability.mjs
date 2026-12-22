// UD PROIEL, Dag Haug, CC BY-NC-SA 3.0. Train only on the official training splits.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const sources={
  "laPROIEL": "https://raw.githubusercontent.com/UniversalDependencies/UD_Latin-PROIEL/56e6e8c8f6b1c6388dba17c807a9da19f6141b23/la_proiel-ud-",
  "laPerseus": "https://raw.githubusercontent.com/UniversalDependencies/UD_Latin-Perseus/63aba6ffd132ea5c0f453cad901bbd4547e1e70a/la_perseus-ud-",
  "grcPROIEL": "https://raw.githubusercontent.com/UniversalDependencies/UD_Ancient_Greek-PROIEL/67c85ccd0db2cf19106a20691e4475b8e1e88047/grc_proiel-ud-",
  "grcPerseus": "https://raw.githubusercontent.com/UniversalDependencies/UD_Ancient_Greek-Perseus/b4bac91d2e3ab80cf7ba8c117d35c1656b345086/grc_perseus-ud-"
};
export function norm(word,lang){
 const lower=word.normalize('NFC').toLowerCase();
 return lang==='la'?lower.normalize('NFD').replace(/\p{M}/gu,'').replace(/v/g,'u').replace(/j/g,'i'):lower.normalize('NFD').replace(/\u0300/gu,'\u0301').normalize('NFC');
}
export function sentences(raw){
 return raw.trim().split(/\r?\n\r?\n/u).map(block=>block.split(/\r?\n/).filter(l=>/^\d+\t/.test(l)).map(line=>{
   const [,word,lemma,pos,,features]=line.split('\t');
   return {word,lemma,pos,cas:features.match(/(?:^|\|)Case=(Nom|Acc|Gen|Dat|Abl|Voc)(?:\||$)/)?.[1]};
 })).filter(s=>s.length);
}
export function fit(data,lang){
 const counts=new Map();
 function add(key,label){
   if(!counts.has(key))counts.set(key,new Map());
   const row=counts.get(key);
   row.set(label,(row.get(label)||0)+1);
 }
 for(const sentence of data){
  let prev='';
  for(const {word,lemma,pos,cas} of sentence){
   const w=norm(word,lang);
   if(prev&&cas&&['NOUN','PROPN','PRON','ADJ','DET','NUM'].includes(pos))add('c:'+prev,cas);
   if(prev&&lemma!=='_')add('l:'+prev+' '+w,norm(lemma,lang).replace(/\d+$/u,''));
   prev=/^\p{L}[\p{L}\p{M}]*$/u.test(w)?w:'';
  }
 }
 const rows=[];
 for(const [key,hist] of counts){
   const total=[...hist.values()].reduce((a,b)=>a+b,0);
   const [[winner,hits]]=Array.from(hist).sort((a,b)=>b[1]-a[1]);
   if(total>=25&&(hits+1)/(total+2)>=0.94)rows.push([key,winner,hits,total]);
 }
 return rows.sort(([a],[b])=>a<b?-1:a>b?1:0);
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 mkdirSync('build/ud',{recursive:true});
 for(const [id,url] of Object.entries(sources)){
  const lang=id.startsWith('la')?'la':'grc';
  for(const part of id.endsWith('PROIEL')?['train','test','dev']:['test']){
   const response=await fetch(url+part+'.conllu');
   if(!response.ok)throw Error(id+' '+part+' '+response.status);
   const raw=await response.text();
   const data=sentences(raw);
   if(data.length<10)throw Error('Datos insuficientes '+id);
   console.log(id,part,data.length);
   writeFileSync('build/ud/'+id+'-'+part+'.conllu',raw);
   if(part==='train'){
    const rows=fit(data,lang);
    for(const row of rows)console.log('FIT',JSON.stringify([lang,...row]));
   }
  }
 }
}
