import {data,gold} from './link-gold.mjs';
import {pairs} from '../dependency-features.mjs';
import {createWriteStream} from 'node:fs';
import {once} from 'node:events';
const out=createWriteStream('build/deps/links.csv');
for(const lang of ['la','grc'])for await(const {tokens,text,rows} of data(lang+'-train')){
 const target=gold(rows);
 for(const {i,j,role,features} of pairs(tokens,text)){
  if(!out.write([+target.has(role+':'+i+':'+j),...features].join(',')+'\n'))await once(out,'drain');
 }
}
out.end();
