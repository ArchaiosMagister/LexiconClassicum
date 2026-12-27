// Coverage of reviewed headwords, not disambiguated senses or tokens.
import {corpus} from './fit-finite.mjs';
import {norm} from './fit-probability.mjs';
import {reviewedEntries} from '../spanish-senses.mjs';

for(const lang of ['la','grc']){
 const counts=new Map();
 for(const bank of ['PROIEL','Perseus']){
  for(const sentence of corpus(lang+bank+'-train.conllu')){
   for(const row of sentence){
    if(!['VERB','NOUN','ADJ','AUX'].includes(row[3]))continue;
    const lemma=norm(row[2],lang);
    counts.set(lemma,(counts.get(lemma)||0)+1);
   }
  }
 }
 const entries=reviewedEntries(lang);
 const lemmas=new Set(entries.map(e=>norm(e.lemma,lang)));
 const top=[...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'es')).slice(0,100);
 console.log(lang,{entries:entries.length,examples:entries.reduce((sum,e)=>sum+e.senses.length,0),
  top100:top.filter(([l])=>lemmas.has(l)).length,
  missing:top.filter(([l])=>!lemmas.has(l)).map(([l])=>l)});
}
