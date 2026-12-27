// Source: PerseusDL/treebank_data, v2.1, bf4334f0af5e13d16b04c1cccd6237e683ac6f5f.
// Join by filename AND XML sentence id. Never use sentence ids as literary loci.
import {readFileSync} from 'node:fs';
const files=new Map();
export function passage(id){
 const [file,sentence]=id.split('@');
 if(!/^[a-z0-9.-]+\.xml$/u.test(file)||!/^\d+$/u.test(sentence))throw Error('Identificador desconocido '+id);
 if(!files.has(file)){
  const xml=readFileSync('build/trees/'+file,'utf8');
  const locations=new Map();
  for(const [tag] of xml.matchAll(/<sentence\s[^>]*>/gu)){
   const n=tag.match(/\sid="(\d+)"/u)?.[1];
   const place=tag.match(/\ssubdoc="([^"]*)"/u)?.[1];
   if(!n||place===undefined||locations.has(n))throw Error('Referencia XML ambigua en '+file);
   locations.set(n,place);
  }
  files.set(file,locations);
 }
 const place=files.get(file).get(sentence);
 if(place===undefined)throw Error('No se encuentra '+id);
 // These two files repeat the same global range on every sentence.
 if(file.startsWith('phi1348.')||file.startsWith('tlg0013.'))return '';
 return place.replace(/^urn:cts:.*:/u,'').replace(/^book=(\d+):chapter=/u,'$1.')
  .replace('prologus','prólogo').replace('epilogus','epílogo').replace(':','.')
  .replace('1.82,3','1.82.3').replace(/^(\d+\.\d+), .+$/u,'$1');
}
