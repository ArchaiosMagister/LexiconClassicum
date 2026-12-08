// Diagnostic for the original edition: fetch a public copy, check the text layer
// and report only aggregate match coverage. No PDF, text or index is uploaded.
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {SOURCE,inspect} from '../core.mjs';
import {PDF_SOURCES,MAX_PDF_SIZE,matchPages,pageCoverage,PAGE_SCHEMA,PAGE_METHOD} from '../page-index.mjs';
const tmp=await mkdtemp(join(tmpdir(),'gaffiot-pdf-probe-'));
const run=(cmd,args,maxBuffer=256*1024*1024)=>{
  const result=spawnSync(cmd,args,{encoding:'utf8',maxBuffer,timeout:180000});
  if(result.error)throw result.error;
  if(result.status!==0)throw Error(cmd+' exited '+result.status);
  return result.stdout;
};
async function download(url,limit){
  const res=await fetch(url,{signal:AbortSignal.timeout(90000),redirect:'follow'});
  if(!res.ok)throw Error('HTTP '+res.status);
  if(Number(res.headers.get('content-length'))>limit)throw Error('File too large');
  const chunks=[];let total=0;
  for await(const chunk of res.body){
    total+=chunk.length;if(total>limit)throw Error('File too large');
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks,total);
}
const normalize=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
function editionEvidence(text){
  const s=normalize(text);
  return {gaffiot:/gaffiot/.test(s),komarov:/komarov/.test(s),greco:/greco/.test(s),year:/2016/.test(s)};
}
function pagesOf(text){const pages=text.split('\f');if(pages.at(-1)?.trim()==='')pages.pop();return pages;}
try{
  const json=await download(SOURCE.url,SOURCE.bytes);
  if(json.length!==SOURCE.bytes||createHash('sha1').update('blob '+json.length+'\0').update(json).digest('hex')!==SOURCE.sha)throw Error('Gaffiot JSON digest mismatch');
  const rows=JSON.parse(json.toString('utf8'));inspect(rows);
  const targets=process.argv[2]?[resolve(process.argv[2])]:PDF_SOURCES;
  let best=null;
  for(const source of targets){
    try{
      const pdf=process.argv[2]?await readFile(source):await download(source,MAX_PDF_SIZE);
      if(pdf.length>MAX_PDF_SIZE||pdf.subarray(0,5).toString()!=='%PDF-')throw Error('Not a valid PDF candidate');
      const path=join(tmp,'source.pdf');await writeFile(path,pdf);
      const info=run('pdfinfo',[path],1024*1024);
      const pageCount=Number(info.match(/^Pages:\s+(\d+)/m)?.[1]);
      if(!Number.isInteger(pageCount)||pageCount<1000||pageCount>2500)throw Error('Unexpected page count');
      const opening=run('pdftotext',['-f','1','-l','15','-enc','UTF-8','-raw',path,'-']);
      const evidence=editionEvidence(opening);
      if(!Object.values(evidence).every(Boolean))throw Error('Edition evidence incomplete: '+JSON.stringify(evidence));
      const pageTexts=pagesOf(run('pdftotext',['-enc','UTF-8','-raw',path,'-']));
      if(pageTexts.length!==pageCount)throw Error('Extracted page count differs from PDF');
      if(!pageTexts.some(p=>p.trim()))throw Error('No extractable text');
      const pages=matchPages(rows,pageTexts);
      const index={schema:PAGE_SCHEMA,method:PAGE_METHOD,dictionarySha:SOURCE.sha,pdfSha256:createHash('sha256').update(pdf).digest('hex'),pdfBytes:pdf.length,pageCount,pages};
      const coverage=pageCoverage(index);
      let descending=0,previous=0;
      for(const page of pages){if(page===null)continue;if(page<previous)descending++;previous=page;}
      best={source:process.argv[2]?'local PDF':source,sha256:index.pdfSha256,bytes:pdf.length,pageCount,evidence,coverage,descending};
      console.log(JSON.stringify(best,null,2));
      if(!coverage.matched)throw Error('No textual anchors found');
      // Record only metadata and diagnostics; do not emit derived dictionary data.
      break;
    }catch(error){best=null;console.error('Candidate unavailable or unverified: '+source+' — '+String(error.message??error));}
  }
  if(!best)throw Error('No usable 2016 PDF was obtained. Supply a local original to repeat the probe.');
}finally{await rm(tmp,{recursive:true,force:true});}
