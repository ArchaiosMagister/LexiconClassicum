import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGreekOnomastics,GREEK_CASES} from '../../experimental/phraseology/greek-onomastics.mjs';
import {createGreekLexicalPilot} from '../../experimental/phraseology/greek-lexical-pilot.mjs';
import {scanGreekNames} from '../../experimental/phraseology/greek-name-audit.mjs';
const read=n=>JSON.parse(readFileSync(new URL('../../experimental/phraseology/'+n,import.meta.url),'utf8'));
const names=read('greek-onomastics.json'),phrases=read('greek-phrases.json'),n=createGreekOnomastics(names);
const audit=JSON.parse(readFileSync(new URL('../../docs/audits/greek-onomastics-20261211.json',import.meta.url),'utf8'));
const g=createGreekLexicalPilot({phraseData:phrases,nameData:names}),id=x=>'grc:proper:'+x;
const find=(q,x)=>n.lookup(q).matches.find(m=>m.entry.id===id(x));
const open=(text,opts={})=>g.openDocument({documentId:'fixture',revision:'r1',text,...opts});
test('all simple-name identities and form evidence validated independently of pluriverbal catalogue',()=>{
 assert.equal(n.stats.entries,420);assert.equal(n.stats.forms,1159);assert.equal(n.stats.collisions,2);
 assert.equal(n.stats.entries,audit.totals.entries);assert.equal(g.stats.multiword.entries,163);
 for(const e of names.entries){
  const p=n.paradigm(e.id);assert.deepEqual(p.cases.map(c=>c.case),GREEK_CASES);
  for(const f of e.forms){
   const q=n.lookup(f.surfaces[0].surface),m=q.matches.find(x=>x.entry.id===e.id);
   assert.ok(m&&m.via.includes('attested-surface')&&m.entry.referentUnresolved&&q.selected===null,e.id);
  }
 }
 for(const e of audit.unattested)assert.equal(n.entry(e.id),null);
});
test('irregular names preserve attested case evidence without inventing unattested forms',()=>{
 assert.ok(find('Διός','zeus'));assert.ok(find('Διὶ','zeus'));assert.ok(find('Δία','zeus'));
 assert.deepEqual(find('Δία','zeus').form.possibleCases,['accusative']);
 assert.equal(n.paradigm(id('zeus')).cases.find(c=>c.case==='vocative').forms.length,names.entries.find(e=>e.id===id('zeus')).forms.filter(f=>f.possibleCases.includes('vocative')).length);
 assert.ok(find('Ἡρακλεῖ','herakles'));assert.ok(find('Ἡράκλεις','herakles'));
 assert.ok(find('Κύρῳ','kyros'));assert.ok(find('Κῦρε','kyros'));
 assert.ok(find('Σωκράτους','sokrates'));assert.ok(find('Ἀθηνῶν','athenai'));
 assert.equal(n.entry(id('athenai')).number,'plural');
 assert.equal(n.entry(id('athenai')).citation.lemmaAttested,names.entries.find(e=>e.id===id('athenai')).forms.some(f=>f.possibleCases.includes('nominative')));
 assert.equal(n.lookup('Δια').matches.length,0);
});
test('collision Ἕλλην retains two lexical identities and different case hypotheses',()=>{
 const r=n.lookup('Ἕλλην');assert.equal(r.ambiguous,true);assert.equal(r.selected,null);
 assert.deepEqual(r.matches.map(m=>m.entry.id).sort(),[id('helle'),id('hellen')]);
 assert.ok(r.matches.find(m=>m.entry.id===id('helle')).form.possibleCases.includes('accusative'));
 assert.ok(r.matches.find(m=>m.entry.id===id('hellen')).form.possibleCases.includes('nominative'));
 assert.equal(n.detect('Ἕλλην').suggestions[0].candidates.length,2);
});
test('name query permits case-folding; text suggestions require capitalization unless explicitly requested',()=>{
 assert.ok(find('κύρου','kyros'));
 assert.equal(n.detect('κύρου').suggestions.length,0);
 assert.ok(n.detect('κύρου',{includeLowercase:true}).suggestions.length);
 assert.equal(n.detect('xΚῦρος').suggestions.length,0);
 assert.equal(n.detect('Κῦρος',{protectedRanges:[{start:0,end:5}]}).suggestions.length,0);
 const t='🙂 '+('Κύρῳ'.normalize('NFD')),h=n.detect(t).suggestions[0];
 assert.equal(h.start,3);assert.equal(t.slice(h.start,h.end),h.exact);assert.equal(h.selected,null);
});
test('source labels, counts and unanchored or duplicate forms fail closed',()=>{
 for(const patch of [
  d=>d.entries[0].forms[0].evidence[0].source='unknown',
  d=>d.entries[0].forms[0].occurrences++,
  d=>d.entries[0].forms.push(structuredClone(d.entries[0].forms[0])),
  d=>d.entries[0].forms[0].possibleCases=['not-a-case'],
  d=>d.entries.push(structuredClone(d.entries[0]))
 ]){const d=structuredClone(names);patch(d);assert.throws(()=>createGreekOnomastics(d));}
 const e=n.entry(id('kyros'));e.translations.es='changed';assert.equal(n.entry(e.id).translations.es,'Ciro');
});
test('single-word name formatting uses single quotation and roman Greek with no guessed genitive',()=>{
 const f=n.format(id('kyros'));assert.equal(f.quoteStyle,'single');assert.ok(f.runs.every(r=>!r.italic));assert.equal(f.text,'Κῦρος, Κύρου: ‘Ciro’');
 assert.throws(()=>n.format(id('kyros'),{locale:'ca-valencia'}));
 const e=names.entries.find(x=>!x.forms.some(f=>f.possibleCases.includes('genitive')));
 assert.ok(e);assert.equal(n.entry(e.id).citation.headword,e.lemma);
});
test('joint lookup and one morphological batch preserve raw engine homographs without choosing',async()=>{
 assert.ok(g.lookup('Ζεὺς σωτήρ').matches.some(m=>m.unit==='multiword'));
 assert.ok(g.lookup('Διὶ').matches.some(m=>m.unit==='simple-name'));
 const calls=[],core={async analyzeMany(words,opts){calls.push(words);assert.equal(opts.language,'grc');assert.equal(opts.resolveDictionary,false);
  return words.map(w=>({language:'grc',input:w,status:'ok',candidates:[{source:'Eulexis',sourceId:'a',lemma:'Κῦρος',lemmaStatus:'engine-attested',readings:[{raw:'name'}]},{source:'Eulexis',sourceId:'b',lemma:'κῦρος',lemmaStatus:'engine-attested',readings:[{raw:'common'}]}]}));}};
 const d=await open('Κῦρος Κῦρος',{core});assert.deepEqual(calls,[['Κῦρος']]);
 const h=d.nameCandidates()[0];assert.equal(h.morphology.candidates.length,2);assert.equal(h.candidates[0].engineMatches.length,2);assert.equal(h.selected,null);
 assert.equal(d.plan({mode:'all'}).groups.length,0);
});
test('explicit simple-name decision stays on individual token, Spanish and Valencian separate',async()=>{
 const d=await open('Κῦρος Κῦρος'),[a,b]=d.nameCandidates();
 d.acceptName({occurrenceId:a.occurrenceId,entryId:id('kyros'),selectedCase:'nominative'});
 d.editName({occurrenceId:a.occurrenceId,meaning:'Ciro el Joven'});
 assert.throws(()=>d.acceptName({occurrenceId:a.occurrenceId,entryId:id('kyros'),locale:'ca-valencia'}));
 d.acceptName({occurrenceId:a.occurrenceId,entryId:id('kyros'),locale:'ca-valencia',meaning:'Cir'});
 assert.throws(()=>d.acceptName({occurrenceId:b.occurrenceId,entryId:id('kyros'),selectedCase:'genitive'}));
 const es=d.vocabularyPlan({mode:'all'});assert.equal(es.groups.length,0);assert.equal(es.individuals.length,2);
 assert.equal(es.individuals[0].properName.meaning,'Ciro el Joven');assert.equal(es.individuals[1].properName,undefined);
 assert.equal(d.vocabularyPlan({mode:'all',locale:'ca-valencia'}).individuals[0].properName.meaning,'Cir');
 assert.equal(g.entry(id('kyros')).translations.es,'Ciro');
 d.clearName({occurrenceId:a.occurrenceId,locale:'es'});assert.equal(d.nameChoices().length,1);
});
test('multiword group suppresses a prior name decision without deleting or duplicating it',async()=>{
 const d=await open('Ζεὺς σωτήρ'),h=d.nameCandidates()[0];
 d.acceptName({occurrenceId:h.occurrenceId,entryId:id('zeus')});
 const group=d.detect().suggestions.find(x=>x.id==='grc:name:zeus-soter');assert.ok(group);
 d.accept(group.occurrenceId);assert.equal(d.nameChoices()[0].suppressedByGroup,true);
 assert.equal(d.vocabularyPlan({mode:'all'}).groups.length,1);assert.equal(d.vocabularyPlan({mode:'all'}).individuals.length,0);
 assert.throws(()=>d.acceptName({occurrenceId:h.occurrenceId,entryId:id('zeus')}));
 d.separate(group.occurrenceId);assert.equal(d.nameChoices()[0].suppressedByGroup,false);
 assert.ok(d.vocabularyPlan({mode:'all'}).individuals[0].properName);
});
test('snapshot rejects stale text and retains removed identities as detached, never silently applied',async()=>{
 const d=await open('Ἕλλην'),h=d.nameCandidates()[0];
 d.acceptName({occurrenceId:h.occurrenceId,entryId:id('helle'),selectedCase:'accusative'});
 const snap=d.snapshot(),e=await open('Ἕλλην');e.restore(snap);assert.equal(e.nameChoices()[0].entryId,id('helle'));
 const wrong=await open('Ἕλλην',{revision:'r2'});assert.throws(()=>wrong.restore(snap));
 const edited=await open('Ἕλλη');assert.throws(()=>edited.restore(snap));
 const reduced=structuredClone(names);reduced.entries=reduced.entries.filter(e=>e.id!==id('helle'));
 const x=await createGreekLexicalPilot({phraseData:phrases,nameData:reduced}).openDocument({documentId:'fixture',revision:'r1',text:'Ἕλλην'});
 x.restore(snap);assert.equal(x.nameChoices()[0].detached,true);
 assert.equal(x.vocabularyPlan({mode:'all'}).individuals[0].properName,undefined);
 const bad=structuredClone(snap);bad.names.push(structuredClone(bad.names[0]));assert.throws(()=>e.restore(bad));assert.equal(e.nameChoices().length,1);
});
test('read-only auditor keeps unmatched hypotheses separate; no lowercase or synthetic case generation',()=>{
 const seed='test|Ciro|person|m|Κῦρος|Κύρου|Κύρῳ|Κῦρον|Κῦρε';
 const r=scanGreekNames(seed,{},[{source:'fixture',ref:'1.1.1',paragraph:1,text:'Κῦρος κύρου Κύρῳ'}]);
 assert.equal(r.totals.entries,1);assert.equal(r.totals.forms,2);assert.equal(r.totals.unattestedForms,3);
 assert.deepEqual(r.entries[0].possibleCasesAttested,['nominative','dative']);
 assert.ok(r.missing.some(f=>f.form==='Κύρου'));
});
