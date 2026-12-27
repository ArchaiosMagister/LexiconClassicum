import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {norm} from './fit-probability.mjs';

export function label(row,lang){
 const f=Object.fromEntries(row[5].split('|').map(pair=>pair.split('=')));
 if(f.VerbForm!=='Fin'||!['VERB','AUX'].includes(row[3])||!['Sing','Plur'].includes(f.Number)||!/[123]/.test(f.Person))return '';
 const mood={Ind:'indicativo',Sub:'subjuntivo',Imp:'imperativo',Opt:'optativo'}[f.Mood];
 const tense=f.Tense==='Past'?(f.Aspect==='Imp'?'imperfecto':f.Aspect==='Perf'?(lang==='la'?'perfecto':'aoristo'):null):
   {Pres:'presente',Fut:'futuro',Pqp:'pluscuamperfecto',Imp:'imperfecto'}[f.Tense];
 if(!mood||!tense)return '';
 return [norm(row[2],lang),tense,mood,f.Person,f.Number==='Sing'?'singular':'plural'].join('|');
}
export function* corpus(file){
 const raw=readFileSync('build/ud/'+file,'utf8');
 for(const block of raw.trim().split(/\r?\n\r?\n/)){
  yield block.split('\n').filter(l=>/^\d+\t/.test(l)).map(l=>l.split('\t'));
 }
}
function train(lang){
 const counts=new Map();
 for(const bank of ['PROIEL','Perseus']){
  for(const rows of corpus(lang+bank+'-train.conllu')){
   const words=rows.map(r=>norm(r[1],lang));
   for(const [i,w] of words.entries()){
    if(!/^\p{L}[\p{L}\p{M}]*$/u.test(w))continue;
    const value=label(rows[i],lang);
    for(const cue of ['',words[i-1]&&'<'+words[i-1],words[i+1]&&'>'+words[i+1]]){
     if(cue===undefined||cue&&!/^[<>]\p{L}[\p{L}\p{M}]*$/u.test(cue))continue;
     const key=w+cue;
     let stat=counts.get(key);
     if(!stat)counts.set(key,stat={total:0,labels:new Map()});
     stat.total++;
     if(value)stat.labels.set(value,(stat.labels.get(value)||0)+1);
    }
   }
  }
 }
 const result=[];
 for(const [key,{total,labels}] of counts){
  if(total<7||!/[<>]/.test(key)||labels.size!==1)continue;
  const [[value,n]]=labels;
  const all=counts.get(key.split(/[<>]/)[0]);
  const hits=all.labels.get(value);
  if(n===total&&hits>=20&&hits/all.total>=.95)result.push([lang,key,value,n,hits,all.total]);
 }
 return result.sort((a,b)=>a[1]<b[1]?-1:1);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const rows=['la','grc'].flatMap(train);
 writeFileSync('finite-counts.mjs','// UD training splits. See docs/probabilidad.md and scripts/fit-finite.mjs.\nexport default [\n'+rows.map(r=>JSON.stringify(r)).join(',\n')+'\n];\n');
}
