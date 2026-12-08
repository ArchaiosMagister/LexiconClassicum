// Real corpus validation. Only aggregate counts, no redistributed entries.
import assert from 'node:assert/strict';
import {makeEnunciation,copyPayload} from '../reading-tools.mjs';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {SOURCE,inspect,key,buildIndex,parseGaffiotMarkup,makeSections,flattenSections,splitEditorialBlocks,splitCitations,crossReferenceTarget} from '../core.mjs';
const source=process.argv[2]?await readFile(process.argv[2]):Buffer.from(await (async()=>{
  const response=await fetch(SOURCE.url,{signal:AbortSignal.timeout(120000)});
  if(!response.ok)throw Error('Gaffiot download HTTP '+response.status);
  return response.arrayBuffer();
})());
assert.equal(source.length,SOURCE.bytes);
assert.equal(createHash('sha1').update('blob '+source.length+'\0').update(source).digest('hex'),SOURCE.sha);
const rows=JSON.parse(source.toString('utf8'));inspect(rows);
const index=buildIndex(rows),commands=new Map(),unresolved=new Set();
let indexed=0,refs=0,resolved=0,quotes=0,glosses=0,missingHeads=0,teacher=0,withGrammar=0,withLigatures=0;
const verifiedModels=new Map([['amo','amo, amavi, amatum (1ª)'],['moneo','moneo, monui, monitum (2ª)'],['mitto','mitto, misi, missum (3ª)'],['audio','audio, audivi, auditum (4ª)'],['1 capio','capio, cepi, captum (mx.)'],['proficiscor','proficiscor, profectus sum (3ª)'],['audeo','audeo, ausus sum (2ª)'],['1 sum','sum, fui – (irr.)'],['possum','possum, potui – (irr.)'],['timeo','timeo, timui – (2ª)'],['fero','fero, tuli, latum (irr.)'],['fio','fio, factus sum (irr.)']]);
const verifiedSeen=new Set();
function visit(tokens){
  for(const t of tokens)if(t.type==='command'){
    commands.set(t.name,(commands.get(t.name)??0)+1);
    const target=crossReferenceTarget(t);
    if(target){refs++;if(index.search(target,[],70,{exactOnly:true}).hits.length)resolved++;else unresolved.add(key(target));}
    visit(t.children);
  }
}
function sectionAudit(section){
  const blocks=splitEditorialBlocks(section.tokens);
  assert.deepEqual(blocks.flatMap(b=>b.boundary?[b.boundary,...b.tokens]:b.tokens),section.tokens);
  for(const block of blocks){
    const runs=splitCitations(block.tokens);assert.deepEqual(runs.flatMap(r=>r.tokens),block.tokens);
    for(const run of runs)if(run.kind==='citation'){quotes++;if(run.gloss.length)glosses++;}
  }
  for(const child of section.children)sectionAudit(child);
}
for(let ordinal=0;ordinal<rows.length;ordinal++){
  const row=rows[ordinal];
  const form=makeEnunciation(row,{format:'teacher'}),payload=copyPayload(form.selected);
  assert.ok(payload.text.trim(),'Empty lexical head at '+ordinal);
  if(form.selected.format==='teacher')teacher++;
  if(form.original.meta)withGrammar++;
  if(/[æœÆŒ]/u.test(form.original.latin))withLigatures++;
  if(verifiedModels.has(row.latin_raw)){assert.equal(payload.text,verifiedModels.get(row.latin_raw),'Teacher model '+row.latin_raw);verifiedSeen.add(row.latin_raw);}
  if(key(row.latin_raw)){
    assert.ok(index.search(row.latin_raw,[],70,{exactOnly:true}).hits.some(h=>h.ordinal===ordinal),'Ordinal not found: '+ordinal);indexed++;
  }else missingHeads++;
  const tokens=parseGaffiotMarkup(row.french),sections=makeSections(tokens);
  assert.deepEqual(flattenSections(sections),tokens);
  visit(tokens);sectionAudit(sections);
}
assert.equal(verifiedSeen.size,verifiedModels.size);
console.log(JSON.stringify({records:rows.length,indexed,missingHeads,refs,resolved,unresolvedDistinct:unresolved.size,quotes,glosses,copy:{teacher,withGrammar,withLigatures,verifiedModels:verifiedSeen.size},commands:Object.fromEntries([...commands].sort((a,b)=>b[1]-a[1]))},null,2));
