import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeEngineCandidates,makeAnalysis,needsDocumentedLatinSupplement,documentedLatinVariantQuery,supplementDocumentedLatinForms,projectEffectiveParadigm,latinSearchDisplayCandidates,displayMorphology,correctEditorialSchoolCitation,principalSupplementRequests,supplementPrincipalReadings} from '../../lexicon-contract.mjs';
import {reviewGrammaticalContext} from '../../experimental/lexicon/contextual-evidence.mjs';
import {createContextDecisionSession} from '../../experimental/lexicon/context-decisions.mjs';
import {createLatinContextGrammar} from '../../experimental/lexicon/latin-context-grammar.mjs';
const la=(lemma,sourceId,pos,forme,morpho,tag,tagId)=>({lemma,sourceId,pos,readings:[{forme,morpho,tag,tagId,enclitic:''}]});
const gr=(lemma,sourceId,forme,tag,tagId,exact=true)=>({lemma,base:lemma,sourceId,readings:[{forme,tag,tagId,exact,morpho:''}]});
const bad=la('quidam','18556','p','quāndăm','nominativo femenino singular','feminine nominative singular',25);
test('quandam correction replaces erroneous effective case, not source identity or raw data',()=>{
 const before=structuredClone(bad),c=normalizeEngineCandidates('la',[bad])[0],r=c.readings[0];
 assert.deepEqual(bad,before);assert.equal(c.sourceId,'18556');assert.equal(c.lemma,'quidam');assert.equal(r.sourceTagId,25);assert.equal(r.sourceTag,'feminine nominative singular');assert.equal(r.raw,'nominativo femenino singular');
 assert.deepEqual(r.grammaticalCases,['accusative']);assert.equal(r.effectiveMorphology,'acusativo femenino singular');assert.equal(r.editorialCorrection.id,'LC-LA-0001');assert.deepEqual(r.editorialCorrection.originalCases,['nominative']);
});
test('quandam erratum is bound to the exact source identity, spelling, original tag and case',()=>{
 for(const patch of [x=>x.sourceId='18557',x=>x.lemma='qui',x=>x.pos='n',x=>x.readings[0].forme='quaedam',x=>x.readings[0].tagId=27,x=>x.readings[0].tag='feminine accusative singular',x=>x.readings[0].morpho='acusativo femenino singular',x=>x.readings[0].enclitic='que']){
  const x=structuredClone(bad);patch(x);assert.equal(normalizeEngineCandidates('la',[x])[0].readings[0].editorialCorrection,undefined);
 }
});
const ship=gr('τριήρης','91725','τριήρεις','fem nom/voc pl (attic epic ionic)',5130);
test('Greek documented missing accusative remains a separate non-native reading and retains nominative/vocative',()=>{
 const before=structuredClone(ship),c=normalizeEngineCandidates('grc',[ship])[0],r=c.readings;
 assert.deepEqual(ship,before);assert.equal(r.length,2);assert.deepEqual(r[0].grammaticalCases,['nominative','vocative']);assert.equal(r[0].editorialCorrection,undefined);
 assert.deepEqual(r[1].grammaticalCases,['accusative']);assert.deepEqual(r[1].dialects,['attic']);assert.equal(r[1].sourceTagId,5130);assert.equal(r[1].sourceTag,r[0].sourceTag);assert.equal(r[1].editorialCorrection.id,'LC-GRC-0001');assert.equal(r[1].editorialCorrection.nativeReading,false);
});
test('Greek supplement does not attach to relaxed matches, other lemmata or already available native accusative',()=>{
 for(const change of [x=>x.sourceId='91726',x=>x.lemma=x.base='ἄλλος',x=>x.readings[0].exact=false,x=>x.readings[0].tagId=9972,x=>x.readings[0].forme='τριήρης']){
  const x=structuredClone(ship);change(x);assert.equal(normalizeEngineCandidates('grc',[x])[0].readings.length,1);
 }
 const x=structuredClone(ship);x.readings.push({forme:'τριήρεις',tag:'fem acc pl',tagId:4,morpho:'',exact:true});assert.equal(normalizeEngineCandidates('grc',[x])[0].readings.length,2);
});
function fixture(language,text,words){
 let cursor=0;const evidence=words.map(([word,rows])=>{const start=text.indexOf(word,cursor);cursor=start+word.length;return {start,end:cursor,exact:word,status:'ok',analysis:makeAnalysis({language,word,candidates:normalizeEngineCandidates(language,rows)})};});
 return {language,text,evidence,extended:true,discontinuous:true};
}
test('corrected quandam supplies exact contextual evidence, never automatic confirmation',()=>{
 const f=fixture('la','magnam quandam curam',[['magnam',[la('magnus','10','a','magnam','acusativo femenino singular','feminine accusative singular',27)]],['quandam',[bad]],['curam',[la('cura','11','n','curam','acusativo femenino singular','accusative singular',3)]]]);
 const before=structuredClone(f),review=reviewGrammaticalContext(f);
 const s=createContextDecisionSession({language:f.language,text:f.text,documentId:'D',revision:'1',review});
 const p=s.list().find(x=>x.traits.gapKind==='indefinite-determiner');assert.ok(p);assert.deepEqual(p.traits.cases,['accusative']);assert.ok(p.risks.includes('editorial-morphology-evidence'));assert.equal(p.traits.gap[0].readings[0].editorialCorrection.id,'LC-LA-0001');
 assert.equal(s.confirmed().length,0);assert.throws(()=>s.confirm({proposalId:p.proposalId}),/Explicit/);s.confirm({proposalId:p.proposalId,confirmed:true});assert.deepEqual(f,before);
 const changed=structuredClone(review);for(const h of changed.hints)for(const q of h.pairs??[])for(const g of q.traits.gap??[])for(const r of g.readings??[])if(r.editorialCorrection)r.editorialCorrection.id='changed';
 const s2=createContextDecisionSession({language:f.language,text:f.text,documentId:'D',revision:'1',review:changed});assert.throws(()=>s2.restore(s.snapshot()),/stale/);
});
test('Greek supplemented accusative supports article agreement with traceable provenance',()=>{
 const f=fixture('grc','τὰς τριήρεις',[['τὰς',[gr('ὁ','65371','τὰς','fem acc pl',176)]],['τριήρεις',[ship]]]);
 const review=reviewGrammaticalContext(f),p=review.hints.find(h=>h.rule==='adjacent-greek-article-agreement');assert.ok(p);assert.equal(p.selected,null);assert.ok(p.risks.includes('editorial-morphology-evidence'));assert.deepEqual(p.pairs[0].traits.cases,['accusative']);assert.equal(p.pairs[0].right.editorialCorrection.id,'LC-GRC-0001');
});


test('documented missing forms require exact native same-case variant witnesses, without fake tags',()=>{
 for(const [word,id,variant,surface,c,n,genders,tags] of [
  ['quendam','LC-LA-0002','quemdam','quēmdăm','accusative','singular',['masculine'],[15]],
  ['quorundam','LC-LA-0003','quorumdam','quōrūmdăm','genitive','plural',['masculine','neuter'],[22,46]],
  ['quarundam','LC-LA-0004','quarumdam','quārūmdăm','genitive','plural',['feminine'],[34]]
 ]){
  const cases={accusative:'acusativo',genitive:'genitivo'},gs={masculine:'masculino',feminine:'femenino',neuter:'neutro'};
  const raw={lemma:'quidam',sourceId:'18556',pos:'p',readings:genders.map((g,i)=>({forme:surface,morpho:cases[c]+' '+gs[g]+' '+n,tag:g+' '+c+' '+n,tagId:tags[i],enclitic:''}))};
  const anchor=normalizeEngineCandidates('la',[raw]),old=structuredClone(anchor);
  assert.equal(documentedLatinVariantQuery(word),variant);assert.equal(needsDocumentedLatinSupplement('la',word,[]),true);
  assert.deepEqual(supplementDocumentedLatinForms(word,[],[]),[]);
  for(const change of [x=>x[0].sourceId='999',x=>x[0].readings.forEach(r=>r.surface='quidam'),x=>x[0].readings.forEach(r=>r.sourceTagId=13),x=>x[0].readings.forEach(r=>r.grammaticalCases=['nominative'])]){
   const wrong=structuredClone(anchor);change(wrong);assert.deepEqual(supplementDocumentedLatinForms(word,[],wrong),[]);
  }
  const actual=supplementDocumentedLatinForms(word,[],anchor);assert.equal(actual[0].sourceId,'18556');assert.deepEqual(actual[0].readings.map(r=>r.genders[0]),genders);
  for(const [i,r] of actual[0].readings.entries()){assert.equal(r.surface,word);assert.equal(r.sourceTagId,tags[i]);assert.equal(r.sourceTag,genders[i]+' '+c+' '+n);assert.deepEqual(r.grammaticalCases,[c]);assert.deepEqual(r.numbers,[n]);assert.equal(r.editorialCorrection.id,id);assert.equal(r.editorialCorrection.originalSurface,surface);assert.equal(r.editorialCorrection.nativeReading,false);}
  assert.deepEqual(supplementDocumentedLatinForms(word,actual,anchor),actual);assert.deepEqual(anchor,old);
 }
 assert.equal(needsDocumentedLatinSupplement('grc','quendam',[]),false);assert.equal(needsDocumentedLatinSupplement('la','quendamque',[]),false);
});


test('native Latin y with breve has a normalized spelling while its original tag and surface survive',()=>{
 const raw=la('Scўthae','19977','n','Scўthīs','ablativo plural','ablative plural',12),before=structuredClone(raw);
 const candidate=normalizeEngineCandidates('la',[raw])[0],r=candidate.readings[0];
 assert.deepEqual(raw,before);assert.equal(candidate.rawLemma,'Scўthae');assert.equal(candidate.lemma,'Scythae');
 assert.equal(candidate.sourceId,'19977');assert.equal(r.surface,'Scy\u0306thīs');assert.equal(r.sourceTagId,12);
 assert.equal(r.sourceOrthography.originalSurface,'Scўthīs');assert.equal(r.sourceOrthography.nativeReading,true);
 const f=fixture('la','ab Scythis',[['ab',[la('ab','1','r','ab','preposición','preposition',1)]],['Scythis',[raw]]]);
 const h=reviewGrammaticalContext(f).hints.find(h=>h.rule==='adjacent-preposition-case'&&h.expectedCase==='ablative');
 assert.ok(h);
 const unrelated=normalizeEngineCandidates('la',[la('Scа','2','n','Scа','ablativo plural','ablative plural',12)])[0];
 assert.equal(unrelated.readings[0].surface,'Scа');assert.equal(unrelated.readings[0].sourceOrthography,undefined);
});
test('accented Greek article before native enclitic te does not conflate relative pronouns',()=>{
 const a=gr('ὁ','65371','αἵ','fem nom/voc pl (attic epic ionic)',144);
 const rel=gr('ὅς','65424','αἵ','fem nom pl',2754);
 const te=gr('τε','89994','τε','enclitic indeclform (particle)',8278);
 const noun=gr('δύναμις','31144','δυνάμεις','fem nom/acc pl',552);
 const make=(particle,word='τε',article=a,comma='')=>fixture('grc','αἵ'+comma+' '+word+' δυνάμεις',[['αἵ',[article,rel]], [word,[particle]],['δυνάμεις',[noun]]]);
 const find=f=>reviewGrammaticalContext(f).hints.find(h=>h.rule==='gapped-greek-article-agreement');
 const h=find(make(te));assert.ok(h);assert.ok(h.pairs.every(p=>p.left.sourceId==='65371'));assert.equal(h.selected,null);
 assert.equal(find(make({...te,sourceId:'999'})),undefined);
 assert.equal(find(make(te,'τε',gr('ὁ','65371','αἵ','fem nom/voc pl (attic epic ionic)',144,false))),undefined);
 assert.equal(find(make(te,'τε',a,',')),undefined);
});


test('effective Latin paradigm retains raw rows and applies identical exact correction and variant supplements',()=>{
 const make=(surface,sourceTagId,sourceTag,raw)=>({surface,sourceTagId,sourceTag,raw,evidence:'engine-generated',certified:false});
 const rows=[
  make('quāndăm',25,'feminine nominative singular','nominativo femenino singular'),
  make('quāedăm',25,'feminine nominative singular','nominativo femenino singular'),
  make('quāmdăm',27,'feminine accusative singular','acusativo femenino singular'),
  make('quēmdăm',15,'masculine accusative singular','acusativo masculino singular'),
  make('quōrūmdăm',22,'masculine genitive plural','genitivo masculino plural'),
  make('quōrūmdăm',46,'neuter genitive plural','genitivo neutro plural'),
  make('quārūmdăm',34,'feminine genitive plural','genitivo femenino plural')
 ];
 const p={source:'Collatinus',sourceId:'18556',rawLemma:'quīdăm',partOfSpeech:'p',status:'ok',total:rows.length,readings:rows},before=structuredClone(p);
 const e=projectEffectiveParadigm(p);
 assert.deepEqual(p,before);assert.equal(e.nativeTotal,7);assert.equal(e.readings.length,11);assert.equal(e.editorialCorrections,5);
 assert.equal(e.readings[0].effectiveMorphology,'acusativo femenino singular');assert.deepEqual(e.readings[0].grammaticalCases,['accusative']);
 assert.deepEqual(e.readings[0].originalReading,rows[0]);assert.equal(e.readings[1].editorialCorrection,undefined);
 assert.deepEqual(e.readings.slice(7).map(r=>r.surface),['quendam','quorundam','quorundam','quarundam']);
 assert.ok(e.readings.slice(7).every(r=>r.evidence==='editorial-supplement'&&r.originalReading&&r.certified===false));
 assert.equal(projectEffectiveParadigm({...p,sourceId:'18557'}).editorialCorrections,0);
 assert.throws(()=>projectEffectiveParadigm({...p,total:8}),/Incomplete/);
});
test('Greek effective paradigm supplement is page-bound and requires full inventory',()=>{
 const row=(surface,sourceTagId,sourceTag,line)=>({surface,sourceTagId,sourceTag,beta:surface,sourceLocation:{shard:2,line},dialects:['attic','epic','ionic'],evidence:'engine-record',certified:false});
 const rows=[row('τριήρης',7,'fem nom sg',1),row('τριήρεις',5130,'fem nom/voc pl (attic epic ionic)',2),row('τριήρων',9,'fem gen pl',3)];
 const p={source:'Eulexis',sourceId:'91725',sourceRevision:'pin',lemma:'τριήρης',lemmaStatus:'engine-attested',status:'ok',total:3,offset:0,nextOffset:null,readings:rows},before=structuredClone(p);
 const page={...p,offset:1,nextOffset:2,readings:[rows[1]]};
 assert.equal(projectEffectiveParadigm(page).editorialCoverage,'requires-complete-native-inventory');
 const e=projectEffectiveParadigm(page,{completeGreek:p});
 assert.deepEqual(p,before);assert.equal(e.nativeTotal,3);assert.equal(e.nativeNextOffset,2);assert.equal(e.readings.length,2);
 assert.equal(e.readings[1].editorialCorrection.id,'LC-GRC-0001');assert.deepEqual(e.readings[1].grammaticalCases,['accusative']);assert.deepEqual(e.readings[1].originalReading,rows[1]);
 assert.equal(projectEffectiveParadigm({...page,offset:0,readings:[rows[0]]},{completeGreek:p}).editorialCorrections,0);
 assert.equal(projectEffectiveParadigm({...p,total:4,readings:[...rows,row('τριήρεις',11,'fem acc pl',4)]}).editorialCorrections,0);
 assert.throws(()=>projectEffectiveParadigm({...page,readings:[rows[0]]},{completeGreek:p}),/Mismatched/);
});


test('adjective dative bridge preserves exact native noun reading, alternatives and distinct outer cases',()=>{
 const noun=la('terra','22015','n','terram','acusativo femenino singular','accusative singular',3);
 const dat=la('miles','13690','n','militibus','dativo plural','dative plural',11);
 const abl=structuredClone(dat);abl.readings[0].morpho='ablativo plural';abl.readings[0].tag='ablative plural';abl.readings[0].tagId=12;
 const adj=la('idoneus','10210','a','idoneam','acusativo femenino singular','feminine accusative singular',27);
 const f=fixture('la','terram militibus idoneam',[['terram',[noun]],['militibus',[dat,abl]],['idoneam',[adj]]]);
 const find=x=>reviewGrammaticalContext(x).hints.find(h=>h.pairs?.some(p=>p.traits.gapKind==='adjective-dative-complement'));
 const h=find(f);assert.ok(h);assert.equal(h.selected,null);assert.ok(h.risks.includes('adjective-dative-attachment-unresolved'));
 const p=h.pairs[0];assert.deepEqual(p.traits.cases,['accusative']);assert.equal(p.traits.gap[0].readings[0].sourceTagId,11);assert.equal(p.traits.embedded.case,'dative');
 const s=createContextDecisionSession({language:'la',text:f.text,documentId:'D',revision:'1',review:reviewGrammaticalContext(f)});
 const q=s.list().find(p=>p.traits.gapKind==='adjective-dative-complement');assert.ok(q);assert.equal(s.confirmed().length,0);
 s.confirm({proposalId:q.proposalId,confirmed:true});assert.equal(s.confirmed().length,1);
 const wrong=structuredClone(adj);wrong.sourceId='999';assert.equal(find(fixture('la',f.text,[['terram',[noun]],['militibus',[dat]],['idoneam',[wrong]]])),undefined);
 assert.equal(find(fixture('la',f.text,[['terram',[noun]],['militibus',[abl]],['idoneam',[adj]]])),undefined);
 assert.equal(find(fixture('la','terram, militibus idoneam',[['terram',[noun]],['militibus',[dat]],['idoneam',[adj]]])),undefined);
});


test('locus heterogeneous plural has documented exact native neuter evidence only for plural forms',()=>{
 const row={sourceId:'12687',rawLemma:'lŏcŭm',sourceKey:'locum',model:'templum',partOfSpeech:'n',rawGrammar:'cf. locus'};
 const grammar=createLatinContextGrammar([row]),raw=la('lŏcŭm','12687','n','loca','acusativo plural','accusative plural',9);
 raw.gloss={sourceId:'12687',head:row.rawLemma,sourceKey:row.sourceKey,model:row.model};
 const c=normalizeEngineCandidates('la',[raw])[0],r=c.readings[0];
 assert.equal(grammar.genderFor(c),null);assert.deepEqual(grammar.genderFor(c,r).genders,['neuter']);assert.equal(grammar.genderFor(c,r).provenance.id,'LC-LA-0005');
 assert.equal(grammar.genderFor(c,{...r,numbers:['singular'],sourceTagId:3}),null);
 assert.equal(grammar.genderFor({...c,sourceId:'12690'},r),null);
 assert.equal(createLatinContextGrammar([{...row,rawGrammar:'cf. alius'}]).genderFor(c,r),null);
 const adj=la('idoneus','10210','a','idonea','acusativo neutro plural','neuter accusative plural',45);
 const dat=la('castrum','3574','n','castris','dativo plural','dative plural',11);
 const f=fixture('la','idonea castris loca',[['idonea',[adj]],['castris',[dat]],['loca',[raw]]]);
 const h=reviewGrammaticalContext({...f,latinGrammar:grammar}).hints.find(h=>h.pairs?.some(p=>p.traits.gapKind==='adjective-dative-complement'));
 assert.ok(h);assert.ok(h.risks.includes('editorial-morphology-evidence'));
 assert.equal(h.pairs[0].traits.rightGenderEvidence.id,'LC-LA-0005');
});
test('legacy dictionary search projection presents effective labels without altering raw reading or gloss',()=>{
 const normalized=makeAnalysis({language:'la',word:'quandam',candidates:normalizeEngineCandidates('la',[bad])});
 const before=structuredClone(normalized),p=latinSearchDisplayCandidates(normalized)[0];
 assert.deepEqual(normalized,before);assert.equal(p.sourceId,'18556');assert.match(p.morphos[0],/acusativo femenino singular/);assert.doesNotMatch(p.morphos[0],/nominativo/);
 assert.equal(p.readings[0].raw,'nominativo femenino singular');assert.match(displayMorphology(p.readings[0]),/LC-LA-0001/);
 assert.throws(()=>latinSearchDisplayCandidates(makeAnalysis({language:'la',word:'quandam',status:'unavailable',error:'offline'})),/offline/);
});


test('outer Greek genitive permits an inner distinct-gender genitive without deciding the dependency',()=>{
 const a=gr('ὁ','65371','τῆς','fem gen sg',125);
 const mid=gr('Κροῖσος','5903','Κροίσου','masc gen sg',126);
 const noun=gr('ἀρχή','22749','ἀρχῆς','fem gen sg',125);
 const verbal=gr('κροίω','999','Κροίσου','imperat pres mid 2nd sg',240);
 const find=f=>reviewGrammaticalContext(f).hints.find(h=>h.pairs?.some(p=>p.traits.gapKind==='disjoint-genitive'));
 const f=fixture('grc','τῆς Κροίσου ἀρχῆς',[['τῆς',[a]],['Κροίσου',[mid,verbal]],['ἀρχῆς',[noun]]]);
 const h=find(f);assert.ok(h);assert.equal(h.selected,null);assert.ok(h.risks.includes('embedded-genitive-attachment-unresolved'));assert.ok(h.risks.includes('interposed-category-ambiguous'));
 const p=h.pairs.find(p=>p.traits.gapKind==='disjoint-genitive');assert.deepEqual(p.traits.cases,['genitive']);assert.equal(p.traits.gender,'feminine');assert.equal(p.traits.embedded.gender,'masculine');assert.equal(p.traits.gap[0].readings[0].sourceId,'5903');
 const session=createContextDecisionSession({language:f.language,text:f.text,documentId:'D',revision:'1',review:reviewGrammaticalContext(f)});
 const q=session.list().find(p=>p.traits.gapKind==='disjoint-genitive');assert.equal(session.confirmed().length,0);session.confirm({proposalId:q.proposalId,confirmed:true});assert.equal(session.confirmed().length,1);
 const compatible=gr('ἄλλη','998','Κροίσου','fem gen sg',125);
 assert.equal(find(fixture('grc',f.text,[['τῆς',[a]],['Κροίσου',[mid,compatible]],['ἀρχῆς',[noun]]])),undefined);
 const acc=gr('Κροῖσος','5903','Κροίσου','masc acc sg',127);
 assert.equal(find(fixture('grc',f.text,[['τῆς',[a]],['Κροίσου',[acc]],['ἀρχῆς',[noun]]])),undefined);
 assert.equal(find(fixture('grc','τῆς, Κροίσου ἀρχῆς',[['τῆς',[a]],['Κροίσου',[mid]],['ἀρχῆς',[noun]]])),undefined);
});


const nativePart=(surface,sourceTagId,sourceTag,raw)=>({surface,sourceTagId,sourceTag,raw,evidence:'engine-generated',certified:false});
const nativeVerb=(sourceId,rawLemma,sourceKey,model,rawGrammar,readings)=>({source:'Collatinus',sourceId,rawLemma,sourceKey,model,rawGrammar,partOfSpeech:'v',selected:null,certified:false,status:'ok',total:readings.length,readings});
const perfTag='perfect indicative active 1st singular',perfRaw='perfecto de indicativo activo, 1ª pers. singular';
const sub=nativeVerb('21239','sūbjĭcĭo','subiicio','capio','is, ere, ieci, iectum',[
 nativePart('sūbjĭcĭāvī',139,perfTag,perfRaw),
 nativePart('sūbjĭcĭāvīstī',140,'perfect indicative active 2nd singular','perfecto de indicativo activo, 2ª pers. singular'),
 nativePart('sūbjĭcĭo',121,'present indicative active 1st singular','presente de indicativo activo, 1ª pers. singular')
]);
function nativeAnchor(p,reading){
 return normalizeEngineCandidates('la',[{lemma:p.rawLemma,sourceId:p.sourceId,pos:'v',gloss:{sourceId:p.sourceId,sourceKey:p.sourceKey,model:p.model,head:p.rawLemma},readings:[{forme:reading.surface,morpho:reading.raw,tag:reading.sourceTag,tagId:reading.sourceTagId,enclitic:''}]}]);
}
test('subjicio principal-part erratum fixes exact native family and adds printed supine without a fabricated original tag',()=>{
 const before=structuredClone(sub),e=projectEffectiveParadigm(sub);
 assert.deepEqual(sub,before);assert.equal(e.readings[0].surface,'subjeci');assert.equal(e.readings[1].surface,'subjecisti');assert.equal(e.readings[0].sourceTagId,139);
 assert.equal(e.readings[0].originalReading.surface,'sūbjĭcĭāvī');assert.equal(e.readings[2].surface,'sūbjĭcĭo');
 const sup=e.readings.at(-1);assert.equal(sup.surface,'subjectum');assert.equal(sup.sourceTagId,null);assert.equal(sup.sourceTag,null);assert.equal(sup.effectiveSlot,'supine');assert.equal(sup.editorialCorrection.dictionaryOrdinal,63470);
 const citation={...sub,status:'incomplete',citation:{entry:'subjicio, subjiciavi (mx.)',complete:false}};
 const c=correctEditorialSchoolCitation(citation);assert.equal(c.citation.entry,'subjicio, subjeci, subjectum (mx.)');assert.equal(c.certified,false);assert.equal(c.originalCitation.entry,citation.citation.entry);
 assert.deepEqual(correctEditorialSchoolCitation({...citation,rawGrammar:'different'}).citation,citation.citation);
 const anchor=nativeAnchor(sub,sub.readings[2]),old=nativeAnchor(sub,sub.readings[0]);
 assert.equal(makeAnalysis({language:'la',word:'subjiciavi',candidates:old}).status,'not-found');
 const rejected=makeAnalysis({language:'la',word:'subjiciavi',candidates:old});assert.equal(rejected.excludedCandidates[0].readings[0].surface,'sūbjĭcĭāvī');
 const corrected=supplementPrincipalReadings('subieci',[],sub,anchor);
 assert.equal(corrected[0].readings[0].surface,'subjeci');assert.equal(corrected[0].sourceId,'21239');
 assert.deepEqual(supplementPrincipalReadings('subieci',corrected,sub,anchor),corrected);
 assert.deepEqual(supplementPrincipalReadings('subiectum',[],sub,[]),[]);
 assert.deepEqual(supplementPrincipalReadings('subieci',[],{...sub,rawGrammar:'different'},anchor),[]);
 assert.deepEqual(principalSupplementRequests('la','subieci'),[{sourceId:'21239',lemma:'subjicio'}]);
 assert.deepEqual(principalSupplementRequests('la','subiectum'),[{sourceId:'21239',lemma:'subjicio'}]);
 assert.deepEqual(supplementPrincipalReadings('subiectus',[],sub,anchor),[]); // no native supine-family radical is reconstructed
});
test('concustodio malformed radical is repaired across native forms, preserving the original tag and surface',()=>{
 const p=nativeVerb('4847','cōncūstōdĭo','concustodio','audio','is, ire, iui, itum',[
  nativePart('cōncūstōdī(ŭm',265,'supine in -um','supino en -um'),
  nativePart('cōncūstōdī(ŭs',303,'participle perfect passive masculine nominative singular','participio perfecto pasivo nominativo masculino singular'),
  nativePart('cōncūstōdīvī',139,perfTag,perfRaw)
 ]);
 const e=projectEffectiveParadigm(p);assert.deepEqual(e.readings.map(r=>r.surface),['concustoditum','concustoditus','cōncūstōdīvī']);
 assert.equal(e.readings[0].originalReading.surface,'cōncūstōdī(ŭm');assert.equal(e.readings[1].sourceTagId,303);
 const c=correctEditorialSchoolCitation({...p,status:'candidate',citation:{entry:'concustodio, concustodivi, concustodi(um (4ª)',complete:true}});
 assert.equal(c.citation.entry,'concustodio, concustodivi, concustoditum (4ª)');assert.equal(c.editorialCorrection.id,'LC-LA-0007');
 const x=supplementPrincipalReadings('concustoditus',[],p,nativeAnchor(p,p.readings[2]));assert.equal(x[0].readings[0].sourceTagId,303);
});
test('ambigo generated perfect is excluded from effective classical school display without inventing unattested parts',()=>{
 const p=nativeVerb('1204','āmbĭgo','ambigo','lego','is, ere, igi, actum',[nativePart('āmbĭgāvī',139,perfTag,perfRaw),nativePart('āmbĭgō',121,'present indicative active 1st singular','presente de indicativo activo, 1ª pers. singular')]);
 const e=projectEffectiveParadigm(p);assert.equal(e.readings.length,1);assert.equal(e.excludedReadings[0].surface,'āmbĭgāvī');
 const c=correctEditorialSchoolCitation({...p,status:'incomplete',citation:{entry:'ambigo, ambigavi (3ª)',complete:false}});
 assert.equal(c.citation.entry,'ambigo (3ª)');assert.equal(c.citation.complete,false);assert.equal(c.status,'incomplete');
 const a=makeAnalysis({language:'la',word:'ambigavi',candidates:nativeAnchor(p,p.readings[0])});assert.equal(a.candidates.length,0);assert.equal(a.excludedCandidates[0].sourceId,'1204');
 const another=nativeAnchor({...p,sourceId:'999'},p.readings[0]);assert.equal(makeAnalysis({language:'la',word:'ambigavi',candidates:another}).candidates.length,1);
});


test('prendo preserves the documented late perfect and supplements only independently printed principal parts',()=>{
 const p=nativeVerb('81890','prendo','prendo','lego','is, ere, i, prensum',[
  nativePart('prē̆ndīdī',139,perfTag,perfRaw),nativePart('prendo',121,'present indicative active 1st singular','presente de indicativo activo, 1ª pers. singular')]);
 const e=projectEffectiveParadigm(p);assert.equal(e.readings[0].surface,'prē̆ndīdī');assert.equal(e.excludedReadings,undefined);
 assert.ok(e.readings.some(r=>r.surface==='prendi'&&r.sourceTagId===null&&r.effectiveSlot==='perfect'));
 assert.ok(e.readings.some(r=>r.surface==='prensum'&&r.sourceTagId===null&&r.effectiveSlot==='supine'));
 const c=correctEditorialSchoolCitation({...p,status:'incomplete',citation:{entry:'prendo, prendidi (3ª)',complete:false}});
 assert.equal(c.citation.entry,'prendo, prendi / prendidi, prensum (3ª)');assert.match(c.note,/Vulgata/);
 const anchor=nativeAnchor(p,p.readings[1]);assert.equal(supplementPrincipalReadings('prendi',[],p,anchor)[0].readings[0].surface,'prendi');
 assert.deepEqual(supplementPrincipalReadings('prendit',[],p,anchor),[]);
 assert.deepEqual(principalSupplementRequests('la','prendi'),[{sourceId:'81890',lemma:'prendo',anchorQuery:'prendidi'}]);
 assert.deepEqual(supplementPrincipalReadings('prendi',[],{...p,rawGrammar:'different'},anchor),[]);
});

test('prendo exact native perfect can anchor the supplement despite the observed missing query POS',()=>{
 const p=nativeVerb('81890','prendo','prendo','lego','is, ere, i, prensum',[nativePart('prē̆ndīdī',139,perfTag,perfRaw)]);
 const anchor=nativeAnchor(p,p.readings[0]);anchor[0].posRaw='';
 const result=supplementPrincipalReadings('prendi',[],p,anchor);
 assert.equal(result.length,1);assert.equal(result[0].sourceId,'81890');assert.equal(result[0].posRaw,'');assert.equal(result[0].readings[0].surface,'prendi');
 assert.equal(supplementPrincipalReadings('prensum',[],p,anchor)[0].readings[0].surface,'prensum');
 for(const a of [ {...anchor[0],sourceId:'999'}, {...anchor[0],posRaw:'n'}, {...anchor[0],readings:[]}, {...anchor[0],readings:[{...anchor[0].readings[0],sourceTagId:140}]}, {...anchor[0],readings:[{...anchor[0].readings[0],surface:'prendi'}]} ])assert.deepEqual(supplementPrincipalReadings('prendi',[],p,[a]),[]);
 assert.deepEqual(supplementPrincipalReadings('prendi',[],{...p,partOfSpeech:'n'},anchor),[]);
});


test('embedded Greek elision uses the separately verified full preposition, original span and disjoint nominal features',()=>{
 const text='τῆς παρʼ ἐκείνων εὐνοίας',a=gr('ὁ','65371','τῆς','fem gen sg',125),d=gr('ἐκεῖνος','999','ἐκείνων','masc/neut gen pl',120),n=gr('εὔνοια','998','εὐνοίας','fem gen sg',125);
 const full=gr('παρά','997','παρά','indeclform (prep)',500);
 const f=fixture('grc',text,[['τῆς',[a]],['ἐκείνων',[d]],['εὐνοίας',[n]]]),start=text.indexOf('παρʼ');
 f.elisionEvidence=[{start,end:start+'παρʼ'.length,exact:'παρʼ',query:'παρά',status:'ok',analysis:makeAnalysis({language:'grc',word:'παρά',candidates:normalizeEngineCandidates('grc',[full])})}];
 const find=f=>reviewGrammaticalContext(f).hints.find(h=>h.pairs?.some(p=>p.traits.embeddedElision));
 const before=structuredClone(f),h=find(f);assert.ok(h);assert.equal(h.selected,null);assert.ok(h.risks.includes('embedded-elision-expansion'));
 const p=h.pairs[0];assert.equal(p.traits.embedded.case,'genitive');assert.equal(p.traits.embedded.number,'plural');assert.deepEqual(p.traits.cases,['genitive']);
 assert.equal(p.traits.gap[0].exact,'παρʼ');assert.equal(p.traits.gap[0].readings[0].query,'παρά');assert.equal(p.traits.gap[0].readings[0].sourceSurface,'παρά');
 assert.deepEqual(f,before);
 const review=reviewGrammaticalContext(f),session=createContextDecisionSession({language:'grc',text,documentId:'D',revision:'1',review});
 const q=session.list().find(p=>p.traits.embeddedElision);assert.equal(session.confirmed().length,0);session.confirm({proposalId:q.proposalId,confirmed:true});assert.equal(session.confirmed().length,1);
 const modified=structuredClone(review);modified.hints.find(h=>h.pairs?.some(p=>p.traits.embeddedElision)).pairs[0].traits.embeddedElision.query='ἀπό';
 assert.throws(()=>createContextDecisionSession({language:'grc',text,documentId:'D',revision:'1',review:modified}),/Invalid embedded elision witness/);
 assert.equal(find({...f,elisionEvidence:[]}),undefined);
 assert.equal(find({...f,protectedRanges:[{start,end:start+1}]}),undefined);
 assert.equal(find({...f,elisionEvidence:[...f.elisionEvidence,...f.elisionEvidence]}),undefined);
 const bad=structuredClone(f);bad.evidence[1].analysis.candidates.push(normalizeEngineCandidates('grc',[gr('ἐκεῖνος','9987','ἐκείνων','fem gen sg',125)])[0]);
 assert.equal(find(bad),undefined);
});

test('sapio retains the documented perfect variants without fabricating a supine',()=>{
 const p=nativeVerb('19710','săpĭo','sapio','capio','is, ere, ii',[nativePart('săpĭāvī',139,perfTag,perfRaw),nativePart('săpĭo',121,'present indicative active 1st singular','presente de indicativo activo, 1ª pers. singular')]);
 const e=projectEffectiveParadigm(p);assert.ok(e.readings.some(r=>r.surface==='sapivi'&&r.sourceTagId===139));assert.deepEqual(e.readings.filter(r=>r.effectiveSlot==='perfect').map(r=>r.surface),['sapii','sapui']);assert.ok(!e.readings.some(r=>r.effectiveSlot==='supine'));
 const c=correctEditorialSchoolCitation({...p,status:'incomplete',citation:{entry:'sapio, sapiavi (mx.)',complete:false}});
 assert.equal(c.citation.entry,'sapio, sapii / sapivi / sapui (mx.)');assert.equal(c.citation.complete,false);assert.equal(c.status,'incomplete');
 const anchor=nativeAnchor(p,p.readings[1]);assert.equal(supplementPrincipalReadings('sapui',[],p,anchor)[0].readings[0].surface,'sapui');
 assert.equal(makeAnalysis({language:'la',word:'sapiavi',candidates:nativeAnchor(p,p.readings[0])}).status,'not-found');
});
test('quatio explicitly lacks active perfect but preserves the native supine and passive forms',()=>{
 const p=nativeVerb('18528','quătĭo','quatio','capio','is, ere, -, quassum',[nativePart('quătĭāvī',139,perfTag,perfRaw),nativePart('quāssŭm',265,'supine in -um','supino en -um'),nativePart('quāssŭs',303,'participle perfect passive masculine nominative singular','participio de perfecto pasivo')]);
 const e=projectEffectiveParadigm(p);assert.deepEqual(e.readings.map(r=>r.surface),['quāssŭm','quāssŭs']);assert.equal(e.excludedReadings[0].surface,'quătĭāvī');
 const c=correctEditorialSchoolCitation({...p,status:'candidate',citation:{entry:'quatio, quatiavi, quassum (mx.)',complete:true}});assert.equal(c.citation.entry,'quatio, –, quassum (mx.)');assert.equal(c.citation.complete,true);
 assert.equal(makeAnalysis({language:'la',word:'quatiavi',candidates:nativeAnchor(p,p.readings[0])}).status,'not-found');
 assert.equal(makeAnalysis({language:'la',word:'quassum',candidates:nativeAnchor(p,p.readings[1])}).status,'ok');
});
