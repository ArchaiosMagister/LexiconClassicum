// Real, verified local source assets; no network calls by the engines.
// Uses the same tagged vendor adaptation as morph-worker.js, but a Node VM
// instead of the browser cache/worker. Does not publish the morphology pack.
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {adaptLatinMotor} from '../latin-paradigms-adapter.mjs';
import {createLatinContextGrammar} from '../experimental/lexicon/latin-context-grammar.mjs';
import {verifyCollatinus} from './collatinus-assets.mjs';
import {recoverPackage} from './recover-eulexis-from-generador.mjs';
import {prepareEulexisData} from '../eulexis-data.mjs';
import {normalizeEngineCandidates,makeAnalysis,needsDocumentedLatinSupplement,documentedLatinVariantQuery,supplementDocumentedLatinForms,projectEffectiveParadigm,correctEditorialSchoolCitation,supplementPrincipalReadings,principalSupplementRequests} from '../lexicon-contract.mjs';
import {evaluateContextCorpus} from '../experimental/lexicon/context-evaluation.mjs';
import {buildGreekIndex,parseGreekLemmas,greekParadigm} from '../greek-paradigms.mjs';
import '../vendor/eulexis/greek-tagged.js';
if(!process.argv[2])throw Error('Provide pinned local read-only host fixture');
const root=fileURLToPath(new URL('../',import.meta.url));
const dir=await verifyCollatinus(root),ctx=vm.createContext({console:{log(){},warn(){},error(){}},setTimeout,clearTimeout,TextEncoder,TextDecoder,URL,AbortController,atob,btoa});
ctx.window=ctx;ctx.self=ctx;
vm.runInContext(await readFile(join(root,'collatinus-gloss.js'),'utf8'),ctx,{filename:'collatinus-gloss.js'});
for(const f of ['datos.js','incluidos.js','shim.js','motor.js']){
 let code=await readFile(join(dir,f),'utf8');
 if(f==='motor.js'){
  const tagNeedle='morphos, proper:',lemmaNeedle='trad: tr.text, lang: tr.lang, via: tr.via,';
  assert.equal(code.split(tagNeedle).length,2);assert.equal(code.split(lemmaNeedle).length,2);
  code=code.replace(tagNeedle,()=> "morphos, gloss: globalThis.lexiconCollatinusGloss(c,a.originalLemma,X.shortGloss), readings: a.formes.map(f=>({morpho:f.morpho,forme:f.forme,enclitic:f.enclitique,tagId:f.m,tag:c.morphosEn[f.m-1]||''})), proper:").replace(lemmaNeedle,()=>lemmaNeedle+" originalLemma:l,");
  code=adaptLatinMotor(code);
 }
 vm.runInContext(code,ctx,{filename:f});
}
await ctx.api.call('warm');
const native=[];
for(let offset=0;offset!==null;){const page=await ctx.api.call('latinCatalogue',{offset,limit:1000});assert.equal(page.total,81981);native.push(...JSON.parse(JSON.stringify(page.rows)));offset=page.nextOffset;}
assert.equal(native.length,81981);
const latinGrammar=createLatinContextGrammar(native);
console.log('CONTEXT_NATIVE_NOUNS '+JSON.stringify(native.filter(r=>['12882','11765','6646','14703'].includes(r.sourceId))));
const recovered=await recoverPackage(process.argv[2]);
const prepared=await prepareEulexisData(recovered.bytes),files=new Map(prepared.files.map(f=>[f.path,f.text]));
const gr=await new globalThis.GreekCore(async path=>{if(!files.has(path))throw Error('Missing local resource '+path);return files.get(path);}).init();
const cache=new Map();
async function analyze(word,language){
 const k=language+'\0'+word;if(cache.has(k))return cache.get(k);
 let raw;
 if(language==='la'){
  const text=word.replaceAll('æ','ae').replaceAll('œ','oe').replaceAll('Æ','Ae').replaceAll('Œ','Oe');
  const tokens=await ctx.api.call('analyze',{text,noModel:true});
  raw=tokens.length===1?JSON.parse(JSON.stringify(tokens[0].cands??[])).filter(c=>typeof c.lemma==='string').map(c=>({lemma:c.lemma,sourceId:c.lid??null,gloss:c.gloss??null,morphos:c.morphos??[],readings:c.readings??[],pos:c.pos??'',categories:c.cats??[]})):[];
 }else{
  const c=await gr.analyse(word.replaceAll('ϐ','β').replaceAll('ϲ','σ'));
  raw=c.map(c=>({lemma:c.lemme,base:c.base,sourceId:c.lid,homograph:c.homonyme,exact:c.exact,caseMatch:c.cm,prefixes:c.preverbes,readings:c.formes}));
 }
 let candidates=normalizeEngineCandidates(language,raw);
 if(needsDocumentedLatinSupplement(language,word,candidates))candidates=supplementDocumentedLatinForms(word,candidates,(await analyze(documentedLatinVariantQuery(word),'la')).candidates);
 for(const request of principalSupplementRequests(language,word)){
  const original=await ctx.api.call('latinParadigm',{sourceId:request.sourceId});
  const anchors=(await analyze(request.anchorQuery??request.lemma,'la')).candidates;
  candidates=supplementPrincipalReadings(word,candidates,original,anchors);
 }
 const a=makeAnalysis({language,word,candidates});cache.set(k,a);return a;
}
const core={async analyzeMany(words,{language}){const out=[];for(const word of words)out.push(await analyze(word,language));return out;}};
for(const [word,language] of [['amavi','la'],['λόγου','grc']]){
 const a=await analyze(word,language);assert.ok(a.candidates.some(c=>c.readings.some(r=>Number.isInteger(r.sourceTagId)&&r.sourceTag)),word+' tagged source reading');
}
for(const name of ['context-corpus','context-challenge-corpus','context-third-corpus','context-contrast-corpus','context-ambiguity-corpus','context-cum-corpus','context-classical-fourth-corpus','context-embedded-corpus','context-classical-fifth-corpus','context-personal-pronoun-corpus','context-attributive-corpus','context-errata-genitive-corpus','context-source-orthography-corpus','context-dative-bridge-corpus','context-genitive-disjoint-corpus','context-elided-embedded-corpus','context-latin-genitive-homograph-corpus','context-participial-bridge-corpus','context-participial-homograph-corpus','context-coordinated-gerundive-corpus','context-interposed-elision-corpus','context-closure-corpus','context-long-attributive-corpus']){
const corpus=JSON.parse(await readFile(join(root,'experimental/lexicon/'+name+'.json'),'utf8'));
const report=await evaluateContextCorpus({corpus,core,latinGrammar});
// Missing forms, if any, are reported as unavailable rather than successes.
// Abstention and uncovered cases are measurements, not passing syntax claims.
console.log('CONTEXT_SUMMARY '+JSON.stringify({corpus:name,...report.counts,distinctForms:cache.size,automaticConfirmations:report.automaticConfirmations,packageSha256:prepared.revision}));
for(const d of report.details)console.log('CONTEXT_CASE '+JSON.stringify({corpus:name,...d}));
}

// Native paradigm diagnostics, independent of contextual gold. Report only
// the exact queried identity and source tags; no blanket correction.
for(const word of ['quidam','quaedam','quiddam','quoddam','cuiusdam','cuidam','quendam','quandam','quodam','quadam','quorundam','quarundam','quemdam','quamdam','quorumdam','quarumdam','quibusdam','quosdam','quasdam']){
 const a=await analyze(word,'la');
 console.log('ERRATA_NATIVE '+JSON.stringify({word,readings:a.candidates.filter(c=>c.sourceId==='18556').flatMap(c=>c.readings.map(r=>({surface:r.surface,raw:r.raw,sourceTag:r.sourceTag,sourceTagId:r.sourceTagId,cases:r.grammaticalCases,genders:r.genders,numbers:r.numbers,enclitic:r.enclitic,erratum:r.editorialCorrection??null})))}));
}
for(const word of ['τριήρης','τριήρεις','τριήρων','τριήρεσιν']){
 const a=await analyze(word,'grc');
 console.log('ERRATA_GREEK_NATIVE '+JSON.stringify({word,candidates:a.candidates.filter(c=>c.sourceId==='91725').map(c=>({lemma:c.lemma,readings:c.readings.map(r=>({surface:r.surface,sourceTag:r.sourceTag,sourceTagId:r.sourceTagId,exact:r.exact,cases:r.grammaticalCases,erratum:r.editorialCorrection??null}))}))}));
}

const nativeQuidam=await ctx.api.call('latinParadigm',{sourceId:'18556'});
console.log('ERRATA_NATIVE_PARADIGM '+JSON.stringify(nativeQuidam));

const cyrillicCounts={};const examples=[];for(const row of native)if(/\p{Script=Cyrillic}/u.test(row.rawLemma)){for(const ch of new Set([...row.rawLemma].filter(c=>/\p{Script=Cyrillic}/u.test(c))))cyrillicCounts[ch]=(cyrillicCounts[ch]??0)+1;if(examples.length<12)examples.push({sourceId:row.sourceId,rawLemma:row.rawLemma});}
console.log('SOURCE_ORTHOGRAPHY_NATIVE '+JSON.stringify({cyrillicCounts,examples}));
const scyth=await analyze('Scythis','la');console.log('SOURCE_ORTHOGRAPHY_ANALYSIS '+JSON.stringify(scyth.candidates.map(c=>({sourceId:c.sourceId,lemma:c.lemma,rawLemma:c.rawLemma,readings:c.readings.map(r=>({surface:r.surface,sourceTag:r.sourceTag,sourceTagId:r.sourceTagId,sourceOrthography:r.sourceOrthography??null}))}))));

// Exact native evidence for the frozen dative-bridge fixtures; compact, no dictionary data.
for(const word of ['locum','castris','idoneum','consilium','civibus','utile','vir','patri','similis','munera','pueris','grata','terram','militibus','idoneam','oppida','navibus','opportuna','idonea','loca','utilis','lex','filius','dona','castellis','militum','castra','cives','novum']){
 const a=await analyze(word,'la');console.log('DATIVE_BRIDGE_NATIVE '+JSON.stringify({word,candidates:a.candidates.map(c=>({id:c.sourceId,lemma:c.lemma,pos:c.posRaw,gender:latinGrammar.genderFor(c)?.genders??null,readings:c.readings.map(r=>({surface:r.surface,tag:r.sourceTagId,cases:r.grammaticalCases,genders:r.genders,numbers:r.numbers,moods:r.moods}))}))}));
}

const projectedQuidam=projectEffectiveParadigm(nativeQuidam);
assert.equal(projectedQuidam.editorialCorrections,5);
assert.equal(projectedQuidam.readings.length,nativeQuidam.total+4);
assert.ok(projectedQuidam.readings.filter(r=>r.surface.normalize('NFD').replace(/[\u0304\u0306]/gu,'')==='quandam').every(r=>r.grammaticalCases.includes('accusative')&&!r.grammaticalCases.includes('nominative')));
console.log('EFFECTIVE_NATIVE_PARADIGM '+JSON.stringify({sourceId:projectedQuidam.sourceId,nativeTotal:projectedQuidam.nativeTotal,effectiveRows:projectedQuidam.readings.length,corrections:projectedQuidam.readings.filter(r=>r.editorialCorrection).map(r=>({surface:r.surface,originalTag:r.sourceTagId,correction:r.editorialCorrection.id,effectiveMorphology:r.effectiveMorphology}))}));

console.log('DATIVE_BRIDGE_CATALOGUE '+JSON.stringify(native.filter(r=>['12687','10210','23151','20510','9524','15320'].includes(r.sourceId))));


const greekId='91725',bucket=Number(greekId)%32;
const builder=buildGreekIndex({lemmas:parseGreekLemmas(prepared.files),tags:JSON.parse(files.get('data/morph.json')),bucketOnly:bucket});
for(let i=0;i<128;i++)builder.addShard(i,files.get('data/f/'+i+'.txt'));
const index=builder.finish(),originalGreek=greekParadigm(index.bucket(bucket),index.tags,greekId,{offset:0,limit:1000});
const effectiveGreek=projectEffectiveParadigm(originalGreek);
assert.equal(originalGreek.nextOffset,null);assert.equal(effectiveGreek.editorialCoverage,'complete-page');
assert.ok(effectiveGreek.readings.some(r=>r.surface==='τριήρεις'&&r.grammaticalCases.includes('accusative')&&r.genders.includes('feminine')&&r.numbers.includes('plural')));
let projected=0;for(let offset=0;offset!==null;){const page=greekParadigm(index.bucket(bucket),index.tags,greekId,{offset,limit:3}),e=projectEffectiveParadigm(page,{completeGreek:originalGreek});projected+=e.editorialCorrections;offset=page.nextOffset;}
assert.equal(projected,effectiveGreek.editorialCorrections);
console.log('EFFECTIVE_GREEK_PARADIGM '+JSON.stringify({sourceId:greekId,nativeTotal:originalGreek.total,effectiveRows:effectiveGreek.readings.length,corrections:effectiveGreek.readings.filter(r=>r.editorialCorrection).map(r=>({surface:r.surface,originalTag:r.sourceTagId,correction:r.editorialCorrection.id,effectiveMorphology:r.effectiveMorphology,sourceLocation:r.originalReading.sourceLocation})),paginatedCorrections:projected}));

for(const word of ['τῆς','Κροίσου','ἀρχῆς','Κύρου','στρατιᾶς','Δαρείου','βασιλείας','τοῦ','μητρὸς','λόγου','τῶν','βασιλέως','φίλων','ἀνδρὸς','οἰκίας','πόλεως','νόμων','πατρὸς','γνώμης','γυναικὸς','Κροῖσον','ἀρχάς','φίλον','υἱοῦ']){
 const a=await analyze(word,'grc');
 console.log('GENITIVE_DISJOINT_NATIVE '+JSON.stringify({word,candidates:a.candidates.map(c=>({id:c.sourceId,lemma:c.lemma,readings:c.readings.filter(r=>r.exact).map(r=>({surface:r.surface,tag:r.sourceTagId,cases:r.grammaticalCases,genders:r.genders,numbers:r.numbers,moods:r.moods,parts:r.partsOfSpeech}))}))}));
}


for(const [id,head,expected] of [['21239','subjicio','subjicio, subjeci, subjectum (mx.)'],['4847','concustodio','concustodio, concustodivi, concustoditum (4ª)'],['1204','ambigo','ambigo (3ª)'],['81890','prendo','prendo, prendi / prendidi, prensum (3ª)'],['19710','sapio','sapio, sapii / sapivi / sapui (mx.)'],['18528','quatio','quatio, –, quassum (mx.)']]){
 const original=await ctx.api.call('latinParadigm',{sourceId:id}),nativeCitation=await ctx.api.call('latinParadigm',{sourceId:id,schoolOnly:true}),effective=projectEffectiveParadigm(original),citation=correctEditorialSchoolCitation(nativeCitation);
 assert.equal(citation.citation.entry,expected);assert.equal(citation.certified,false);
 const edited=effective.readings.filter(r=>r.editorialCorrection);
 const unquant=s=>s.normalize('NFD').replace(/[\u0304\u0306]/gu,'').toLowerCase();
 if(id==='21239'||id==='1204')assert.ok(effective.readings.every(r=>!unquant(r.surface).startsWith(id==='21239'?'subjiciav':'ambigav')),'unrepaired erroneous perfect family');
 if(['19710','18528'].includes(id))assert.ok(effective.readings.every(r=>!unquant(r.surface).startsWith(id==='19710'?'sapiav':'quatiav')),'unrepaired erroneous perfect family');
 if(id==='4847')assert.ok(effective.readings.every(r=>!r.surface.includes('(')),'unrepaired corrupt radical');
 console.log('PRINCIPAL_ERRATA_NATIVE '+JSON.stringify({id,head,originalCitation:nativeCitation.citation.entry,correctedCitation:citation.citation.entry,nativeRows:original.total,effectiveRows:effective.readings.length,corrections:edited.length,excluded:effective.excludedReadings?.length??0,principal:edited.filter(r=>r.sourceTagId===139||r.sourceTagId===265||r.effectiveSlot==='supine').map(r=>({surface:r.surface,originalSurface:r.originalReading?.surface??null,sourceTagId:r.sourceTagId,correction:r.editorialCorrection.id}))}));
}
for(const [word,id,present] of [['subjiciavi','21239',false],['subjeci','21239',true],['subjecisti','21239',true],['subjectum','21239',true],['concustoditum','4847',true],['concustoditus','4847',true],['ambigavi','1204',false],['prendidi','81890',true],['prendi','81890',true],['prensum','81890',true],['sapiavi','19710',false],['sapii','19710',true],['sapivi','19710',true],['sapivisti','19710',true],['sapui','19710',true],['quatiavi','18528',false],['quassum','18528',true]]){
 const a=await analyze(word,'la'),rows=a.candidates.filter(c=>c.sourceId===id).flatMap(c=>c.readings);
 if(rows.length===0&&present)console.log('PRINCIPAL_ANCHOR_DIAGNOSTIC '+JSON.stringify({word,id,anchor:(await analyze(id==='81890'?'prendidi':id==='21239'?'subjicio':'concustodio','la')).candidates.map(c=>({id:c.sourceId,lemma:c.lemma,rawLemma:c.rawLemma,pos:c.posRaw,gloss:c.gloss?{id:c.gloss.sourceId,head:c.gloss.head,sourceKey:c.gloss.sourceKey,model:c.gloss.model}:null}))}));
 assert.equal(rows.length>0,present,word+' editorial analysis');
 console.log('PRINCIPAL_ERRATA_QUERY '+JSON.stringify({word,id,active:rows.map(r=>({surface:r.surface,sourceTagId:r.sourceTagId,erratum:r.editorialCorrection?.id??null})),excluded:a.excludedCandidates?.filter(c=>c.sourceId===id).flatMap(c=>c.readings).length??0}));
}

// Exact query path, separate from the reconstructed native slot regression.
for(const w of [{"word":"commandavi","id":"48050","expected":"excluded"},{"word":"praeradavi","id":"70649","expected":"excluded"},{"word":"prospergavi","id":"71602","expected":"excluded"},{"word":"provertavi","id":"71711","expected":"excluded"},{"word":"provortavi","id":"71728","expected":"excluded"},{"word":"redaccendavi","id":"72852","expected":"excluded"},{"word":"subinvideavi","id":"77011","expected":"excluded"},{"word":"rausi","id":"72657","expected":"retained"},{"word":"relisi","id":"73088","expected":"retained"},{"word":"circumlinisti","id":"4100","expected":"second-person"},{"word":"circumlinististi","id":"4100","expected":"excluded"},{"word":"elavavi","id":"7399","expected":"excluded"},{"word":"elavi","id":"7399","expected":"corrected"},{"word":"pinstum","id":"16928","expected":"excluded"},{"word":"pistum","id":"16928","expected":"corrected"},{"word":"expassum","id":"8085","expected":"corrected"},{"word":"mictum","id":"13728","expected":"corrected"},{"word":"procucurri","id":"17862","expected":"corrected"},{"word":"descii","id":"6446","expected":"corrected"},{"word":"rescii","id":"19110","expected":"corrected"},{"word":"praemordi","id":"17521","expected":"corrected"}]){
 const a=await analyze(w.word,'la'),rows=a.candidates.filter(c=>c.sourceId===w.id).flatMap(c=>c.readings),excluded=a.excludedCandidates?.filter(c=>c.sourceId===w.id).flatMap(c=>c.readings)??[];
 console.log('PRINCIPAL_ABSENCE_VARIANT_QUERY '+JSON.stringify({...w,active:rows.map(r=>({surface:r.surface,tag:r.sourceTagId,effectiveSlot:r.effectiveSlot??null,persons:r.persons,correction:r.editorialCorrection?.id??null})),excluded:excluded.length}));
 if(w.expected==='excluded')assert.equal(rows.length,0,w.word+' '+w.id);
 else if(w.expected==='second-person')assert.ok(rows.some(r=>r.effectiveSlot==='attested-perfect-second-person'&&r.persons.includes(2)),w.word);
 else if(w.expected==='corrected')assert.ok(rows.some(r=>r.editorialCorrection&&r.surface.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'')===w.word.toLowerCase()),w.word+' '+w.id);
 else assert.ok(rows.some(r=>r.sourceTagId===139),w.word);
}

for(const w of [{"id":"7887","word":"evisceravi","entry":"eviscero, –, evisceratum (1ª)"},{"id":"45126","word":"caecutiavi","entry":"caecutio, – (4ª)"},{"id":"47477","word":"coaedificavi","entry":"coaedifico, –, coaedificatum (1ª)"},{"id":"55500","word":"faeteavi","entry":"faeteo, – (2ª)"}]){
 const a=await analyze(w.word,'la'),native=await ctx.api.call('latinParadigm',{sourceId:w.id,schoolOnly:true}),citation=correctEditorialSchoolCitation(native);
 assert.equal(citation.citation.entry,w.entry);assert.equal(citation.requiresConfirmation,true);
 assert.ok(!a.candidates.some(c=>c.sourceId===w.id));assert.ok(a.excludedCandidates?.some(c=>c.sourceId===w.id));
 console.log('PRINCIPAL_INDIVIDUAL_FOLLOWUP_QUERY '+JSON.stringify({...w,excluded:a.excludedCandidates.filter(c=>c.sourceId===w.id).flatMap(c=>c.readings).length,selected:a.selected}));
}
