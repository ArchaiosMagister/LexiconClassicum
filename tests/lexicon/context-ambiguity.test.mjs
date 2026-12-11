import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {tokenize} from '../../experimental/phraseology/recognizer.mjs';
import {tokenizeGreek} from '../../experimental/phraseology/greek-phraseology.mjs';
import {reviewGrammaticalContext} from '../../experimental/lexicon/contextual-evidence.mjs';
import {createContextDecisionSession} from '../../experimental/lexicon/context-decisions.mjs';
import {normalizeEngineCandidates,makeAnalysis} from '../../lexicon-contract.mjs';

test('new frozen contrast corpus has exact anchors and explicit controls',()=>{
 const corpus=JSON.parse(readFileSync(new URL('../../experimental/lexicon/context-ambiguity-corpus.json',import.meta.url),'utf8'));
 assert.equal(corpus.frozenAgainst,'8e84f9ee0028df22301b85d1ed425a7286a959c0');
 const ids=new Set();
 for(const f of corpus.fixtures){assert(!ids.has(f.id));ids.add(f.id);const t=(f.language==='la'?tokenize:tokenizeGreek)(f.text);
  for(const e of f.expect){assert.equal(t[e.leftIndex].word,e.leftExact);assert.equal(t[e.rightIndex].word,e.rightExact);if(e.absent)assert(e.reason);}
 }
});
const gr=(lemma,id,forme,tag,tagId)=>({lemma,base:lemma,sourceId:String(id),readings:[{forme,tag,tagId,morpho:'',exact:true}]});
const raw={'διὰ':[gr('διά',1,'διά','indeclform (prep)',1)],'φόβου':[gr('φόβος',2,'φόβου','masc gen sg',2)],'μέγεθος':[gr('μέγεθος',3,'μέγεθος','neut nom/voc/acc sg',3)],'τῆς':[gr('ὁ',4,'τῆς','fem gen sg',4)],'πόλεως':[gr('πόλις',5,'πόλεως','fem gen sg',5)]};
function review(text,protectedRanges=[]){
 const evidence=tokenizeGreek(text).map(t=>{const analysis=makeAnalysis({language:'grc',word:t.word,candidates:normalizeEngineCandidates('grc',raw[t.word]??[])});return {start:t.start,end:t.end,exact:t.word,status:analysis.status,analysis};});
 return reviewGrammaticalContext({language:'grc',text,evidence,extended:true,discontinuous:true,protectedRanges});
}
const create=(text,r=review(text))=>createContextDecisionSession({language:'grc',text,documentId:'D',revision:'1',review:r});
test('competing governed heads are preserved and both marked, not simultaneously confirmed',()=>{
 const text='διὰ φόβου μέγεθος',r=review(text),s=create(text,r),p=s.list();
 const adjacent=p.find(v=>v.rule==='adjacent-preposition-case'),gapped=p.find(v=>v.rule==='gapped-preposition-case');
 assert(adjacent&&gapped);
 assert(adjacent.risks.includes('competing-governed-head'));assert(gapped.risks.includes('competing-governed-head'));
 assert.equal(gapped.traits.gapKind,'genitive-dependent');assert.equal(gapped.traits.gap[0].exact,'φόβου');
 s.confirm({proposalId:adjacent.proposalId,confirmed:true});
 assert.equal(s.list().find(v=>v.proposalId===gapped.proposalId).conflictsWithConfirmed[0].reason,'competing-governed-head');
 const saved=s.snapshot();
 assert.throws(()=>s.confirm({proposalId:gapped.proposalId,confirmed:true,replace:true}),/incompatibles/);
 assert.throws(()=>s.restore({...saved,proposalIds:[adjacent.proposalId,gapped.proposalId]}),/conflicting/);
 assert.deepEqual(s.snapshot(),saved);
 s.revoke({proposalId:adjacent.proposalId,confirmed:true});
 s.confirm({proposalId:gapped.proposalId,confirmed:true});assert.equal(s.confirmed().length,1);assert.equal(s.list().length,p.length);
});
test('genitive bridge does not cross punctuation, protection or an article',()=>{
 for(const r of [review('διὰ φόβου, μέγεθος'),review('διὰ φόβου μέγεθος',[{start:4,end:9}]),review('διὰ τῆς πόλεως')])
  assert(!r.hints.some(h=>h.gapKind==='genitive-dependent'));
});
test('shared occurrence with same native tag can still impose mutually incompatible cases',()=>{
 const t='διὰ φόβου μέγεθος',r=review(t),h=r.hints.find(h=>h.gapKind==='genitive-dependent');
 const a=h.dependent.readings[0],b=h.gap[0].readings[0];
 const other={rule:'adjacent-greek-article-agreement',left:{...h.gap[0]},right:{...h.dependent},pairs:[{left:b,right:a,traits:{gender:'neuter',number:'singular',cases:['nominative']}}],selected:null,requiresConfirmation:true};
 const s=create(t,{...r,hints:[h,other]}),p=s.list();
 s.confirm({proposalId:p[0].proposalId,confirmed:true});assert.equal(s.list()[1].conflictsWithConfirmed[0].reason,'incompatible-case');
});
test('compatible article and governing preposition confirmations remain independent',()=>{
 const t='διὰ τῆς πόλεως',s=create(t),p=s.list(),prep=p.find(x=>x.rule==='adjacent-preposition-case'),agreement=p.find(x=>x.rule==='adjacent-greek-article-agreement');
 assert(prep&&agreement);s.confirm({proposalId:prep.proposalId,confirmed:true});s.confirm({proposalId:agreement.proposalId,confirmed:true});assert.equal(s.confirmed().length,2);
});

test('mixed-category cum does not claim a nearby finite subjunctive clause as prepositional',()=>{
 const la=(lemma,id,pos,forme,morpho,tagId)=>({lemma,sourceId:String(id),pos,readings:[{forme,morpho,tag:'synthetic '+tagId,tagId,enclitic:''}]});
 const raw={
  cum:[la('cum',11,'rd','cum','invariable',416),la('cum',12,'c','cum','invariable',416)],
  magna:[la('magnus',13,'a','magna','ablativo femenino singular',30)],
  cura:[la('cura',14,'n','cura','ablativo femenino singular',6)],
  laborat:[la('laboro',15,'v','laborat','presente de indicativo activo, 3ª pers. singular',123)],
  laboraverit:[la('laboro',15,'v','laboraverit','perfecto de subjuntivo activo, 3ª pers. singular',153)]
 };
 function get(text){
  const evidence=tokenize(text).map(t=>{const analysis=makeAnalysis({language:'la',word:t.word,candidates:normalizeEngineCandidates('la',raw[t.word]??[])});return {start:t.start,end:t.end,exact:t.word,status:analysis.status,analysis};});
  const before=structuredClone(evidence);
  const review=reviewGrammaticalContext({language:'la',text,evidence,extended:true,discontinuous:true});
  assert.deepEqual(evidence,before);return review.hints;
 }
 const prep=h=>h.rule==='adjacent-preposition-case'&&h.governor.exact==='cum';
 assert(get('cum cura laborat').some(prep));
 assert(!get('cum cura laboraverit').some(prep));
 assert(get('magna cum cura laboraverit').some(prep));
 assert(get('cum cura, laboraverit').some(prep));
});
