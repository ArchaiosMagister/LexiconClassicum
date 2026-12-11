import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {tokenize} from '../../experimental/phraseology/recognizer.mjs';
import {tokenizeGreek} from '../../experimental/phraseology/greek-phraseology.mjs';
import {reviewGrammaticalContext} from '../../experimental/lexicon/contextual-evidence.mjs';
import {collectGreekElisionEvidence,checkGreekElision} from '../../experimental/lexicon/greek-elision-context.mjs';
import {createContextDecisionSession} from '../../experimental/lexicon/context-decisions.mjs';
import {normalizeEngineCandidates,makeAnalysis} from '../../lexicon-contract.mjs';

const la=(lemma,id,pos,forme,morpho,tagId)=>({lemma,base:lemma,sourceId:String(id),pos,readings:[{forme,morpho,tag:'synthetic '+tagId,tagId,enclitic:''}]});
const gr=(lemma,id,forme,tag,tagId,exact=true)=>({lemma,base:lemma,sourceId:String(id),readings:[{forme,tag,tagId,morpho:'',exact}]});
const analyze=(language,word,candidates)=>makeAnalysis({language,word,candidates:normalizeEngineCandidates(language,candidates)});
function fixture(language,text,rows){
 const tokens=(language==='la'?tokenize:tokenizeGreek)(text);
 return {language,text,extended:true,discontinuous:true,evidence:tokens.map(t=>{const a=analyze(language,t.word.normalize('NFC'),rows[t.word]??[]);return {start:t.start,end:t.end,exact:t.word,status:a.status,analysis:a};})};
}
for(const name of ['context-third-corpus','context-contrast-corpus']){
 const data=JSON.parse(readFileSync(new URL('../../experimental/lexicon/'+name+'.json',import.meta.url),'utf8'));
 test('frozen anchors '+name,()=>{
  const ids=new Set();
  for(const f of data.fixtures){
   assert(!ids.has(f.id));ids.add(f.id);
   const t=(f.language==='la'?tokenize:tokenizeGreek)(f.text);
   for(const e of f.expect){assert.equal(t[e.leftIndex].word,e.leftExact);assert.equal(t[e.rightIndex].word,e.rightExact);assert(e.rightIndex>e.leftIndex);if(e.absent)assert(e.reason);}
  }
  assert.equal(data.frozenAgainst,'32ad244750a5bf970ccb144bb37ef212a8e67b2a');
 });
}
const prep=gr('ἀπό',1,'ἀπό','indeclform (prep)',1),field=gr('ἀγρός',2,'ἀγροῦ','masc gen sg',2),horse=gr('ἵππος',3,'ἵππου','masc gen sg',3);
const core={async analyzeMany(q){return q.map(w=>analyze('grc',w,w==='ἀπό'?[prep]:[]));}};
test('elision retains original anchor and the separately verified full-form source tag',async()=>{
 const f=fixture('grc','ἀπʼ ἀγροῦ',{'ἀγροῦ':[field]});
 const ev=await collectGreekElisionEvidence({core,text:f.text});const before=structuredClone({f,ev});
 assert.equal(reviewGrammaticalContext(f).hints.length,0);
 const review=reviewGrammaticalContext({...f,elisionEvidence:ev});
 assert.equal(review.hints.length,1);const h=review.hints[0];
 assert.equal(h.rule,'elided-preposition-case');assert.equal(h.governor.exact,'ἀπʼ');
 assert.equal(h.governor.readings[0].query,'ἀπό');assert.equal(h.governor.readings[0].sourceSurface,'ἀπό');assert.equal(h.governor.readings[0].sourceTagId,1);
 assert.equal(h.orthography.breathing,'smooth');assert.deepEqual({f,ev},before);assert.equal(h.selected,null);
 const s=createContextDecisionSession({language:f.language,text:f.text,documentId:'D',revision:'1',review});
 assert.equal(s.list()[0].traits.orthography.original,'ἀπʼ');assert.equal(s.list()[0].confirmed,false);
 assert.throws(()=>s.confirm({proposalId:s.list()[0].proposalId}));s.confirm({proposalId:s.list()[0].proposalId,confirmed:true});assert.equal(s.confirmed().length,1);
});
test('elision distinguishes aspiration, apostrophes, punctuation, and unavailable or stale source readings',async()=>{
 for(const [text,ok] of [['ἀφ’ ἵππου',true],["ἀπ' ἀγροῦ",true],['ἀπ᾽ ἀγροῦ',true],['ἀπʼ ἵππου',false],['ἀφʼ ἀγροῦ',false],['ἀπʼ, ἀγροῦ',false],['ἀπʼ πόλεως',false],['δʼ ἀγροῦ',false]]){
  const [a,b]=tokenizeGreek(text);assert.equal(Boolean(checkGreekElision(a,b,text)),ok,text);
 }
 const f=fixture('grc','ἀφʼ ἵππου',{'ἵππου':[horse]});
 const ev=await collectGreekElisionEvidence({core,text:f.text});
 assert.equal(reviewGrammaticalContext({...f,elisionEvidence:ev}).hints.length,1);
 for(const mutate of [v=>v[0].query='ἐπί',v=>v[0].analysis.candidates[0].readings[0].exact=false,v=>v[0].analysis.candidates[0].readings[0].partsOfSpeech=[],v=>v.push(v[0]),v=>v[0].exact='ἀπʼ']){
  const v=structuredClone(ev);mutate(v);assert.equal(reviewGrammaticalContext({...f,elisionEvidence:v}).hints.length,0);
 }
 assert.equal(reviewGrammaticalContext({...f,elisionEvidence:ev,protectedRanges:[{start:0,end:1}]}).hints.length,0);
 const absent=await collectGreekElisionEvidence({core:{async analyzeMany(){throw Error('offline');}},text:f.text});
 assert.equal(absent[0].status,'unavailable');assert.equal(reviewGrammaticalContext({...f,elisionEvidence:absent}).hints.length,0);
});
const a=la('magnus',4,'a','magna','ablativo femenino singular',4),n=la('cura',5,'n','cura','ablativo femenino singular',5),adv=la('iam',6,'d','iam','invariable',6),gen=la('animus',7,'n','animi','genitivo masculino singular',7);
test('Latin agreement over a verified genitive or adverb preserves all exact readings and requires confirmation',()=>{
 for(const [word,gap,kind] of [['iam',adv,'adverb'],['animi',gen,'genitive']]){
  const f=fixture('la','magna '+word+' cura',{magna:[a],[word]:[gap],cura:[n]});
  const h=reviewGrammaticalContext(f).hints.find(h=>h.rule==='gapped-latin-nominal-agreement');
  assert(h);assert.equal(h.pairs[0].traits.gapKind,kind);assert.equal(h.pairs[0].traits.gap[0].exact,word);assert(h.risks.includes('gapped-nominal-attachment-unresolved'));assert.equal(h.selected,null);
  assert(!reviewGrammaticalContext({...f,discontinuous:false}).hints.some(h=>h.rule.startsWith('gapped')));
 }
});
test('Latin agreement does not cross coordination, punctuation, protected spans or competing noun',()=>{
 const et=la('et',8,'c','et','invariable',8),puella=la('puella',9,'n','puella','ablativo femenino singular',9);
 for(const [text,rows] of [['magna et cura',{et:[et]}],['magna, iam cura',{iam:[adv]}],['magna puella cura',{puella:[puella]}]]){
  const f=fixture('la',text,{magna:[a],cura:[n],...rows});
  assert(!reviewGrammaticalContext(f).hints.some(h=>h.rule==='gapped-latin-nominal-agreement'));
 }
 const f=fixture('la','magna iam cura',{magna:[a],iam:[adv],cura:[n]});
 assert(!reviewGrammaticalContext({...f,protectedRanges:[{start:6,end:9}]}).hints.some(h=>h.rule.startsWith('gapped')));
});

test('Ionic ἀπʼ ὅτευ retains separate full-form query and exact dialect witness',async()=>{
 const rows={'ὅτευ':[gr('ὅστις',65430,'ὅτευ','masc/neut gen sg (epic ionic)',1260)]};
 const f=fixture('grc','ἀπʼ ὅτευ',rows),ev=await collectGreekElisionEvidence({core,text:f.text});
 const review=reviewGrammaticalContext({...f,elisionEvidence:ev}),h=review.hints.find(h=>h.orthography?.kind==='bounded-ionic-elision');
 assert.ok(h);assert.equal(h.expectedCase,'genitive');assert.equal(h.dependent.readings[0].sourceTagId,1260);assert.equal(h.selected,null);
 const s=createContextDecisionSession({language:f.language,text:f.text,documentId:'D',revision:'1',review});assert.equal(s.list()[0].confirmed,false);
 const broken=structuredClone(review);broken.hints[0].dependent.readings[0].sourceTagId=1259;assert.throws(()=>createContextDecisionSession({language:f.language,text:f.text,documentId:'D',revision:'1',review:broken}),/Invalid Ionic elision witness/);
 const falseWitness=fixture('grc',f.text,{'ὅτευ':[gr('ὅστις',65430,'ὅτευ','masc/neut gen sg',1259)]});assert.equal(reviewGrammaticalContext({...falseWitness,elisionEvidence:ev}).hints.length,0);
});

test('fully witnessed long Greek attributive structure is a bounded advisory, not a clause parser',async()=>{
 const text='τὰς δʼ ἐπʼ Ἰλλυριοὺς καὶ Παίονας αὐτοῦ καὶ πρὸς Ἀρύββαν καὶ ὅποι τις ἂν εἴποι παραλείπω στρατείας.';
 const rows={
 'τὰς':[gr('ὁ',65371,'τάς','fem acc pl',176)],
 'Ἰλλυριοὺς':[gr('Ἰλλυριός',2702,'Ἰλλυριούς','masc acc pl',184)],
 'καὶ':[gr('καί',50463,'καί','indeclform (conj)',321)],
 'Παίονας':[gr('Παίων',7669,'Παίονας','masc acc pl',184)],
 'αὐτοῦ':[gr('αὐτός',24704,'αὐτοῦ','masc gen sg',96)],
 'πρὸς':[gr('πρός',76688,'πρός','indeclform (prep)',112)],
 'Ἀρύββαν':[gr('Ἀρύββης',2039,'Ἀρύββαν','masc acc sg (epic doric aeolic)',449)],
 'ὅποι':[gr('ὅποι',65399,'ὅποι','indeclform (adverb)',11)],
 'τις':[gr('τις',90978,'τις','masc/fem nom sg',84)],
 'ἂν':[gr('ἄν',11444,'ἄν','indeclform (particle)',3976)],
 'εἴποι':[gr('εἶπον',41963,'εἴποι','aor opt act 3rd sg',43)],
 'παραλείπω':[gr('παραλείπω',70563,'παραλείπω','pres ind act 1st sg',126)],
 'στρατείας':[gr('στρατεία',86009,'στρατείας','fem acc pl',176)]};
 const source={async analyzeMany(q){return q.map(w=>analyze('grc',w,w==='δέ'?[gr('δέ',27403,'δέ','indeclform (particle)',3976)]:w==='ἐπί'?[gr('ἐπί',111,'ἐπί','indeclform (prep)',112)]:[]));}};
 const f=fixture('grc',text,rows),ev=await collectGreekElisionEvidence({core:source,text}),review=reviewGrammaticalContext({...f,elisionEvidence:ev});
 const pick=r=>r.hints.find(h=>h.pairs?.some(p=>p.traits.gapKind==='greek-long-coordinated-attributive'));
 assert.ok(pick(review));assert.equal(pick(review).selected,null);
 const s=createContextDecisionSession({language:f.language,text,documentId:'D',revision:'1',review}),p=s.list().find(p=>p.traits.gapKind==='greek-long-coordinated-attributive');assert.ok(p);assert.equal(p.traits.gap.length,15);assert.equal(p.confirmed,false);s.confirm({proposalId:p.proposalId,confirmed:true});
 const wrong=structuredClone(review);pick(wrong).pairs[0].traits.gap[12].readings[0].sourceTagId=3977;assert.throws(()=>createContextDecisionSession({language:f.language,text,documentId:'D',revision:'1',review:wrong}),/Invalid long Greek attributive proof/);
 const protectedSpan={start:text.indexOf('Παίονας'),end:text.indexOf('Παίονας')+'Παίονας'.length};assert.equal(pick(reviewGrammaticalContext({...f,elisionEvidence:ev,protectedRanges:[protectedSpan]})),undefined);
 const bad=structuredClone(f);bad.evidence.find(e=>e.exact==='Παίονας').analysis.candidates[0].readings[0].genders=['feminine'];assert.equal(pick(reviewGrammaticalContext({...bad,elisionEvidence:ev})),undefined);
});
