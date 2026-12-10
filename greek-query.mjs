// Search-only transliteration. Never rewrite a displayed dictionary head.
const marks=/[\u0300\u0301\u0304\u0306\u0342\u0313\u0314]/gu;
const greekWord=/^[\p{Script=Greek}\p{M}]+(?:[ '’‑-][\p{Script=Greek}\p{M}]+)*$/u;
export function foldGreekSearch(value){
  return String(value??'').trim().normalize('NFD').toLowerCase().replace(marks,'').replace(/[ϐ]/gu,'β').replace(/[ϲς]/gu,'σ').normalize('NFC');
}
export function splitSearchNumber(value){
  const raw=String(value??'').trim();
  const match=raw.match(/\s+([0-9]+|[⁰¹²³⁴⁵⁶⁷⁸⁹]+)$/u);
  return {base:match?raw.slice(0,match.index):raw,number:match?[...match[1]].map(c=>'⁰¹²³⁴⁵⁶⁷⁸⁹'.includes(c)?'⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c):c).join(''):null};
}
export function foldRomanSearch(value){
  return String(value??'').trim().normalize('NFD').toLowerCase().replace(marks,'').normalize('NFC');
}
function numberMatches(entry,number){
  return number===null||splitSearchNumber(entry.head).number===number;
}
export function createGreekQueryResolver({converter,lookup,entries=[]}){
  if(typeof converter?.convertDetailed!=='function'||typeof lookup?.search!=='function')throw Error('Invalid local converter or lookup');
  const roman=new Map();
  // Built only when a Latin-script query needs it, keeping Greek lookup fast.
  let ready=false;
  function romanIndex(){
    if(ready)return;
    for(const entry of entries){
      const {base}=splitSearchNumber(entry.head);
      const key=foldRomanSearch(converter.convertDetailed(base,'greek','transliteration',{diacritics:{all:'remove'},transliteration:{longVowels:'omit'},text:{letterCase:'lowercase'}}).output);
      if(!key)continue;
      if(!roman.has(key))roman.set(key,[]);
      roman.get(key).push(entry);
    }
    ready=true;
  }
  function search(query,{mode='auto'}={}){
    if(!['auto','greek','beta-code','transliteration'].includes(mode))throw Error('Invalid query mode');
    const {base,number}=splitSearchNumber(query);
    if(!base)return {query,entries:[],interpretations:[],ambiguous:false};
    const queryFor=word=>number===null?word:word+' '+[...number].map(n=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(n)]).join('');
    const hits=new Map(),interpretations=[];
    function add(label,word,results,losses=0){
      const matches=results.filter(e=>numberMatches(e,number));
      interpretations.push({mode:label,query:word,ordinals:matches.map(e=>e.ordinal),losses});
      for(const entry of matches){
        if(!hits.has(entry.ordinal))hits.set(entry.ordinal,{entry,via:[]});
        hits.get(entry.ordinal).via.push(label);
      }
    }
    const greek=/\p{Script=Greek}/u.test(base);
    if(mode==='greek'||(mode==='auto'&&greek)){
      add('greek',base,lookup.search(queryFor(base)).entries);
      if(!hits.size&&foldGreekSearch(base)!==base)add('greek-relaxed',foldGreekSearch(base),lookup.search(queryFor(foldGreekSearch(base))).entries);
    }else{
      for(const input of mode==='auto'?['beta-code','transliteration']:[mode]){
        const converted=converter.convertDetailed(base,input,'greek');
        if(greekWord.test(converted.output.normalize('NFC')))add(input,converted.output,lookup.search(queryFor(converted.output)).entries,converted.losses?.length??0);
        if(input==='transliteration'){
          romanIndex();
          add('transliteration-index',base,roman.get(foldRomanSearch(base))??[]);
        }
      }
    }
    return {query,entries:[...hits.values()].sort((a,b)=>a.entry.ordinal-b.entry.ordinal),interpretations,ambiguous:hits.size>1};
  }
  return {search};
}
