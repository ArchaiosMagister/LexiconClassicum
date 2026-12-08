// Private/local use only. No PDF text or dictionary article is emitted.
import {readFileSync,writeFileSync,statSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
import {SOURCE,inspect} from '../core.mjs';
import {PAGE_SCHEMA,PAGE_METHOD_V2,MAX_PDF_SIZE,matchPagesDetailed,validatePageIndex,detailedCoverage} from '../page-index.mjs';
const [jsonPath,pdfPath,outPath]=process.argv.slice(2);
if(!jsonPath||!pdfPath||!outPath)throw Error('Uso: node scripts/index-pages.mjs gaffiot.json Gaffiot2016.pdf paginas.json');
if([resolve(jsonPath),resolve(pdfPath)].includes(resolve(outPath)))throw Error('La salida no puede sobrescribir los originales.');
const json=readFileSync(jsonPath);
if(json.length!==SOURCE.bytes||createHash('sha1').update('blob '+json.length+'\0').update(json).digest('hex')!==SOURCE.sha)
  throw Error('El JSON no coincide con la fuente original fijada.');
const rows=JSON.parse(json.toString('utf8'));inspect(rows);
if(statSync(pdfPath).size>MAX_PDF_SIZE)throw Error('El PDF supera el límite local.');
const pdf=readFileSync(pdfPath);
if(pdf.subarray(0,5).toString()!=='%PDF-')throw Error('El archivo no es un PDF.');
// Physical order and form feed separators from Poppler; no OCR or fabricated pages.
const processResult=spawnSync('pdftotext',['-enc','UTF-8','-raw',resolve(pdfPath),'-'],{encoding:'utf8',maxBuffer:256*1024*1024});
if(processResult.error)throw processResult.error;
if(processResult.status!==0)throw Error('pdftotext no pudo extraer el documento: '+processResult.stderr);
const pageTexts=processResult.stdout.split('\f');
if(pageTexts.at(-1)?.trim()==='')pageTexts.pop();
if(!pageTexts.length||!pageTexts.some(p=>p.trim()))throw Error('El PDF no tiene texto extraíble.');
const {pages,evidence,ordered}=matchPagesDetailed(rows,pageTexts);
if(!ordered)throw Error('El PDF no respeta el orden de las coincidencias fuertes.');
const matched=pages.filter(p=>p!==null).length;
if(!matched)throw Error('No se obtuvieron coincidencias; comprueba la edición y la extracción.');
const index=validatePageIndex({schema:PAGE_SCHEMA,method:PAGE_METHOD_V2,dictionarySha:SOURCE.sha,
  pdfSha256:createHash('sha256').update(pdf).digest('hex'),pdfBytes:pdf.length,pageCount:pageTexts.length,pages,evidence});
writeFileSync(outPath,JSON.stringify(index),{flag:'wx'});
console.log(JSON.stringify({pageCount:pageTexts.length,coverage:detailedCoverage(index)},null,2));
console.log('Las ubicaciones estimadas no son coincidencias textuales. Revisar antes de citar.');
