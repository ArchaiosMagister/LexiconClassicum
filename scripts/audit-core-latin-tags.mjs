// Read pinned Collatinus's own morphology table without initializing the engine.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {verifyCollatinus} from './collatinus-assets.mjs';
import {fileURLToPath} from 'node:url';
import {parseMorphology} from '../lexicon-contract.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
await verifyCollatinus(root);
const context=vm.createContext({});context.window=context;
vm.runInContext(await readFile(new URL('../vendor/collatinus/datos.js',import.meta.url),'utf8'),context,{filename:'datos.js'});
const path=Object.keys(context.EXDATA??{}).find(p=>p.endsWith('/extra.json'));
assert.ok(path,'Missing original morphology table');
const extra=JSON.parse(context.EXDATA[path]);
const rows=extra.morphos,english=extra.morphos_en;
assert.ok(Array.isArray(rows)&&rows.length>400);assert.equal(rows.length,english.length);
const result={tags:rows.length,rawLabelsPreserved:0,nonemptyEnglish:0,withStructuredTraits:0,withoutStructuredTraits:[],traitCounts:{},sourceRun:'local-pinned'};
for(let i=0;i<rows.length;i++){
 const raw=rows[i],tag=english[i],parsed=parseMorphology(raw);
 assert.equal(parsed.raw,raw);result.rawLabelsPreserved++;
 if(tag)result.nonemptyEnglish++;
 const fields=['grammaticalCases','genders','numbers','persons','tenses','moods','voices','degrees'];
 const found=fields.filter(f=>parsed[f].length);
 for(const f of found)result.traitCounts[f]=(result.traitCounts[f]??0)+1;
 if(found.length)result.withStructuredTraits++;else result.withoutStructuredTraits.push({id:i+1,raw,tag});
}
console.log(JSON.stringify(result,null,2));
