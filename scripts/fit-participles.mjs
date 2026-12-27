import {readFileSync,writeFileSync} from 'node:fs';
import {norm} from './fit-probability.mjs';

const rows=[];
for(const lang of ['la','grc']){
 const pairs=new Map(),latin=lang==='la';
 for(const bank of ['PROIEL','Perseus']){
  const raw=readFileSync('build/ud/'+lang+bank+'-train.conllu','utf8');
  for(const block of raw.split(/\r?\n\r?\n/)){
   const words=block.split('\n').filter(l=>/^\d+\t/.test(l)).map(l=>l.split('\t'));
   for(let i=1;i<words.length;i++){
    const [left,right]=[words[i-1],words[i]];
    const [a,b]=[left,right].map(w=>norm(w[1],lang));
    if(latin?!['est','sunt','erat','erant','sum'].includes(b):!['ὁ','ἡ','οἱ','αἱ'].includes(a))continue;
    const number=['sunt','erant','οἱ','αἱ'].includes(latin?b:a)?'Plur':'Sing';
    const key=a+' '+b, features=(latin?left:right)[5].split('|');
    const row=pairs.get(key)??{number,total:0,hits:0};
    row.total++;
    if(features.includes('VerbForm=Part')&&features.includes('Case=Nom')&&features.includes('Number='+number)
      &&(latin?right[2]==='sum':left[2]==='ὁ'))row.hits++;
    pairs.set(key,row);
   }
  }
 }
 for(const [key,{number,total,hits}] of [...pairs].sort(([a],[b])=>a<b?-1:1)){
  if(total>=8&&hits===total)rows.push([lang,key,number==='Sing'?'singular':'plural',hits]);
 }
}
writeFileSync('participle-counts.mjs','// UD training splits, see docs/probabilidad.md and scripts/fit-participles.mjs\nexport default '+JSON.stringify(rows,null,1)+';\n');
