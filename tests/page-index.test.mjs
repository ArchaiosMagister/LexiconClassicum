import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {SOURCE} from '../core.mjs';
import {PAGE_SCHEMA,PAGE_METHOD,PAGE_METHOD_V2,articleAnchor,matchPages,matchPagesDetailed,validatePageIndex,pageFor,pageCoverage,pageEvidence,pageRange,detailedCoverage,verifyPageBundle,splitPdfBytes,rebuildPdf,PDF_CHUNK_BYTES} from '../page-index.mjs';
const row=(latin,french)=>({latin,french});
const r1=row('1 lĕgo,','lire attentivement les mots de ce passage dans le livre ancien');
const r2=row('2 lĕgo,','envoyer une personne pour une mission officielle au nom du sénat');
const r3=row('nox','la nuit');
test('unique head and beginning are matched by physical page; short articles omitted',()=>{
  const pages=['préface','1 lego lire attentivement les mots de ce passage dans le livre ancien',
    '2 lego envoyer une personne pour une mission officielle au nom du sénat'];
  assert.deepEqual(matchPages([r1,r2,r3],pages),[2,3,null]);
  assert.equal(articleAnchor(r3),null);
});
test('repeated anchors across pages and duplicate dictionary entries are not assigned',()=>{
  const t='1 lego lire attentivement les mots de ce passage dans le livre';
  assert.deepEqual(matchPages([r1],[t,t]),[null]);
  assert.deepEqual(matchPages([r1,r1],[t]),[null,null]);
  assert.deepEqual(matchPages([r1],['1 lego lire attentivement les mots','de ce passage dans le livre']),[null]);
});
const pdf=new Blob(['%PDF-fake test fixture'],{type:'application/pdf'});
const hash=createHash('sha256').update('%PDF-fake test fixture').digest('hex');
const index={schema:PAGE_SCHEMA,method:PAGE_METHOD,dictionarySha:SOURCE.sha,pdfSha256:hash,pdfBytes:pdf.size,pageCount:3,pages:[2,null]};
test('index rejects wrong dictionary, impossible pages and incorrect PDF hash',async()=>{
  assert.equal(validatePageIndex(index),index);
  assert.equal(pageFor(index,0,2),2);
  assert.equal(pageFor(index,1,2),null);
  assert.equal(pageFor(index,0,3),null);
  assert.throws(()=>validatePageIndex({...index,dictionarySha:'other'}));
  assert.throws(()=>validatePageIndex({...index,pages:[4]}));
  assert.throws(()=>validatePageIndex({...index,pages:['2']}));
  assert.equal((await verifyPageBundle(index,pdf)).pdf,pdf);
  await assert.rejects(verifyPageBundle({...index,pdfSha256:'0'.repeat(64)},pdf),/huella/);
  await assert.rejects(verifyPageBundle(index,new Blob(['other'])),/no coincide/);
});

test('coverage uses actual matched ordinals rather than guessed pages',()=>{
  assert.deepEqual(pageCoverage(index),{matched:1,total:2,percent:50});
  assert.deepEqual(pageCoverage({...index,pages:[null,null]}),{matched:0,total:2,percent:0});
});

test('short anchors are corroborated; same-page interpolation is explicitly estimated',()=>{
  const rows=[r1,row('nox','la nuit'),row('xyz','absent'),r2];
  const text='1 lego lire attentivement les mots de ce passage dans le livre ancien nox la nuit 2 lego envoyer une personne pour une mission officielle au nom du sénat';
  const detail=matchPagesDetailed(rows,[text]);
  assert.deepEqual(detail.pages,[1,1,1,1]);
  assert.deepEqual(detail.evidence,['direct','corroborated','estimated','direct']);
  const mixed={...index,method:PAGE_METHOD_V2,pages:detail.pages,evidence:detail.evidence};
  assert.deepEqual(detailedCoverage(mixed),{direct:2,corroborated:1,estimated:1,unmatched:0,total:4});
  assert.equal(pageEvidence(mixed,2,4),'estimated');
  assert.throws(()=>validatePageIndex({...mixed,evidence:['direct']}));
});
test('ambiguous short references across pages remain unresolved',()=>{
  const rows=[r1,row('nox','la nuit'),r2];
  const detail=matchPagesDetailed(rows,['1 lego lire attentivement les mots de ce passage dans le livre ancien nox la nuit','nox la nuit 2 lego envoyer une personne pour une mission officielle au nom du sénat']);
  assert.deepEqual(detail.pages,[1,null,2]);
  assert.deepEqual(detail.evidence,['direct',null,'direct']);
});
test('inversions in direct anchors disable contextual estimates',()=>{
  const detail=matchPagesDetailed([r1,row('nox','la nuit'),r2],['2 lego envoyer une personne pour une mission officielle au nom du sénat','1 lego lire attentivement les mots de ce passage dans le livre ancien']);
  assert.equal(detail.ordered,false);
  assert.deepEqual(detail.pages,[2,null,1]);
});

test('PDF persistence splits and restores byte-identical data without storing File or Blob',async()=>{
  const first=new Uint8Array(PDF_CHUNK_BYTES);first.set(new TextEncoder().encode('%PDF-'));
  first[first.length-1]=91;
  const source=new Blob([first,new Uint8Array([5,6,7])],{type:'application/pdf'});
  const meta={...index,pdfBytes:source.size,pdfSha256:createHash('sha256').update(new Uint8Array(await source.arrayBuffer())).digest('hex')};
  const chunks=await splitPdfBytes(source);
  assert.deepEqual(chunks.map(x=>x.byteLength),[PDF_CHUNK_BYTES,3]);
  const restored=rebuildPdf(meta,chunks);
  assert.equal(restored.size,source.size);
  assert.equal(createHash('sha256').update(new Uint8Array(await restored.arrayBuffer())).digest('hex'),meta.pdfSha256);
  assert.throws(()=>rebuildPdf(meta,chunks.slice(0,1)));
  assert.throws(()=>rebuildPdf(meta,[chunks[0],new ArrayBuffer(4)]));
});

test('unmatched entries get only a bounded neighboring page interval',()=>{
  const mixed={...index,method:PAGE_METHOD_V2,pageCount:20,pages:[2,2,null,3,4,null,18,null],evidence:['direct','estimated',null,'corroborated','direct',null,'direct',null]};
  assert.deepEqual(pageRange(mixed,2,8),{from:2,to:3});
  assert.equal(pageRange(mixed,1,8),null);
  assert.equal(pageRange(mixed,5,8),null);
  assert.equal(pageRange(mixed,7,8),null);
});
