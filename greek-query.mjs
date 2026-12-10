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

const romanLetters={a:'α',b:'β',c:'κ',d:'δ',e:'ε',f:'φ',g:'γ',i:'ι',j:'ι',k:'κ',l:'λ',m:'μ',n:'ν',o:'ο',p:'π',q:'κ',r:'ρ',s:'σ',t:'τ',u:'υ',v:'ϝ',w:'ω',x:'ξ',y:'υ',z:'ζ',ā:'α',ē:'η',ê:'η',ī:'ι',ō:'ω',ô:'ω',ū:'υ',ȳ:'υ',th:'θ',ph:'φ',ch:'χ',kh:'χ',ps:'ψ',rh:'ῥ',ng:'γγ',nk:'γκ'};

export function greekQueryCandidates(value,{mode='auto',betaToUnicode}={}){
  const {base,number}=splitSearchNumber(value);
  if(!base)return [];
  const numbered=word=>number===null?word:`${word} ${number}`;
  if(/\p{Script=Greek}/u.test(base))return [numbered(base)];
  const roman=base.normalize('NFD').toLowerCase().replace(/[\u0300\u0301\u0342]/gu,'').normalize('NFC');
  const beta=mode!=='transliteration'&&/^[a-z'()\/\\=+|*_^]+$/u.test(base.toLowerCase())&&/[a-z]/iu.test(base);
  if(mode==='beta-code'||(beta&&/[()\/\\=+|*_^]/u.test(base)))return beta?[numbered(betaToUnicode(base.toLowerCase()))]:[];
  if(!/^[a-zāēêīōôūȳ'’ -]+$/u.test(roman))return [];
  const letters=[];
  for(const token of roman.replace(/^h(?=[aeiouyāēêīōôūȳ])/u,'').match(/(?:th|ph|ch|kh|ps|rh|ng|nk|.)/gu)??[]){
    if(token==='h')return beta&&mode==='auto'?[numbered(betaToUnicode(base.toLowerCase()))]:[];
    letters.push(romanLetters[token]??token);
  }
  const render=values=>values.join('').replace(/σ(?=$|[^\p{Script=Greek}])/gu,'ς');
  const candidates=[render(letters)];
  // Unmarked e/o can represent either quantity. Try common single and double
  // substitutions without building a transliteration index for the corpus.
  const ambiguous=letters.flatMap((letter,index)=>letter==='ε'||letter==='ο'?[index]:[]).slice(0,6);
  const replace=(values,index)=>{values[index]=values[index]==='ε'?'η':'ω';};
  for(const index of ambiguous){const variant=[...letters];replace(variant,index);candidates.push(render(variant));}
  for(let i=0;i<ambiguous.length;i++)for(const j of ambiguous.slice(i+1)){
    const variant=[...letters];replace(variant,ambiguous[i]);replace(variant,j);candidates.push(render(variant));
  }
  if(beta&&mode==='auto')candidates.splice(1,0,betaToUnicode(base.toLowerCase()));
  return [...new Set(candidates)].slice(0,24).map(numbered);
}
export function greekInputPreview(value,options){
  return value.replace(/[\p{Script=Latin}\p{M}'()\/\\=+|*_^]+/gu,run=>
    greekQueryCandidates(run,options)[0]??run);
}

export function reviseGreekInput(previous,next,caret,convert){
  const {raw,display}=previous;
  let start=0,end=display.length,replacementEnd=next.length;
  while(start<end&&start<replacementEnd&&display[start]===next[start])start++;
  while(end>start&&replacementEnd>start&&display[end-1]===next[replacementEnd-1]){
    end--;replacementEnd--;
  }
  // A rendered letter may consume two Latin letters or an accent marker.
  // In a digraph such as ph, the boundary after φ must include the h.
  function boundary(offset){
    if(offset===0)return 0;
    if(offset>=display.length)return raw.length;
    let position=0;
    for(let i=1;i<=raw.length;i++)if(convert(raw.slice(0,i)).length<=offset)position=i;
    return position;
  }
  const prefix=raw.slice(0,boundary(start));
  const replacement=next.slice(start,replacementEnd);
  const result=prefix+replacement+raw.slice(boundary(end));
  const logicalCaret=caret<=start?boundary(caret):caret<=replacementEnd?prefix.length+caret-start:
    result.length-(raw.length-boundary(end+caret-replacementEnd));
  return {raw:result,display:convert(result),caret:convert(result.slice(0,logicalCaret)).length};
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
