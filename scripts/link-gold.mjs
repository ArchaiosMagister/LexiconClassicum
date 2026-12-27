import {createReadStream} from 'node:fs';
import {createInterface} from 'node:readline';
export async function* data(file){
 const lines=createInterface({input:createReadStream('build/deps/'+file+'.jsonl')});
 for await(const line of lines)yield JSON.parse(line);
}
// Reference labels are never passed to the predictor.
export function gold(rows){
 const links=new Set();
 const byID=new Map(rows.map(([id],i)=>[id,i]));
 const isN=i=>['NOUN','PROPN'].includes(rows[i]?.[1]);
 for(const [i,[,,f,head,rel]] of rows.entries()){
  const j=byID.get(head);
  if(j==null)continue;
  const r=rel.split(':')[0];
  if(isN(i)&&r==='nsubj'){
   if(rows[j][2].includes('VerbForm=Fin'))links.add('v:'+i+':'+j);
   if(rows[j][2].includes('VerbForm=Part'))links.add('p:'+i+':'+j);
  }
  if(isN(j)&&['acl','amod','nmod'].includes(r)){
   if(f.includes('VerbForm=Part'))links.add('p:'+j+':'+i);
   else if(rows[i][1]==='ADJ'&&['amod','nmod'].includes(r))links.add('a:'+j+':'+i);
  }
 }
 return links;
}
