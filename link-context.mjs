// Positional evidence for additional links. Counts are fitted without the
// current sentence's fold. Neither the host nor the scorer sees gold tags.
export function form(word){
 return word.toLowerCase().normalize('NFD').replace(/\u0300/gu,'\u0301').normalize('NFC').replace(/v/g,'u').replace(/j/g,'i');
}
export function contextFeatures(tokens,edges,table){
 const words=tokens.map(t=>typeof t?.w==="string"?table.get(form(t.w)):undefined);
 const prior=(i,k)=>words[i]?.[k]??-1;
 const nearby=(i,j)=>[0,1,2,3,4,5,6,7,8,9].map(k=>prior(i,k)).concat(
  [-1,1].flatMap(d=>[0,1,2,3,4,6,8].map(k=>i+d===j?-1:prior(i+d,k))));
 const byHead=new Map();
 for(const x of edges){
  const key=x.role+x.j;
  if(!byHead.has(key))byHead.set(key,[]);
  byHead.get(key).push(x.i);
 }
 return edges.map(({i,j,role,features})=>{
  const mid=words.slice(Math.min(i,j)+1,Math.max(i,j));
  const others=byHead.get(role+j).filter(k=>k!==i);
  const extra=[...nearby(i,j),...nearby(j,i),
    ...[0,1,2,3,4,5,6,7,8].map(k=>Math.max(-1,...mid.map(w=>w?.[k]??-1))),
    ...[0,4,5].map(k=>Math.max(-1,...others.map(idx=>prior(idx,k)))),
    others.filter(k=>Math.abs(k-j)<Math.abs(i-j)).length];
  return [...features,...extra];
 });
}
