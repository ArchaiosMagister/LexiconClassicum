// Lossless private StarDict conversion for the two pinned Bailly text books.
// Reference: scripts/convert-bailly.py. Unsupported fields are rejected, not guessed.
import {BAILLY_PIN,sha256} from '../../bailly-install.mjs';
import {readZip,inflateBounded,checkAbort,ZIP_LIMITS} from './bounded-zip.mjs';
const SOURCE='https://chaerephon.e-monsite.com/pages/litterature/grec-ancien/bailly2020.html';
const utf8=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}),encode=new TextEncoder();
const require=(ok,msg)=>{if(!ok)throw Error(msg);};
const eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const sha=bytes=>sha256(bytes);
const progress=(fn,phase,completed,total)=>fn?.({phase,completed,total});
function metadata(raw){
  const lines=utf8.decode(raw).replace(/^\uFEFF/u,'').split(/\r\n|[\n\r\v\f\u001c-\u001e\u0085\u2028\u2029]/u);
  require(lines[0]==="StarDict's dict ifo file",'Invalid IFO header');
  const meta=Object.create(null);
  for(const line of lines.slice(1)){if(!line.trim())continue;const i=line.indexOf('='),key=line.slice(0,i);
    require(i>0&&!Object.hasOwn(meta,key)&&!/^(?:0|[1-9]\d*)$/u.test(key),'Invalid or duplicate IFO field');meta[key]=line.slice(i+1);}
  require(['2.4.2','3.0.0'].includes(meta.version)&&Boolean(meta.bookname),'Unsupported IFO');
  return meta;
}
function number(meta,name,fallback){
  const s=meta[name]??fallback;require(typeof s==='string'&&/^\d+$/u.test(s)&&Number.isSafeInteger(Number(s)),'Invalid IFO number: '+name);return Number(s);
}
function records(bytes,bits,synonym=false){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),size=synonym?4:bits===64?12:8;
  const out=[];let pos=0;
  while(pos<bytes.length){
    const end=bytes.indexOf(0,pos);require(end>pos&&end+1+size<=bytes.length,'Truncated index record');
    const raw=bytes.subarray(pos,end),head=utf8.decode(raw);require(eq(encode.encode(head),raw),'Lossy index head');
    const p=end+1;
    if(synonym)out.push([head,view.getUint32(p)]);
    else{
      const big=bits===64?view.getBigUint64(p):BigInt(view.getUint32(p));
      require(big<=BigInt(Number.MAX_SAFE_INTEGER),'Offset too large');
      out.push([head,Number(big),view.getUint32(p+(bits===64?8:4))]);
    }
    pos=end+1+size;
  }
  return out;
}
function increment(map,k){map.set(k,(map.get(k)??0)+1);}
function countGroups(map){const values=[...map.values()].filter(n=>n>1);return [values.length,values.reduce((a,b)=>a+b,0)];}
export async function convertTextBook(ifo,idx,data,syn=null,{signal,onProgress}={}){
  checkAbort(signal);const meta=metadata(ifo),bits=number(meta,'idxoffsetbits','32'),sequence=meta.sametypesequence??'';
  require([32,64].includes(bits)&&(bits===32||meta.version==='3.0.0'),'Invalid offset width');
  // The actual Bailly 4.8 uses one h field, bibliography one x field.
  // Never synthesize a translation or discard unsupported field types.
  require(['h','x'].includes(sequence),'Unsupported StarDict field sequence; use reference converter');
  require(number(meta,'idxfilesize')===idx.length,'Index byte count mismatch');
  const rows=records(idx,bits),aliases=records(syn??new Uint8Array(),32,true);
  require(rows.length>0&&rows.length===number(meta,'wordcount'),'Word count mismatch');
  require(aliases.length===number(meta,'synwordcount','0')&&aliases.every(([,target])=>target<rows.length),'Invalid synonym table');
  const spans=[],heads=new Map(),bases=new Map(),entries=[];let marked=0,empty=0;
  for(const [head,offset,size] of rows){
    require(offset<=data.length&&size<=data.length-offset,'Out-of-range article');
    spans.push([offset,offset+size]);increment(heads,head);
    const m=head.match(/\s+([⁰¹²³⁴⁵⁶⁷⁸⁹]+)$/u);if(m)marked++;
    increment(bases,(m?head.slice(0,m.index):head).normalize('NFC'));if(!size)empty++;
  }
  spans.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);let covered=0;
  for(const [start,end] of spans){require(start<=covered,'Unindexed dictionary bytes');covered=Math.max(covered,end);}
  require(covered===data.length,'Unindexed final dictionary bytes');
  for(let i=0;i<rows.length;i+=128){
    checkAbort(signal);
    const batch=rows.slice(i,i+128);
    const out=await Promise.all(batch.map(async ([head,offset,size],j)=>{
      const payload=data.subarray(offset,offset+size),text=utf8.decode(payload);
      require(eq(encode.encode(text),payload),'Lossy article');
      return {ordinal:i+j,head,offset,size,sha256:await sha(payload),fields:[{type:sequence,text}]};
    }));
    entries.push(...out);progress(onProgress,'articles',entries.length,rows.length);
  }
  checkAbort(signal);
  const [homographGroups,homographRecords]=countGroups(heads),[baseGroups,baseRecords]=countGroups(bases);
  const sourceFiles=Object.create(null);
  for(const [key,bytes] of [['ifo',ifo],['idx',idx],['dict',data],...(syn===null?[]:[['syn',syn]])])sourceFiles[key]={size:bytes.length,sha256:await sha(bytes)};
  return {schema:'lexicon-classicum/stardict-1',language:'grc',source_url:SOURCE,ifo_text:utf8.decode(ifo),metadata:meta,
    source_files:sourceFiles,entries,synonyms:aliases.map(([head,ordinal])=>({head,ordinal})),
    audit:{entries:entries.length,unique_heads:heads.size,homograph_groups:homographGroups,homograph_records:homographRecords,
      superscript_marked_heads:marked,numbered_base_groups:baseGroups,numbered_base_records:baseRecords,synonyms:aliases.length,
      dictionary_bytes:data.length,covered_bytes:covered,roundtrip_entries:entries.length,field_types:{[sequence]:entries.length},empty_articles:empty}};
}
export async function convertStarDictZip(bytes,{signal,onProgress}={}){
  checkAbort(signal);const archive=readZip(bytes),names=archive.members.map(m=>m.path),ifos=names.filter(n=>n.toLowerCase().endsWith('.ifo')&&!n.split('/').at(-1).startsWith('._'));
  require(ifos.length>0&&ifos.length<=2,'Unexpected dictionary count');
  const books=new Map(),read=name=>archive.read(name,{signal});let totalExpanded=0;
  const bounded=async(name)=>{
    const raw=await read(name),result=/\.(?:gz|dz)$/u.test(name)?await inflateBounded(raw,'gzip',{limit:ZIP_LIMITS.member,signal}):raw;
    totalExpanded+=result.length;require(totalExpanded<=ZIP_LIMITS.expanded,'StarDict expanded byte limit exceeded');return result;
  };
  for(const ifo of ifos){
    const raw=await bounded(ifo),meta=metadata(raw);
    require(!books.has(meta.bookname),'Duplicate dictionary book');books.set(meta.bookname,{ifo,raw});
  }
  if(books.size===2)require(books.has('Bailly')&&books.has('biblio.2020'),'Unexpected dictionary names');
  async function load(book){
    const {ifo,raw}=book,stem=ifo.slice(0,-4);
    async function pick(suffixes,optional=false){
      const matches=suffixes.map(s=>stem+s).filter(n=>names.includes(n));
      if(optional&&!matches.length)return null;
      require(matches.length===1,'Missing or ambiguous StarDict member: '+stem);return bounded(matches[0]);
    }
    const idx=await pick(['.idx','.idx.gz']),dict=await pick(['.dict','.dict.dz','.dict.gz']),syn=await pick(['.syn','.syn.gz'],true);
    const result=await convertTextBook(raw,idx,dict,syn,{signal,onProgress});result.source_stem=stem;return result;
  }
  const main=await load(books.size===1?[...books.values()][0]:books.get('Bailly'));
  if(books.size===2){main.bibliography=await load(books.get('biblio.2020'));main.bibliography.language='und';}
  const licenseNames=names.filter(n=>n.toLowerCase().endsWith('.txt')&&/licen[cs]e/iu.test(n.split('/').at(-1)));
  main.license_files=[];
  for(const path of licenseNames){const raw=await bounded(path),text=utf8.decode(raw);require(eq(encode.encode(text),raw),'Lossy license file');main.license_files.push({path,sha256:await sha(raw),text});}
  main.archive_members=archive.members;main.archive_sha256=await sha(bytes);checkAbort(signal);
  return main;
}
export function serializePrivateConversion(value){return encode.encode(JSON.stringify(value)+'\n');}
export async function preparePinnedBaillyZip(blob,{signal,onProgress}={}){
  require(blob instanceof Blob&&blob.size>0&&blob.size<=ZIP_LIMITS.archive,'Invalid Bailly ZIP size');
  checkAbort(signal);progress(onProgress,'verify-archive',0,blob.size);
  const bytes=new Uint8Array(await blob.arrayBuffer());checkAbort(signal);
  require(await sha(bytes)===BAILLY_PIN.archiveSha256,'Bailly ZIP does not match the pinned original edition');
  progress(onProgress,'verify-archive',blob.size,blob.size);
  const value=await convertStarDictZip(bytes,{signal,onProgress});
  require(value.metadata?.bookname==='Bailly'&&value.metadata.date===BAILLY_PIN.date&&value.entries.length===BAILLY_PIN.entries&&value.bibliography?.metadata?.bookname==='biblio.2020'&&value.bibliography.entries.length===BAILLY_PIN.bibliography&&value.license_files.length>0,'Wrong Bailly archive contents');
  const json=serializePrivateConversion(value);
  progress(onProgress,'verify-conversion',0,json.length);checkAbort(signal);
  require(json.length===BAILLY_PIN.bytes&&await sha(json)===BAILLY_PIN.sha256,'Local conversion differs from the verified reference; import the original verified JSON instead');
  checkAbort(signal);progress(onProgress,'verify-conversion',json.length,json.length);
  return new Blob([json],{type:'application/json'});
}
