import test from 'node:test';
import assert from 'node:assert/strict';
import {PDFJS_VERSION,validatePdfManifest,extractPageText,verifyKnownPdf} from '../pdf-runtime.mjs';
const manifest={version:PDFJS_VERSION,entries:['pdf.mjs','pdf.worker.mjs','LICENSE','cmaps/a.bcmap'].map(path=>({path,bytes:100,sha256:'a'.repeat(64)}))};
test('PDF viewer validates package version and resource allowlist',()=>{
  assert.equal(validatePdfManifest(manifest),manifest);
  assert.throws(()=>validatePdfManifest({...manifest,version:'other'}));
  assert.throws(()=>validatePdfManifest({...manifest,entries:manifest.entries.slice(1)}));
  assert.throws(()=>validatePdfManifest({...manifest,entries:[...manifest.entries,manifest.entries[0]]}));
  assert.throws(()=>validatePdfManifest({...manifest,entries:[...manifest.entries.slice(0,3),{...manifest.entries[3],path:'other.mjs'}]}));
});
test('PDF text extraction handles stream chunks without async iteration',async()=>{
  const page={streamTextContent(){return new ReadableStream({start(c){c.enqueue({items:[{str:'lĕ'},{str:'go',hasEOL:true}]});c.enqueue({items:[{str:'lire '},{str:'un texte'}]});c.close();}});}};
  assert.equal(await extractPageText(page),'lĕgo\nlire un texte');
});
test('single PDF indexing rejects a different file before loading the renderer',async()=>{
  await assert.rejects(verifyKnownPdf(new Blob(['%PDF-fake'])),/cotejada|enlazado/);
});
