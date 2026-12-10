// An inverse index of Eulexis readings, not a generator or certification.
import {decodeGreekTag} from './lexicon-greek-tags.mjs';
import {compoundProposals} from './lexicon-compounds.mjs';
import {greekLookupKeys} from './lexicon-normalizers.mjs';
const slots=['present','future','aorist','perfectActive','perfectMiddlePassive','aoristPassive'];
export const PRINCIPAL_SLOTS=Object.freeze(slots);
const has=(a,x)=>a?.includes(x);
const exact=(a,x)=>a?.length===1&&a[0]===x;
export function principalSlots(r){
 // Do not mix persons, moods, tenses or numbers from a syncretic tag.
 if(!exact(r.persons,1)||!exact(r.numbers,'singular')||!exact(r.moods,'indicative')||r.tenses?.length!==1||r.voices?.length!==1)return [];
 const t=r.tenses[0],v=r.voices[0];
 if(t==='present'&&['active','middle','passive','medio-passive'].includes(v))return ['present'];
 if(t==='future'&&['active','middle'].includes(v))return ['future'];
 if(t==='aorist'&&['active','middle'].includes(v))return ['aorist'];
 if(t==='perfect'&&v==='active')return ['perfectActive'];
 if(t==='perfect'&&['middle','passive','medio-passive'].includes(v))return ['perfectMiddlePassive'];
 if(t==='aorist'&&v==='passive')return ['aoristPassive'];
 return [];
}
const inc=(map,k,n=1)=>map[k]=(map[k]??0)+n;
const b36=/^[0-9a-z]+$/u;
export function parseEncoded(encoded){
 const dash=encoded.lastIndexOf('-'),pre=dash<0?'':encoded.slice(0,dash),parts=encoded.slice(dash+1).split('.');
 if(parts.length!==2||parts.some(x=>!b36.test(x)))throw Error('Malformed Eulexis analysis');
 const id=parseInt(parts[0],36),tagId=parseInt(parts[1],36);
 if(!Number.isSafeInteger(id)||!Number.isSafeInteger(tagId))throw Error('Invalid Eulexis ID');
 return {id,tagId,pre,identity:id+'|'+pre};
}
export function inventory(files){
 const table=new Map(files.map(f=>[f.path,f.text]));
 const tags=JSON.parse(table.get('data/morph.json')).map(decodeGreekTag);
 const ids=new Map();
 for(const [path,text] of table)if(/^data\/l\/\d+\.txt$/u.test(path))for(const line of text.split('\n')){
  if(!line)continue;
  const [id,beta]=line.split('\t');
  if(!b36.test(id)||!beta||ids.has(parseInt(id,36)))throw Error('Invalid lemma row');
  ids.set(parseInt(id,36),beta);
 }
 const masks=new Map(),genitives=new Set(),seenIds=new Set(),compoundIds=new Set(),prefixes=new Map();
 const report={lemmaIds:ids.size,formShards:0,formRows:0,encodedReadings:0,duplicateEncodedReadings:0,orphanReadings:0,compoundReadings:0,numberedLemmaIds:[...ids.values()].filter(b=>/\d$/u.test(b)).length,principalReadingCounts:{},sourceTagUnknown:tags.filter(t=>t.unknownTagTokens.length).length,compoundPrefixCounts:{},coverage:{direct:{},compound:{}},completeSix:{direct:0,compound:0},slotsByIdentity:{direct:{},compound:{}}};
 const slotMask=tags.map(t=>principalSlots(t).reduce((a,s)=>a|(1<<slots.indexOf(s)),0));
 const gen=tags.map(t=>has(t.grammaticalCases,'genitive')&&!t.moods.length);
 for(const [path,text] of table)if(/^data\/f\/\d+\.txt$/u.test(path)){
  report.formShards++;
  for(const line of text.split('\n')){
   if(!line)continue;
   const tab=line.indexOf('\t');if(tab<=0||tab===line.length-1)throw Error('Malformed form row '+path);
   report.formRows++;
   const enc=line.slice(tab+1).split(';'),unique=new Set(enc);
   report.encodedReadings+=enc.length;report.duplicateEncodedReadings+=enc.length-unique.size;
   for(const e of unique){
    const a=parseEncoded(e);
    if(!tags[a.tagId])throw Error('Unknown morphology ID in '+path);
    if(!ids.has(a.id)){report.orphanReadings++;continue;}
    seenIds.add(a.id);
    if(a.pre){
     report.compoundReadings++;compoundIds.add(a.identity);
     prefixes.set(a.pre,(prefixes.get(a.pre)??0)+1);
    }
    const mask=slotMask[a.tagId];
    if(mask){
     masks.set(a.identity,(masks.get(a.identity)??0)|mask);
     for(const s of principalSlots(tags[a.tagId]))inc(report.principalReadingCounts,s);
    }
    if(gen[a.tagId])genitives.add(a.identity);
   }
  }
 }
 for(const [identity,mask] of masks){
  const k=identity.endsWith('|')?'direct':'compound';
  let count=0;for(let i=0;i<slots.length;i++)if(mask&(1<<i)){inc(report.slotsByIdentity[k],slots[i]);count++;}
  inc(report.coverage[k],count);
  if(count===slots.length)report.completeSix[k]++;
 }
 report.idsWithReadings=seenIds.size;report.compoundIdentities=compoundIds.size;
 report.genitiveIdentities={direct:[...genitives].filter(x=>x.endsWith('|')).length,compound:[...genitives].filter(x=>!x.endsWith('|')).length};
 report.distinctPrefixSequences=prefixes.size;
 // Aggregate only, no source lexeme or form list; prefixes are structural labels.
 report.compoundPrefixCounts=Object.fromEntries([...prefixes].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,40));
 return report;
}
export function greekIdentity(s){
 return String(s??'').normalize('NFD').toLowerCase().replace(/[\u0304\u0306]/gu,'').replace(/\u0300/gu,'\u0301').replaceAll('ϐ','β').replaceAll('ϲ','σ').replaceAll('ς','σ').normalize('NFC');
}
const gender={m:'masculine',f:'feminine',n:'neuter'};
export function traitsMatch(c,r){
 if(c.kind==='genitive'){
  return !r.moods.length&&has(r.grammaticalCases,'genitive')&&(!c.genderNumber?.length||c.genderNumber.some(code=>{
   const [g,n]=code.split('.');return has(r.genders,gender[g])&&has(r.numbers,n==='sg'?'singular':n==='pl'?'plural':'dual');
  }));
 }
 if(!exact(r.moods,'indicative')||!exact(r.persons,1)||!exact(r.numbers,'singular')||!exact(r.tenses,c.tense))return false;
 if(!c.voice)return true;
 return c.voice==='passive'&&c.tense==='perfect'?r.voices.some(v=>['passive','medio-passive'].includes(v)):has(r.voices,c.voice);
}
export function compareBaillyReading(c,analyses){
 const direct=[],compound=[],other=[];
 const target=greekIdentity(c.head),editorial=greekLookupKeys(c.head).editorial;
 for(const a of analyses){
  const prefixes=a.preverbes??[];
  const proposals=prefixes.length?compoundProposals(a.base,prefixes):[];
  const matchingProposals=proposals.filter(p=>greekLookupKeys(p).editorial===editorial);
  const kind=prefixes.length?(matchingProposals.length?'compound':'other'):greekIdentity(a.base)===target?'direct':'other';
  for(const r of a.formes??[]){
   if(greekIdentity(r.forme)!==greekIdentity(c.value)||typeof r.tag!=='string')continue;
   const tag=decodeGreekTag(r.tag);
   const item={sourceId:a.lid??null,homograph:a.homonyme??null,base:a.base,prefixes,matchingProposals,sourceTag:r.tag,sourceTagId:r.tagId,surface:r.forme,traits:traitsMatch(c,tag)};
   (kind==='direct'?direct:kind==='compound'?compound:other).push(item);
  }
 }
 const status=direct.some(x=>x.traits)?'direct-traits':compound.some(x=>x.traits)?'compound-candidate-traits':direct.length?'direct-lemma-only':compound.length?'compound-candidate-only':other.length?'other-lemma':'not-found';
 return {status,direct,compound,other,certified:false,selected:null};
}
