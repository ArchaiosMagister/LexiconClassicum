import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {convertStarDictZip,convertTextBook,serializePrivateConversion,preparePinnedBaillyZip} from '../../experimental/installer/stardict-converter.mjs';
import {readZip,collectStream,crc32} from '../../experimental/installer/bounded-zip.mjs';
import {convertBaillyInWorker} from '../../experimental/installer/stardict-worker-client.mjs';
const py=String.raw`import gzip, struct, sys, zipfile
path, mode = sys.argv[1:]
def book(name, seq, bits, syn):
    heads = ['λόγος','λόγος ²','λόγος']
    articles = ['<b>λόγος</b> I. exemple <i>réf.</i>','II. autre','\ufeffἄλλος']
    payloads = [x.encode('utf-8') for x in articles]
    fmt = '>QI' if bits == 64 else '>II'
    offset = 0
    idx = b''
    for h, data in zip(heads, payloads):
        idx += h.encode('utf-8') + b'\0' + struct.pack(fmt,offset,len(data))
        offset += len(data)
    ifo = ("StarDict's dict ifo file\r\nversion=3.0.0\r\nbookname="+name+"\r\nwordcount=3\r\nidxfilesize="+str(len(idx))+"\r\nidxoffsetbits="+str(bits)+"\r\nsametypesequence="+seq+"\r\nsynwordcount="+str(int(syn))+"\r\ndate=2026.11.30\r\n").encode()
    if name == 'Bailly': ifo = b'\xef\xbb\xbf'+ifo
    yield '.ifo', ifo
    yield '.idx.gz', gzip.compress(idx,mtime=0)
    yield '.dict.dz', gzip.compress(b''.join(payloads),mtime=0)
    if syn: yield '.syn', 'λόγος'.encode()+b'\0'+struct.pack('>I',1)
with zipfile.ZipFile(path,'w',compression=zipfile.ZIP_DEFLATED if mode != 'stored' else zipfile.ZIP_STORED) as z:
    for name, seq, bits, syn in [('Bailly','h',32,True),('biblio.2020','x',64,False)]:
        for suffix, data in book(name,seq,bits,syn): z.writestr('bailly/'+name+suffix,data)
    z.writestr('bailly/Bailly LICENCE.txt','CC BY-NC-ND 4.0\r\n© Synthetic fixture')
    if mode=='bad-path': z.writestr('../outside','x')
    if mode=='duplicate': z.writestr('bailly/Bailly LICENCE.txt','different')
`;
function runPython(args){const r=spawnSync('python3',args,{encoding:'utf8'});assert.equal(r.status,0,r.stderr);return r.stdout;}
async function fixture(mode,fn){
 const dir=mkdtempSync(join(tmpdir(),'lexicon-stardict-')),zip=join(dir,'fixture.zip'),json=join(dir,'reference.json');
 try{runPython(['-c',py,zip,mode]);await fn(new Uint8Array(readFileSync(zip)),zip,json);}finally{rmSync(dir,{recursive:true,force:true});}
}
const reference=fileURLToPath(new URL('../../scripts/convert-bailly.py',import.meta.url));
test('CRC32 standard vector',()=>assert.equal(crc32(new TextEncoder().encode('123456789')),0xcbf43926));
for(const mode of ['deflate','stored'])test('browser converter is byte-identical to reference Python for '+mode+' ZIP, two books, UTF8, homographs, 64-bit offsets, licence and gzip/dictzip',async()=>{
 await fixture(mode,async (bytes,zip,json)=>{
  runPython([reference,zip,json]);const out=await convertStarDictZip(bytes);
  const js=serializePrivateConversion(out);
  assert.deepEqual(Buffer.from(js),readFileSync(json));
  assert.equal(out.entries[0].head,'λόγος');assert.equal(out.entries[2].fields[0].text,'\ufeffἄλλος');
  assert.equal(out.audit.homograph_groups,1);assert.equal(out.audit.numbered_base_groups,1);
  assert.equal(out.bibliography.language,'und');assert.equal(out.synonyms[0].ordinal,1);
 });
});
test('reject unsafe archive paths and duplicate entries',async()=>{
 for(const mode of ['bad-path','duplicate'])await fixture(mode,async bytes=>assert.throws(()=>readZip(bytes)));
});
test('reject truncation, corrupt CRC or overlapping/invalid ZIP structures',async()=>{
 await fixture('stored',async bytes=>{
  assert.throws(()=>readZip(bytes.slice(0,-1)));
  const copy=bytes.slice(),v=new DataView(copy.buffer);
  const nameLength=v.getUint16(26,true),extra=v.getUint16(28,true);copy[30+nameLength+extra]^=1;
  const zip=readZip(copy);await assert.rejects(()=>zip.read(zip.members[0].path),/integrity/);
 });
});
test('expansion and member limits, bounded stream and cancellation',async()=>{
 await fixture('stored',async bytes=>assert.throws(()=>readZip(bytes,{limits:{archive:1e6,expanded:10,member:10,entries:100}})));
 await assert.rejects(()=>collectStream(new Blob([new Uint8Array(10)]).stream(),{limit:5}));
 const controller=new AbortController();controller.abort();await assert.rejects(()=>collectStream(new Blob(['x']).stream(),{limit:1,signal:controller.signal}));
});
test('actual production entry point rejects every unpinned ZIP before conversion',async()=>{
 await fixture('stored',async bytes=>assert.rejects(()=>preparePinnedBaillyZip(new Blob([bytes])),/pinned original/));
});
test('unknown field sequence rejected and dictionary spans must be fully covered',async()=>{
 const enc=new TextEncoder(),head=enc.encode('λόγος'),idx=new Uint8Array(head.length+9);idx.set(head);new DataView(idx.buffer).setUint32(head.length+5,1);
 const ifo=seq=>enc.encode("StarDict's dict ifo file\nversion=3.0.0\nbookname=Test\nwordcount=1\nidxfilesize="+idx.length+"\nsametypesequence="+seq);
 await assert.rejects(()=>convertTextBook(ifo('mP'),idx,enc.encode('x')),/Unsupported/);
 await assert.rejects(()=>convertTextBook(ifo('h'),idx,enc.encode('xy')),/Unindexed/);
 await assert.rejects(()=>convertTextBook(ifo('h'),idx,new Uint8Array([255])));
});
test('worker client terminates on cancellation and rejects stale or invalid results',async()=>{
 let instance;class FakeWorker{constructor(){instance=this;this.events=new Map();this.terminated=false;}addEventListener(k,f){this.events.set(k,f);}postMessage(data){this.sent=data;}terminate(){this.terminated=true;}send(data){this.events.get('message')({data});}}
 const c=new AbortController(),pending=convertBaillyInWorker(new Blob(['x']),{signal:c.signal,workerFactory:()=>new FakeWorker()});
 instance.send({id:'stale',type:'result',file:new Blob(['bad'])});c.abort();await assert.rejects(()=>pending);assert.equal(instance.terminated,true);
 const next=convertBaillyInWorker(new Blob(['x']),{workerFactory:()=>new FakeWorker()});instance.send({id:instance.sent.id,type:'result',file:'not blob'});await assert.rejects(()=>next);assert.equal(instance.terminated,true);
});
