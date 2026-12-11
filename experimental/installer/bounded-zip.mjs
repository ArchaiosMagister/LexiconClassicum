// Private bounded ZIP reader. No file-system extraction, network or third-party code.
// Only traditional single-disk ZIP (stored or raw-deflate), no ZIP64/encryption.
export const ZIP_LIMITS=Object.freeze({archive:128*1024*1024,expanded:192*1024*1024,member:96*1024*1024,entries:1024});
const require=(ok,msg)=>{if(!ok)throw Error(msg);};
const utf8=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true});
const table=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
export function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=table[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
export function checkAbort(signal){if(signal?.aborted)throw signal.reason??new DOMException('Aborted','AbortError');}
export async function collectStream(stream,{limit,expected,signal,onProgress}={}){
  require(Number.isSafeInteger(limit)&&limit>=0&&stream?.getReader,'Invalid bounded stream');
  const reader=stream.getReader(),chunks=[];let total=0;
  const abort=()=>{reader.cancel(signal.reason).catch(()=>{});};
  if(signal)signal.addEventListener('abort',abort,{once:true});
  try{checkAbort(signal);while(true){const {done,value}=await reader.read();checkAbort(signal);if(done)break;
    require(value instanceof Uint8Array,'Non-byte stream');
    total+=value.byteLength;require(total<=limit,'Byte limit exceeded');chunks.push(value);
    onProgress?.(total,expected??null);
  }require(expected===undefined||total===expected,'Byte length mismatch');
  const out=new Uint8Array(total);let offset=0;for(const chunk of chunks){out.set(chunk,offset);offset+=chunk.length;}return out;
  }catch(e){try{await reader.cancel();}catch{}throw e;}finally{signal?.removeEventListener('abort',abort);reader.releaseLock();}
}
export async function inflateBounded(bytes,format,{limit,expected,signal}={}){
  checkAbort(signal);
  require(typeof DecompressionStream==='function','Browser decompression unavailable; use verified local JSON');
  let stream;try{stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream(format));}catch{throw Error('Unsupported compression; use verified local JSON');}
  return collectStream(stream,{limit,expected,signal});
}
function safeName(name){return name.length>0&&name.length<=512&&!/[\0\\]/u.test(name)&&!name.startsWith('/')&&!/^[A-Za-z]:/u.test(name)&&name.replace(/\/$/u,'').split('/').every(p=>p&&p!=='.'&&p!=='..');}
function decodeName(bytes,flags){require((flags&0x800)||bytes.every(b=>b<128),'Unsupported ZIP filename encoding');const name=utf8.decode(bytes);require(safeName(name),'Unsafe ZIP member name');return name;}
function equal(a,b){return a.length===b.length&&a.every((x,i)=>x===b[i]);}
export function readZip(bytes,{limits=ZIP_LIMITS}={}){
  require(bytes instanceof Uint8Array&&bytes.length>=22&&bytes.length<=limits.archive,'Invalid ZIP size');
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),u16=p=>v.getUint16(p,true),u32=p=>v.getUint32(p,true);
  let eocd=-1;
  for(let p=bytes.length-22;p>=Math.max(0,bytes.length-22-65535);p--)if(u32(p)===0x06054b50&&p+22+u16(p+20)===bytes.length){eocd=p;break;}
  require(eocd>=0,'ZIP end directory not found');
  const count=u16(eocd+10),cdSize=u32(eocd+12),cdOffset=u32(eocd+16);
  require(u16(eocd+4)===0&&u16(eocd+6)===0&&u16(eocd+8)===count&&count>0&&count<=limits.entries&&cdOffset+cdSize===eocd,'Unsupported ZIP directory');
  const entries=[],names=new Set(),ranges=[];let total=0,p=cdOffset;
  for(let i=0;i<count;i++){
    require(p+46<=eocd&&u32(p)===0x02014b50,'Invalid ZIP central header');
    const flags=u16(p+8),method=u16(p+10),crc=u32(p+16),compressed=u32(p+20),size=u32(p+24),nl=u16(p+28),xl=u16(p+30),cl=u16(p+32),disk=u16(p+34),external=u32(p+38),local=u32(p+42),next=p+46+nl+xl+cl;
    require(next<=eocd&&nl>0&&disk===0&&(flags&~0x080e)===0&&[0,8].includes(method),'Unsupported ZIP member');
    require(compressed!==0xffffffff&&size!==0xffffffff&&local!==0xffffffff,'ZIP64 unsupported');
    const raw=bytes.subarray(p+46,p+46+nl),name=decodeName(raw,flags),directory=name.endsWith('/');
    require(!names.has(name),'Duplicate ZIP member');names.add(name);
    // Unix symlinks are never accepted. No writes to arbitrary paths.
    require(((external>>>16)&0xf000)!==0xa000,'ZIP symlink unsupported');
    require(size<=limits.member&&(!directory||size===0),'ZIP member exceeds limit');
    total+=size;require(total<=limits.expanded,'ZIP expansion limit exceeded');
    require(local+30<=cdOffset&&u32(local)===0x04034b50,'Invalid ZIP local header');
    const lf=u16(local+6),lm=u16(local+8),ln=u16(local+26),lx=u16(local+28),start=local+30+ln+lx,end=start+compressed;
    require(lf===flags&&lm===method&&start<=cdOffset&&end<=cdOffset&&equal(raw,bytes.subarray(local+30,local+30+ln)),'ZIP local/central mismatch');
    let recordEnd=end;
    if(flags&8){
      // Data descriptor may optionally have its own signature.
      let d=end;require(d+12<=cdOffset,'Truncated ZIP descriptor');
      if(u32(d)===0x08074b50&&d+16<=cdOffset&&u32(d+4)===crc)d+=4;
      require(d+12<=cdOffset&&u32(d)===crc&&u32(d+4)===compressed&&u32(d+8)===size,'Invalid ZIP descriptor');recordEnd=d+12;
    }else require(u32(local+14)===crc&&u32(local+18)===compressed&&u32(local+22)===size,'ZIP local size/CRC mismatch');
    require(method!==0||compressed===size,'Stored ZIP size mismatch');
    ranges.push([local,recordEnd]);entries.push({name,directory,size,compressed,crc,method,start,end});p=next;
  }
  require(p===eocd,'Unexpected ZIP directory bytes');
  ranges.sort((a,b)=>a[0]-b[0]);for(let i=1;i<ranges.length;i++)require(ranges[i-1][1]<=ranges[i][0],'Overlapping ZIP members');
  const byName=new Map(entries.map(e=>[e.name,e]));
  return Object.freeze({members:entries.filter(e=>!e.directory).map(e=>({path:e.name,size:e.size,crc32:e.crc.toString(16).padStart(8,'0')})),
    async read(name,{signal}={}){
      checkAbort(signal);const e=byName.get(name);require(e&&!e.directory,'ZIP member missing');
      const raw=bytes.subarray(e.start,e.end),out=e.method===0?raw.slice():await inflateBounded(raw,'deflate-raw',{limit:e.size,expected:e.size,signal});
      checkAbort(signal);require(out.length===e.size&&crc32(out)===e.crc,'ZIP member integrity failed');return out;
    }
  });
}
