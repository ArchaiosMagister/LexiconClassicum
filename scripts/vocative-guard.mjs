import {readFileSync,writeFileSync} from 'node:fs';
import {sentences} from './fit-probability.mjs';
import {wordKey} from '../rank-features.mjs';
const forms=new Set();
for(const name of ['PROIEL','Perseus']){
 for(const seq of sentences(readFileSync('build/ud/la'+name+'-train.conllu','utf8')))
  for(const t of seq)if(t.cas==='Voc')forms.add(wordKey(t.word,'la'));
}
writeFileSync('vocative-guard.mjs','// UD Latin train. See docs/orden-ud.md.\nexport default new Set('+JSON.stringify([...forms].sort())+');\n');
