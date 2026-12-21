// A small projection of Eulexis for the search screen. Keep homonyms separate by ID.
// The full dialects, provenance and other readings remain in the paradigm viewer.
import {compileGreekIndex,principalSlot,PRINCIPAL_SLOTS} from '../greek-paradigms.mjs';
import {decodeGreekTag} from '../lexicon-greek-tags.mjs';

export function greekCitations(files){
  const index=compileGreekIndex(files);
  const tags=index.tags.map(decodeGreekTag);
  const table={};
  for(let bucket=0;bucket<32;bucket++){
    for(const [id,entry] of index.bucket(bucket)){
      if(id.includes('|'))continue;
      const fields={};
      const add=(name,form)=>{
        const list=fields[name]??=[];
        if(!list.includes(form))list.push(form);
      };
      for(const [beta,tagId] of entry.rows){
        const tag=tags[tagId];
        if(tag.dialects.some(d=>!['attic','prose','paradigm'].includes(d))||
           tag.degrees.length||tag.tagFlags.some(f=>['adverbial','irreg_comp','irreg_superl'].includes(f)))continue;
        const slot=principalSlot(tag);
        const singular=tag.numbers.length===1&&tag.numbers[0]==='singular';
        if(!slot&&(tag.moods.length||!singular||!tag.grammaticalCases.some(c=>['nominative','genitive'].includes(c))))continue;
        const form=globalThis.GreekUtil.betaToUni(beta).normalize('NFC');
        if(!/^[\p{Script=Greek}\p{M}]+$/u.test(form))continue;
        if(slot){
          const name=PRINCIPAL_SLOTS.indexOf(slot);
          add(name+(tag.voices[0]==='middle'&&[1,2].includes(name)?'m':''),form);
        }else{
          if(tag.grammaticalCases.includes('genitive'))add('g',form);
          if(tag.grammaticalCases.includes('nominative'))for(const gender of tag.genders)add(gender[0],form);
        }
      }
      if(Object.keys(fields).length)table[id]=fields;
    }
  }
  return table;
}
