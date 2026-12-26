// Display only. The original spelling remains the lookup key and source identity.
const expand=s=>s.replaceAll('æ','ae').replaceAll('œ','oe').replaceAll('Æ','Ae').replaceAll('Œ','Oe');
export function latinDisplay(text,lemma='',editorial=''){
  const plain=s=>s.normalize("NFD").replace(/[\u0304\u0306]/gu,"").normalize("NFC");
  const base=plain(expand(lemma)).toLowerCase();
  const marked=editorial.replace(/^\d+\s+/u,'').toLowerCase();
  const positions=new Set();
  if(base&&expand(marked)===base){
    let i=0;
    for(const ch of marked){
      if(ch==='æ'||ch==='œ')positions.add(i);
      i+=expand(ch).length;
    }
  }
  return text.replace(/[–-]ae\b|[\p{L}\p{M}]+/gu,word=>{
    if(word==='–ae'||word==='-ae')return word[0]+'æ';
    const lower=plain(word).toLowerCase();
    return word.replace(/[aoāăōŏ][eēĕ]/giu,(pair,i)=>{
      const ending=i===word.length-2&&lower.endsWith('ae')&&base.endsWith('a')&&lower===base+'e';
      if(!ending&&(!positions.has(i)||lower.slice(0,i+2)!==base.slice(0,i+2)))return pair;
      return {ae:'æ',oe:'œ',Ae:'Æ',Oe:'Œ',AE:'Æ',OE:'Œ'}[plain(pair)]??pair;
    });
  });
}
export async function latinSpellings(core,lemmas){
  const words=[...new Set(lemmas.filter(w=>w&&/[ao]e/iu.test(w)))].slice(0,128);
  const map=new Map();
  if(!words.length)return map;
  const plurals=words.filter(w=>w.endsWith('a')).slice(0,128-words.length).map(w=>w+'e');
  const queries=[...words,...plurals];
  const results=await core.lookupMany(queries,{language:'la'}).catch(()=>[]);
  results.forEach(({hits},i)=>{
    const forms=new Set(hits.map(h=>(h.displayHead||h.head).replace(/^\d+\s+/u,'').toLowerCase()));
    if(forms.size!==1)return;
    const [head]=forms;
    if(i<words.length)map.set(words[i],head);
    else if(head.endsWith('æ')&&!map.has(queries[i].slice(0,-1)))
      map.set(queries[i].slice(0,-1),head.slice(0,-1)+'a');
  });
  return map;
}
