import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewGrammaticalContext} from '../../experimental/lexicon/contextual-evidence.mjs';
import {createContextDecisionSession} from '../../experimental/lexicon/context-decisions.mjs';
import {normalizeEngineCandidates,makeAnalysis} from '../../lexicon-contract.mjs';
const la=(lemma,id,pos,forme,morpho,tagId)=>({lemma,base:lemma,sourceId:String(id),pos,readings:[{forme,morpho,tag:'synthetic '+tagId,tagId,enclitic:''}]});
const gr=(lemma,id,forme,tag,tagId,exact=true)=>({lemma,base:lemma,sourceId:String(id),readings:[{forme,tag,tagId,morpho:'',exact}]});
function fixture(language,text,rows){
 let cursor=0;
 const evidence=rows.map(([word,candidates])=>{const start=text.indexOf(word,cursor);assert(start>=0);cursor=start+word.length;
  return {start,end:cursor,exact:word,status:'ok',analysis:makeAnalysis({language,word,candidates:normalizeEngineCandidates(language,candidates)})};});
 return {language,text,evidence,extended:true,discontinuous:true};
}
const p=gr('περί',1,'περὶ','indeclform (prep)',1),m=gr('μέν',2,'μὲν','indeclform (particle)',2),
 o=gr('οὖν',3,'οὖν','indeclform (particle)',3),n=gr('λόγος',4,'λόγου','masc gen sg',4);
const prep=()=>fixture('grc','περὶ μὲν οὖν λόγου',[['περὶ',[p]],['μὲν',[m]],['οὖν',[o]],['λόγου',[n]]]);
test('two explicitly documented Greek particles retain all native gap readings and no automatic choice',()=>{
 const f=prep(),before=structuredClone(f),h=reviewGrammaticalContext(f).hints;
 assert.equal(h.length,1);assert.equal(h[0].rule,'gapped-preposition-case');assert.equal(h[0].expectedCase,'genitive');
 assert.deepEqual(h[0].gap.map(t=>[t.exact,t.readings[0].sourceId]),[['μὲν','2'],['οὖν','3']]);assert.equal(h[0].selected,null);assert.deepEqual(f,before);
 assert.equal(reviewGrammaticalContext({...f,discontinuous:false}).hints.length,0);
 const s=createContextDecisionSession({language:f.language,text:f.text,documentId:'D',revision:'1',review:reviewGrammaticalContext(f)});
 const v=s.list()[0];assert.equal(v.traits.gap.length,2);assert.equal(v.confirmed,false);
 s.confirm({proposalId:v.proposalId,confirmed:true});assert.equal(s.confirmed().length,1);
});
test('gapped prepositions require every exact tagged particle and respect boundaries',()=>{
 for(const mutate of [
  f=>f.evidence[1].analysis.candidates[0].readings[0].exact=false,
  f=>f.evidence[2].analysis.candidates[0].lemma='ἄλλος',
  f=>f.evidence[1].analysis.candidates[0].readings[0].partsOfSpeech=[],
  f=>f.evidence.push(f.evidence[1]),
  f=>f.protectedRanges=[{start:f.evidence[1].start,end:f.evidence[1].end}]
 ]){const f=prep();mutate(f);assert.equal(reviewGrammaticalContext(f).hints.length,0);}
 const f=fixture('grc','περὶ, μὲν οὖν λόγου',[['περὶ',[p]],['μὲν',[m]],['οὖν',[o]],['λόγου',[n]]]);assert.equal(reviewGrammaticalContext(f).hints.length,0);
});
test('Latin perfect across one verified adverb retains passive source tag, not semantic voice',()=>{
 const part=la('audeo',5,'v','ausi','participio de perfecto pasivo: nominativo masculino plural',5),
 adverb=la('non',6,'d','non','invariable',6),aux=la('sum',7,'v','sunt','presente de indicativo activo, 3ª pers. plural',7);
 const f=fixture('la','ausi non sunt',[['ausi',[part]],['non',[adverb]],['sunt',[aux]]]);
 const h=reviewGrammaticalContext(f).hints[0];assert.equal(h.rule,'gapped-latin-perfect-construction');
 assert.equal(h.pairs[0].traits.possibleTense,'perfect');assert.equal(h.pairs[0].traits.gap[0].exact,'non');
 const j=structuredClone(f);j.evidence[1].analysis.candidates[0].posRaw='n';assert.equal(reviewGrammaticalContext(j).hints.length,0);
});
test('Greek three-way article agreement requires one common gender, case and number',()=>{
 const f=fixture('grc','τὴν καλήν οἰκίαν',[['τὴν',[gr('ὁ',8,'τὴν','fem acc sg',8)]],['καλήν',[gr('καλός',9,'καλήν','fem acc sg',9)]],['οἰκίαν',[gr('οἰκία',10,'οἰκίαν','fem acc sg',10)]]]);
 const h=reviewGrammaticalContext(f).hints.find(h=>h.rule==='gapped-greek-article-agreement');assert.equal(h.pairs.length,1);assert.deepEqual(h.pairs[0].traits.cases,['accusative']);assert.equal(h.pairs[0].traits.gap[0].readings[0].sourceId,'9');
 f.evidence[1].analysis.candidates[0].readings[0].genders=['masculine'];assert.equal(reviewGrammaticalContext(f).hints.some(h=>h.rule.startsWith('gapped')),false);
});
test('do not bridge adversative or distributive Greek article uses merely by agreement',()=>{
 const f=fixture('grc','τοὺς δὲ φίλους',[['τοὺς',[gr('ὁ',8,'τοὺς','masc acc pl',8)]],['δὲ',[gr('δέ',11,'δὲ','indeclform (particle)',11)]],['φίλους',[gr('φίλος',12,'φίλους','masc acc pl',12)]]]);
 assert.equal(reviewGrammaticalContext(f).hints.some(h=>h.rule==='gapped-greek-article-agreement'),false);
});
test('praeter combined source category is allowed but expressly ambiguous',()=>{
 const f=fixture('la','praeter opinionem',[['praeter',[la('praeter',13,'cr','praeter','invariable',13)]],['opinionem',[la('opinio',14,'n','opinionem','acusativo singular',14)]]]);
 const h=reviewGrammaticalContext(f).hints[0];assert.equal(h.expectedCase,'accusative');assert.deepEqual(h.risks,['governor-category-ambiguous']);
});
test('competing neighbouring agreement and governor categories stay advisory',()=>{
 const f=fixture('la','turba mea fama',[['turba',[la('turba',15,'n','turba','ablativo femenino singular',15)]],['mea',[la('meus',16,'a','mea','ablativo femenino singular',16)]],['fama',[la('fama',17,'n','fama','ablativo femenino singular',17)]]]);
 const h=reviewGrammaticalContext(f).hints;assert.equal(h.length,2);assert.ok(h.every(v=>v.risks.includes('competing-nominal-neighbour')&&v.selected===null));
});

test('nested Greek genitives require exact compatible inner readings and preserve their identities',()=>{
 const f=fixture('grc','τῷ τοῦ φίλου παιδί',[['τῷ',[gr('ὁ',20,'τῷ','masc/neut dat sg',20)]],['τοῦ',[gr('ὁ',20,'τοῦ','masc/neut gen sg',21)]],['φίλου',[gr('φίλος',21,'φίλου','masc gen sg',22)]],['παιδί',[gr('παῖς',22,'παιδί','masc/fem dat sg',23)]]]);
 const review=reviewGrammaticalContext(f);
 const h=review.hints.find(h=>h.rule==='gapped-greek-article-agreement'&&h.left.exact==='τῷ'&&h.right.exact==='παιδί');
 assert.ok(h);const p=h.pairs.find(p=>p.traits.gapKind==='embedded-genitive-np');assert.ok(p);
 assert.equal(p.traits.embedded.case,'genitive');assert.equal(p.traits.embedded.gender,'masculine');assert.equal(p.traits.embedded.number,'singular');
 assert.deepEqual(p.traits.gap.map(x=>[x.exact,x.readings[0].sourceTagId]),[['τοῦ',21],['φίλου',22]]);
 assert.ok(p.traits.gap.every(x=>x.readings.length===1));
 const s=createContextDecisionSession({language:f.language,text:f.text,documentId:'D',revision:'1',review});
 const outer=s.list().find(p=>p.traits.gapKind==='embedded-genitive-np'),inner=s.list().find(p=>p.rule==='adjacent-greek-article-agreement'&&p.left.exact==='τοῦ'&&p.right.exact==='φίλου');
 assert.ok(outer&&inner);s.confirm({proposalId:outer.proposalId,confirmed:true});s.confirm({proposalId:inner.proposalId,confirmed:true});assert.equal(s.confirmed().length,2);
 const bad=structuredClone(f);bad.evidence[2].analysis.candidates[0].readings[0].exact=false;
 assert.equal(reviewGrammaticalContext(bad).hints.some(h=>h.pairs?.some(p=>p.traits.gapKind==='embedded-genitive-np')),false);
});
test('postpositive article hypothesis needs a bounded exact verbal witness, which stays advisory',()=>{
 const rows=[['τὴν',[gr('ὁ',30,'τὴν','fem acc sg',30)]],['δὲ',[gr('δέ',31,'δὲ','indeclform (particle)',31)]],['πόλιν',[gr('πόλις',32,'πόλιν','fem acc sg',32)]],['ἔσωσαν',[gr('σῴζω',33,'ἔσωσαν','aor ind act 3rd pl',33)]]];
 const f=fixture('grc','τὴν δὲ πόλιν ἔσωσαν',rows),review=reviewGrammaticalContext(f);
 const h=review.hints.find(h=>h.rule==='gapped-greek-article-agreement');assert.ok(h);
 assert.equal(h.pairs[0].traits.contextWitness.exact,'ἔσωσαν');assert.equal(h.pairs[0].traits.contextWitness.readings[0].sourceTagId,33);assert.equal(h.selected,null);
 assert.ok(h.risks.includes('postpositive-article-attachment-unresolved'));
 for(const text of ['τὴν δὲ πόλιν, ἔσωσαν','τὴν δὲ πόλιν. ἔσωσαν'])assert.equal(reviewGrammaticalContext(fixture('grc',text,rows)).hints.some(h=>h.rule==='gapped-greek-article-agreement'),false);
 const stale=structuredClone(review);stale.hints.find(h=>h.rule==='gapped-greek-article-agreement').pairs[0].traits.contextWitness.exact='stale';
 assert.throws(()=>createContextDecisionSession({language:f.language,text:f.text,documentId:'D',revision:'1',review:stale}),/Invalid contextual clause witness/);
});
test('combined Latin adjective-pronoun tags are allowed for documented possessives only',()=>{
 const rows=[['cura',[la('cura',40,'n','cura','ablativo femenino singular',40)]],['nostra',[la('noster',41,'ap','nostra','ablativo femenino singular',41)]]];
 const f=fixture('la','cura nostra',rows);
 assert.ok(reviewGrammaticalContext(f).hints.some(h=>h.rule==='adjacent-latin-nominal-agreement'));
 f.evidence[1].analysis.candidates[0].lemma='alius';assert.equal(reviewGrammaticalContext(f).hints.some(h=>h.rule==='adjacent-latin-nominal-agreement'),false);
});

test('personal-pronoun bridge preserves a distinct case and exact nearby finite verb; no generic hyperbaton',()=>{
 const rows=[['magno',[la('magnus',50,'a','magno','ablativo masculino singular',50)]],['me',[la('ego',51,'p','me','acusativo masculino singular',51),la('ego',51,'p','me','ablativo masculino singular',52)]],['metu',[la('metus',53,'n','metu','ablativo masculino singular',53)]],['liberavi',[la('libero',54,'v','liberavi','perfecto de indicativo activo, 1ª pers. singular',54)]]];
 const f=fixture('la','magno me metu liberavi',rows),before=structuredClone(f),review=reviewGrammaticalContext(f);
 const h=review.hints.find(h=>h.rule==='gapped-latin-nominal-agreement'&&h.pairs?.some(p=>p.traits.gapKind==='personal-pronoun'));assert.ok(h);
 const p=h.pairs[0];assert.equal(p.traits.gapCase,'accusative');assert.deepEqual(p.traits.cases,['ablative']);assert.equal(p.traits.gap[0].readings[0].sourceTagId,51);
 assert.equal(p.traits.contextWitness.exact,'liberavi');assert.equal(p.traits.contextWitness.readings[0].sourceTagId,54);assert.ok(h.risks.includes('personal-pronoun-attachment-unresolved'));assert.deepEqual(f,before);
 const sessionArgs={language:'la',text:f.text,documentId:'D',revision:'1',review};
 const s=createContextDecisionSession(sessionArgs),v=s.list().find(p=>p.traits.gapKind==='personal-pronoun');
 assert.ok(v);s.confirm({proposalId:v.proposalId,confirmed:true});
 const saved=s.snapshot(),next=createContextDecisionSession(sessionArgs);next.restore(saved);assert.equal(next.confirmed().length,1);
 const bad=structuredClone(review);bad.hints.find(h=>h.rule==='gapped-latin-nominal-agreement').pairs[0].traits.gapCase='ablative';
 assert.throws(()=>createContextDecisionSession({...sessionArgs,review:bad}),/Invalid personal pronoun proof/);
 const cut=fixture('la','magno me metu, liberavi',rows);assert.equal(reviewGrammaticalContext(cut).hints.some(h=>h.pairs?.some(p=>p.traits.gapKind==='personal-pronoun')),false);
 const noVerb=fixture('la','magno me metu',rows.slice(0,3));assert.equal(reviewGrammaticalContext(noVerb).hints.some(h=>h.pairs?.some(p=>p.traits.gapKind==='personal-pronoun')),false);
 f.evidence[1].analysis.candidates.forEach(c=>{c.lemma='is';});assert.equal(reviewGrammaticalContext(f).hints.some(h=>h.pairs?.some(p=>p.traits.gapKind==='personal-pronoun')),false);
});
test('abs has explicit extended native prepositional evidence and does not rewrite the surface',()=>{
 const f=fixture('la','abs te',[['abs',[la('a',1,'r','abs','invariable',416)]],['te',[la('tu',22905,'p','te','ablativo masculino singular',18)]]]);
 const h=reviewGrammaticalContext(f).hints.find(h=>h.rule==='adjacent-preposition-case');assert.ok(h);assert.equal(h.expectedCase,'ablative');assert.equal(h.governor.exact,'abs');assert.equal(h.governor.readings[0].lemma,'a');
 assert.equal(reviewGrammaticalContext({...f,extended:false}).hints.length,0);
});

test('embedded Greek PP witnesses survive explicit confirmation and conflict checks',()=>{
 const rows=[['ἡ',[gr('ὁ',60,'ἡ','fem nom sg',60)]],['ἐκ',[gr('ἐκ',61,'ἐκ','indeclform (prep)',61)]],['τῆς',[gr('ὁ',60,'τῆς','fem gen sg',62)]],['νήσου',[gr('νῆσος',63,'νήσου','fem gen sg',63)]],['γυνή',[gr('γυνή',64,'γυνή','fem nom sg',64)]]];
 const f=fixture('grc','ἡ ἐκ τῆς νήσου γυνή',rows),before=structuredClone(f),review=reviewGrammaticalContext(f);
 assert.deepEqual(f,before);
 const session=createContextDecisionSession({language:f.language,text:f.text,documentId:'D',revision:'1',review});
 const outer=session.list().find(p=>p.traits.gapKind==='embedded-preposition-np');
 assert.ok(outer);assert.equal(outer.confirmed,false);assert.equal(outer.traits.gap.length,3);
 assert.deepEqual(outer.traits.gap.map(x=>[x.exact,x.readings[0].sourceTagId]),[['ἐκ',61],['τῆς',62],['νήσου',63]]);
 assert.deepEqual(outer.traits.embedded,{case:'genitive',gender:'feminine',number:'singular'});
 assert.ok(outer.risks.includes('embedded-preposition-attachment-unresolved'));
 session.confirm({proposalId:outer.proposalId,confirmed:true});
 const saved=session.snapshot(),other=createContextDecisionSession({language:f.language,text:f.text,documentId:'D',revision:'1',review});other.restore(saved);assert.deepEqual(other.snapshot(),saved);
 const bad=structuredClone(review);bad.hints.find(h=>h.pairs?.some(p=>p.traits.gapKind==='embedded-preposition-np')).pairs[0].traits.gap[1].readings.push({identity:'extra',sourceTagId:99});
 assert.throws(()=>createContextDecisionSession({language:f.language,text:f.text,documentId:'D',revision:'1',review:bad}),/Invalid embedded preposition proof/);
 const boundary=fixture('grc','ἡ ἐκ τῆς νήσου, γυνή',rows);assert.ok(!reviewGrammaticalContext(boundary).hints.some(h=>h.pairs?.some(p=>p.traits.gapKind==='embedded-preposition-np')));
});
test('bare embedded Greek PP does not block unrelated dual readings or admit same-case competition',()=>{
 const rows=[['ὁ',[gr('ὁ',70,'ὁ','masc nom sg',70)]],['ἐν',[gr('ἐν',71,'ἐν','indeclform (prep)',71)]],['πόλει',[gr('πόλις',72,'πόλει','fem dat sg',72),gr('πόλις',72,'πόλει','fem nom/voc/acc dual',73)]],['φίλος',[gr('φίλος',74,'φίλος','masc nom sg',74)]]];
 const f=fixture('grc','ὁ ἐν πόλει φίλος',rows);
 assert.ok(reviewGrammaticalContext(f).hints.some(h=>h.pairs?.some(p=>p.traits.gapKind==='embedded-preposition-np'&&p.traits.cases.includes('nominative'))));
 const g=fixture('grc','τὸν κατὰ νόμον ἄνδρα',[['τὸν',[gr('ὁ',70,'τὸν','masc acc sg',75)]],['κατὰ',[gr('κατά',76,'κατὰ','indeclform (prep)',76)]],['νόμον',[gr('νόμος',77,'νόμον','masc acc sg',77)]],['ἄνδρα',[gr('ἀνήρ',78,'ἄνδρα','masc acc sg',78)]]]);
 assert.ok(!reviewGrammaticalContext(g).hints.some(h=>h.pairs?.some(p=>p.traits.gapKind==='embedded-preposition-np')));
});
test('particle chain retains exact modifier witness without claiming nominal role',()=>{
 const f=fixture('grc','ὁ δὲ σοφὸς ἀνήρ',[['ὁ',[gr('ὁ',80,'ὁ','masc nom sg',80)]],['δὲ',[gr('δέ',81,'δὲ','indeclform (particle)',81)]],['σοφὸς',[gr('σοφός',82,'σοφὸς','masc nom sg',82)]],['ἀνήρ',[gr('ἀνήρ',83,'ἀνήρ','masc nom sg',83)]]]);
 const review=reviewGrammaticalContext(f),session=createContextDecisionSession({language:f.language,text:f.text,documentId:'D',revision:'1',review}),p=session.list().find(x=>x.traits.gapKind==='particle-nominal-chain');
 assert.ok(p);assert.ok(p.risks.includes('postpositive-nominal-head-unresolved'));assert.equal(p.traits.gap[1].readings[0].sourceTagId,82);
 assert.throws(()=>session.confirm({proposalId:p.proposalId}),/Explicit/);session.confirm({proposalId:p.proposalId,confirmed:true});
 const bad=structuredClone(f);bad.evidence[2].analysis.candidates[0].readings[0].exact=false;assert.ok(!reviewGrammaticalContext(bad).hints.some(h=>h.pairs?.some(p=>p.traits.gapKind==='particle-nominal-chain')));
});
test('Latin demonstrative with personal witness and indefinite determiner are confirmable only explicitly',()=>{
 const f=fixture('la','hanc mihi curam imposuit',[['hanc',[la('hic',90,'ap','hanc','acusativo femenino singular',90)]],['mihi',[la('ego',91,'p','mihi','dativo masculino singular',91)]],['curam',[la('cura',92,'n','curam','acusativo femenino singular',92)]],['imposuit',[la('impono',93,'v','imposuit','perfecto de indicativo activo, 3ª pers. singular',93)]]]);
 const review=reviewGrammaticalContext(f),session=createContextDecisionSession({language:f.language,text:f.text,documentId:'D',revision:'1',review}),p=session.list().find(x=>x.traits.leftRole==='demonstrative');
 assert.ok(p);assert.equal(p.traits.gapCase,'dative');assert.ok(p.risks.includes('demonstrative-pronominal-use-unresolved'));session.confirm({proposalId:p.proposalId,confirmed:true});
 const g=fixture('la','parva quadam spe',[['parva',[la('parvus',94,'a','parva','ablativo femenino singular',94)]],['quadam',[la('quidam',95,'p','quadam','ablativo femenino singular',95)]],['spe',[la('spes',96,'n','spe','ablativo femenino singular',96)]]]);
 const gr=reviewGrammaticalContext(g),s2=createContextDecisionSession({language:g.language,text:g.text,documentId:'D',revision:'1',review:gr}),q=s2.list().find(x=>x.traits.gapKind==='indefinite-determiner');
 assert.ok(q);assert.equal(q.traits.gap[0].readings[0].sourceTagId,95);s2.confirm({proposalId:q.proposalId,confirmed:true});
 const bad=structuredClone(g);bad.evidence[1].analysis.candidates[0].readings[0].grammaticalCases=['nominative'];assert.ok(!reviewGrammaticalContext(bad).hints.some(h=>h.pairs?.some(p=>p.traits.gapKind==='indefinite-determiner')));
});

test('genitive/participle competition keeps exact witness and distinct outer case; no unrestricted skipping',()=>{
 const rows=[['magna',[la('magnus',101,'a','magna','nominativo femenino singular',101)]],['damnatorum',[la('damno',102,'v','damnatorum','participio de perfecto pasivo: genitivo masculino plural',102),la('damnatus',103,'a','damnatorum','genitivo masculino plural',103)]],['turba',[la('turba',104,'n','turba','nominativo femenino singular',104)]]];
 const f=fixture('la','magna damnatorum turba',rows),before=structuredClone(f),review=reviewGrammaticalContext(f);
 const s=createContextDecisionSession({language:f.language,text:f.text,documentId:'D',revision:'1',review}),p=s.list().find(x=>x.traits.gapKind==='genitive-nominal-competition');
 assert.ok(p);assert.deepEqual(p.traits.cases,['nominative']);assert.equal(p.traits.embedded.sourceRole,'participle');assert.equal(p.traits.gap[0].readings[0].sourceTagId,102);assert.ok(p.risks.includes('genitive-nominal-role-unresolved'));assert.equal(s.confirmed().length,0);s.confirm({proposalId:p.proposalId,confirmed:true});assert.deepEqual(f,before);
 const b=fixture('la','magna damnatorum, turba',rows);assert.ok(!reviewGrammaticalContext(b).hints.some(h=>h.pairs?.some(p=>p.traits.gapKind==='genitive-nominal-competition')));
 const only=structuredClone(f);only.evidence[1].analysis.candidates.shift();assert.ok(!reviewGrammaticalContext(only).hints.some(h=>h.pairs?.some(p=>p.traits.gapKind==='genitive-nominal-competition')));
});

test('Latin genitive homograph bridge records both native identities and abstains on competing governed case',()=>{
 const native=(lemma,id,pos,surface,raw,tagId,tag)=>({lemma,sourceId:id,pos,readings:[{forme:surface,morpho:raw,tagId,tag,enclitic:''}]});
 const prep=native('in','10','r','in','invariable',500,'preposition'),gen=native('rex','11','n','regis','genitivo singular',4,'genitive singular'),verb=native('rego','12','v','regis','presente de indicativo activo, 2ª pers. singular',122,'present indicative active 2nd singular'),head=native('domus','13','n','domo','ablativo singular',6,'ablative singular');
 const make=(mid=[gen,verb],text='in regis domo')=>fixture('la',text,[['in',[prep]],['regis',mid],['domo',[head]]]);
 const find=f=>reviewGrammaticalContext(f).hints.find(h=>h.gapKind==='latin-genitive-homograph-dependent');
 const f=make(),before=structuredClone(f),h=find(f);assert.ok(h);assert.equal(h.expectedCase,'ablative');assert.equal(h.selected,null);assert.ok(h.risks.includes('interposed-category-ambiguous'));assert.ok(h.risks.includes('embedded-genitive-attachment-unresolved'));
 assert.deepEqual(h.gap[0].readings.map(r=>r.sourceId),['11']);assert.deepEqual(h.gap[0].competingReadings.map(r=>r.sourceId),['12']);assert.deepEqual(f,before);
 const review=reviewGrammaticalContext(f),session=createContextDecisionSession({language:'la',text:f.text,documentId:'D',revision:'1',review}),proposal=session.list().find(p=>p.traits.gapKind==='latin-genitive-homograph-dependent');
 assert.ok(proposal);assert.equal(session.confirmed().length,0);session.confirm({proposalId:proposal.proposalId,confirmed:true});assert.equal(session.confirmed().length,1);
 const broken=structuredClone(review);broken.hints.find(h=>h.gapKind==='latin-genitive-homograph-dependent').gap[0].competingReadings[0].sourceTagId=123;
 assert.throws(()=>createContextDecisionSession({language:'la',text:f.text,documentId:'D',revision:'1',review:broken}),/Invalid Latin genitive homograph proof/);
 const competing=native('regis','14','n','regis','ablativo singular',6,'ablative singular');
 const otherVerb=native('rego','12','v','regis','presente de indicativo activo, 3ª pers. singular',123,'present indicative active 3rd singular');
 for(const control of [make([gen,verb,competing]),make([gen,otherVerb]),make([verb]),make([gen,verb],'in regis, domo'),{...f,protectedRanges:[{start:3,end:8}]},{...f,discontinuous:false}])assert.equal(find(control),undefined);
});

test('quantity homographs preserve direct competing regime and bind exact native genitive to the occurrence',()=>{
 const n=(lemma,sourceId,pos,forme,morpho,tagId,tag)=>({lemma,sourceId,pos,readings:[{forme,morpho,tagId,tag,enclitic:''}]});
 const prep=n('in','10','r','in','invariable',500,'preposition'),rex=n('rex','19239','n','regis','genitivo singular',4,'genitive singular'),regia=n('regia','18931','n','regis','ablativo plural',12,'ablative plural'),rego=n('rego','18950','v','regis','presente de indicativo activo, 2ª pers. singular',122,'present indicative active 2nd singular'),regius=n('regius','18944','a','regis','ablativo masculino plural',24,'masculine ablative plural'),domus=n('domus','13','n','domo','ablativo singular',6,'ablative singular');
 const build=(mid=[rex,regia,rego,regius],text='in regis domo')=>fixture('la',text,[['in',[prep]],['regis',mid],['domo',[domus]]]);
 const f=build(),before=structuredClone(f),review=reviewGrammaticalContext(f);
 const h=review.hints.find(h=>h.gapKind==='latin-genitive-quantity-homograph-dependent');assert.ok(h);assert.equal(h.expectedCase,'ablative');assert.equal(h.selected,null);assert.ok(h.risks.includes('competing-governed-head'));assert.ok(h.risks.includes('quantity-homograph-unresolved'));
 assert.deepEqual(h.gap[0].competingReadings.map(r=>r.sourceId),['18931','18950','18944']);assert.deepEqual(f,before);
 const s=createContextDecisionSession({language:'la',text:f.text,documentId:'D',revision:'1',review}),g=s.list().find(p=>p.traits.gapKind==='latin-genitive-quantity-homograph-dependent'),local=s.list().find(p=>p.rule==='adjacent-preposition-case'&&p.rightReading.sourceId==='18931');
 assert.ok(g&&local);s.confirm({proposalId:local.proposalId,confirmed:true});assert.throws(()=>s.confirm({proposalId:g.proposalId,confirmed:true}),/incompatibles/);
 const broken=structuredClone(review);broken.hints.find(h=>h.gapKind==='latin-genitive-quantity-homograph-dependent').gap[0].competingReadings[0].sourceId='999';assert.throws(()=>createContextDecisionSession({language:'la',text:f.text,documentId:'D',revision:'1',review:broken}),/Invalid Latin quantity homograph proof/);
 const other=n('regina','999','n','regis','ablativo plural',12,'ablative plural');
 for(const bad of [build([rex,other]),build([regia,rego]),build([rex,regia,rego],'in regis, domo')])assert.ok(!reviewGrammaticalContext(bad).hints.some(h=>h.gapKind==='latin-genitive-quantity-homograph-dependent'));
});
test('preposition-anchored disjoint participle bridge uses an exact nonagreeing participial witness',()=>{
 const n=(lemma,sourceId,pos,forme,morpho,tagId,tag)=>({lemma,sourceId,pos,readings:[{forme,morpho,tagId,tag,enclitic:''}]});
 const p=n('ab','10','r','ab','invariable',500,'preposition'),a=n('exiguus','8032','a','exiguis','ablativo neutro plural',48,'neuter ablative plural'),m=n('proficiscor','17904','v','profecta','participio de perfecto activo nominativo femenino singular',387,'participle perfect active feminine nominative singular'),head=n('initium','11095','n','initiis','ablativo plural',12,'ablative plural');
 const base=fixture('la','ab exiguis profecta initiis',[['ab',[p]],['exiguis',[a]],['profecta',[m]],['initiis',[head]]]);
 base.latinGrammar={genderFor(c){return c.sourceId==='11095'?{genders:['neuter'],provenance:{type:'native-noun-gender'}}:null;}};
 const get=f=>reviewGrammaticalContext(f).hints.find(h=>h.pairs?.some(p=>p.traits.gapKind==='disjoint-participle'));
 const h=get(base);assert.ok(h);const r=h.pairs[0];assert.deepEqual(r.traits.cases,['ablative']);assert.equal(r.traits.precedingGovernor.exact,'ab');assert.equal(r.traits.embedded.gender,'feminine');assert.equal(h.selected,null);assert.ok(h.risks.includes('interposed-participle-attachment-unresolved'));
 const review=reviewGrammaticalContext(base),s=createContextDecisionSession({language:'la',text:base.text,documentId:'D',revision:'1',review});const v=s.list().find(p=>p.traits.gapKind==='disjoint-participle');assert.ok(v);assert.equal(s.confirmed().length,0);s.confirm({proposalId:v.proposalId,confirmed:true});
 const broken=structuredClone(review);broken.hints.find(h=>h.pairs?.some(p=>p.traits.gapKind==='disjoint-participle')).pairs[0].traits.precedingGovernor.expectedCase='accusative';assert.throws(()=>createContextDecisionSession({language:'la',text:base.text,documentId:'D',revision:'1',review:broken}),/Invalid disjoint participle proof/);
 const agreeing=n('proficiscor','17904','v','profecta','participio de perfecto activo ablativo neutro plural',420,'participle perfect active neuter ablative plural');
 const bad=fixture('la',base.text,[['ab',[p]],['exiguis',[a]],['profecta',[m,agreeing]],['initiis',[head]]]);bad.latinGrammar=base.latinGrammar;assert.equal(get(bad),undefined);
 assert.equal(get({...base,protectedRanges:[{start:0,end:2}]}),undefined);
});

test('native participial homographs preserve every competing reading and reject an agreeing noun or unknown gender',()=>{
 const n=(lemma,sourceId,pos,forme,morpho,tagId,tag)=>({lemma,sourceId,pos,readings:[{forme,morpho,tagId,tag,enclitic:''}]});
 const prep=n('per','10','r','per','invariable',500,'preposition'),adj=n('magnus','13062','a','magna','acusativo neutro plural',45,'neuter accusative plural'),part=n('proficiscor','17904','v','profectus','participio de perfecto activo nominativo masculino singular',375,'participle perfect active masculine nominative singular'),noun=n('profectus','17897','n','profectus','acusativo plural',9,'accusative plural'),head=n('periculum','16302','n','pericula','acusativo plural',9,'accusative plural');
 const build=(mid=[part,noun])=>fixture('la','per magna profectus pericula',[['per',[prep]],['magna',[adj]],['profectus',mid],['pericula',[head]]]);
 const f=build();
 f.latinGrammar={genderFor(c){return c.sourceId==='16302'?{genders:['neuter'],provenance:{type:'native-noun-grammar'}}:c.sourceId==='17897'?{genders:['masculine'],provenance:{type:'native-noun-grammar',identity:'["lexicon-identity/1","candidate","Collatinus","17897"]',sourceId:'17897',sourceKey:'profectus',rawGrammar:'us, m.'}}:null;}};
 // Construct the exact identity from the review's native reading reference
 // rather than presuppose the opaque portable key format.
 const first=reviewGrammaticalContext(f);
 const pick=r=>r.hints.find(h=>h.pairs?.some(p=>p.traits.gapKind==='disjoint-participle-homograph'));
 const firstHint=pick(first);assert.ok(firstHint);
 const proof=firstHint.pairs.find(p=>p.traits.gapKind==='disjoint-participle-homograph').traits.gap[0].competingReadings[0];
 assert.equal(proof.sourceId,'17897');assert.equal(proof.sourceTagId,9);assert.deepEqual(proof.genders,['masculine']);
 const orig=f.latinGrammar.genderFor;
 f.latinGrammar={genderFor(c,r){const g=orig(c,r);return g&&c.sourceId==='17897'?{...g,provenance:{...g.provenance,identity:proof.identity}}:g;}};
 const review=reviewGrammaticalContext(f),h=pick(review);assert.ok(h.risks.includes('interposed-category-ambiguous'));assert.equal(h.selected,null);
 const s=createContextDecisionSession({language:'la',text:f.text,documentId:'D',revision:'1',review}),v=s.list().find(p=>p.traits.gapKind==='disjoint-participle-homograph');assert.ok(v);assert.equal(s.confirmed().length,0);s.confirm({proposalId:v.proposalId,confirmed:true});
 const corrupted=structuredClone(review),bad=pick(corrupted).pairs.find(p=>p.traits.gapKind==='disjoint-participle-homograph').traits.gap[0].competingReadings[0];
 bad.genders=['neuter'];bad.genderEvidence.rawGrammar='us, n.';assert.throws(()=>createContextDecisionSession({language:'la',text:f.text,documentId:'D',revision:'1',review:corrupted}),/Compatible intervening nominal reading/);
 const unknown={...f,latinGrammar:{genderFor(c,r){return c.sourceId==='17897'?null:orig(c,r);}}};assert.equal(pick(reviewGrammaticalContext(unknown)),undefined);
 const wrong=build([part,{...noun,sourceId:'999'}]);wrong.latinGrammar=f.latinGrammar;assert.equal(pick(reviewGrammaticalContext(wrong)),undefined);
});

test('participial homograph profile and confirmation use the same Latin u/v folding',()=>{
 const n=(lemma,sourceId,pos,forme,morpho,tagId,tag)=>({lemma,sourceId,pos,readings:[{forme,morpho,tagId,tag,enclitic:''}]});
 const prep=n('in','10','r','in','invariable',500,'preposition'),adj=n('magnus','13062','a','magnis','ablativo neutro plural',48,'neuter ablative plural'),head=n('periculum','16302','n','periculis','ablativo plural',12,'ablative plural');
 for(const word of ['versatus','uersatus']){
  const part=n('versor','23539','v',word,'participio de perfecto activo nominativo masculino singular',375,'participle perfect active masculine nominative singular'),other=n('versatus','23534','a',word,'nominativo masculino singular',13,'masculine nominative singular');
  const f=fixture('la','in magnis '+word+' periculis',[['in',[prep]],['magnis',[adj]],[word,[part,other]],['periculis',[head]]]);
  f.latinGrammar={genderFor(c){return c.sourceId==='16302'?{genders:['neuter'],provenance:{type:'native-noun-grammar'}}:null;}};
  const review=reviewGrammaticalContext(f);
  const s=createContextDecisionSession({language:'la',text:f.text,documentId:'D',revision:'1',review});
  const p=s.list().find(p=>p.traits.gapKind==='disjoint-participle-homograph');
  assert.ok(p,word);assert.equal(p.traits.gap[0].exact,word);assert.equal(p.confirmed,false);s.confirm({proposalId:p.proposalId,confirmed:true});
 }
});

test('same native verb participle and enclitic gerundive share a verified outer accusative head',()=>{
 const n=(lemma,sourceId,pos,forme,morpho,tagId,tag,enclitic='')=>({lemma,sourceId,pos,readings:[{forme,morpho,tagId,tag,enclitic}]});
 const prep=n('ante','10','r','ante','invariable',416,'inv.'),part=n('condo','4875','v','conditam','participio de perfecto pasivo acusativo femenino singular',317,'participle perfect passive feminine accusative singular'),other=n('condio','4865','v','conditam','participio de perfecto pasivo acusativo femenino singular',317,'participle perfect passive feminine accusative singular'),m=n('condo','4875','v','cōndēndăm·vĕ','gerundivo acusativo femenino singular',353,'gerundive feminine accusative singular','vĕ'),head=n('urbs','23094','n','urbem','acusativo singular',3,'accusative singular');
 const build=(mid=m,text='ante conditam condendamve urbem')=>{const f=fixture('la',text,[['ante',[prep]],['conditam',[part,other]],['condendamve',[mid]],['urbem',[head]]]);f.latinGrammar={genderFor(c){return c.sourceId==='23094'?{genders:['feminine'],provenance:{type:'native-noun-grammar'}}:null;}};return f;};
 const pick=r=>r.hints.find(h=>h.pairs?.some(p=>p.traits.gapKind==='coordinated-gerundive'));
 const f=build(),before=structuredClone(f.evidence),review=reviewGrammaticalContext(f),h=pick(review);
 assert.ok(h);assert.equal(h.selected,null);assert.ok(h.risks.includes('coordinated-gerundive-attachment-unresolved'));assert.deepEqual(f.evidence,before);
 const pairs=h.pairs.filter(p=>p.traits.gapKind==='coordinated-gerundive');assert.ok(pairs.length);assert.ok(pairs.every(p=>p.left.sourceId==='4875'&&p.traits.gap[0].readings[0].sourceTagId===353));
 const s=createContextDecisionSession({language:'la',text:f.text,documentId:'D',revision:'1',review}),v=s.list().find(p=>p.traits.gapKind==='coordinated-gerundive');assert.ok(v);assert.equal(s.confirmed().length,0);s.confirm({proposalId:v.proposalId,confirmed:true});
 const broken=structuredClone(review);pick(broken).pairs.find(p=>p.traits.gapKind==='coordinated-gerundive').traits.gap[0].readings[0].encliticEvidence.enclitic='que';assert.throws(()=>createContextDecisionSession({language:'la',text:f.text,documentId:'D',revision:'1',review:broken}),/Invalid coordinated gerundive proof/);
 for(const bad of [build({...m,sourceId:'4860'}),build({...m,readings:[{...m.readings[0],enclitic:''}]}),build({...m,readings:[{...m.readings[0],forme:'condendamve'}]}),build(m,'ante conditam condendamve, urbem'),{...f,protectedRanges:[{start:0,end:4}]}])assert.equal(pick(reviewGrammaticalContext(bad)),undefined);
});

test('interposed cum requires the actual two ablative native names, an outer ob, and independent confirmation',()=>{
 const n=(lemma,sourceId,pos,forme,morpho,tagId,tag)=>({lemma,sourceId,pos,readings:[{forme,morpho,tagId,tag,enclitic:''}]});
 const build=(text='ob amissum cum Quintilio Varo exercitum',varId='23290')=>{const f=fixture('la',text,[['ob',[n('ob','100','r','ob','invariable',416,'inv.')]],['amissum',[n('amitto','1267','v','amissum','participio de perfecto pasivo acusativo masculino singular',305,'participle perfect passive masculine accusative singular')]],['cum',[n('cum','5754','rd','cum','invariable',416,'inv.')]],['Quintilio',[n('Quintilius','18613','n','Quintilio','ablativo singular',6,'ablative singular')]],['Varo',[n('Varus',varId,'n','Varo','ablativo singular',6,'ablative singular')]],['exercitum',[n('exercitus','8011','n','exercitum','acusativo singular',3,'accusative singular')]]]);f.latinGrammar={genderFor(c){return c.sourceId==='8011'?{genders:['masculine'],provenance:{type:'native-noun-grammar'}}:null;}};return f;};
 const pick=r=>r.hints.find(h=>h.right?.exact==='exercitum'&&h.pairs?.some(p=>p.traits.gapKind==='latin-interposed-cum-np'));
 const f=build(),before=structuredClone(f.evidence),review=reviewGrammaticalContext(f),h=pick(review);assert.ok(h);assert.equal(h.selected,null);assert.deepEqual(f.evidence,before);
 const s=createContextDecisionSession({language:'la',text:f.text,documentId:'D',revision:'1',review}),p=s.list().find(p=>p.traits.gapKind==='latin-interposed-cum-np');assert.ok(p);assert.equal(p.confirmed,false);assert.equal(p.traits.gap.length,3);s.confirm({proposalId:p.proposalId,confirmed:true});
 const bad=structuredClone(review);pick(bad).pairs[0].traits.gap[2].readings[0].sourceTagId=5;assert.throws(()=>createContextDecisionSession({language:'la',text:f.text,documentId:'D',revision:'1',review:bad}),/Invalid Latin interposed cum proof/);
 assert.equal(pick(reviewGrammaticalContext(build(undefined,'999'))),undefined);assert.equal(pick(reviewGrammaticalContext(build('ob amissum cum Quintilio Varo, exercitum'))),undefined);
});
test('embedded Greek genitive participle and personal dative use individually pinned witnesses',()=>{
 const build=(text='τὴν τοῦ συμφέροντος ὑμῖν αἵρεσιν',pronId=86276)=>fixture('grc',text,[['τὴν',[gr('ὁ',65371,'τὴν','fem acc sg (attic epic ionic)',179)]],['τοῦ',[gr('ὁ',65371,'τοῦ','masc/neut gen sg',256)]],['συμφέροντος',[gr('συμφέρω',87159,'συμφέροντος','pres part act masc/neut gen sg',358)]],['ὑμῖν',[gr('σύ',pronId,'ὑμῖν','dat 2nd pl',10004)]],['αἵρεσιν',[gr('αἵρεσις',23847,'αἵρεσιν','fem acc sg',356)]]]);
 const pick=r=>r.hints.find(h=>h.right?.exact==='αἵρεσιν'&&h.pairs?.some(p=>p.traits.gapKind==='embedded-genitive-dative'));
 const f=build(),before=structuredClone(f.evidence),review=reviewGrammaticalContext(f),h=pick(review);assert.ok(h);assert.equal(h.selected,null);assert.deepEqual(f.evidence,before);
 const s=createContextDecisionSession({language:'grc',text:f.text,documentId:'D',revision:'1',review}),p=s.list().find(p=>p.traits.gapKind==='embedded-genitive-dative');assert.ok(p);assert.equal(p.confirmed,false);assert.equal(p.traits.gap.length,3);s.confirm({proposalId:p.proposalId,confirmed:true});
 const bad=structuredClone(review);pick(bad).pairs[0].traits.gap[2].readings[0].sourceTagId=10005;assert.throws(()=>createContextDecisionSession({language:'grc',text:f.text,documentId:'D',revision:'1',review:bad}),/Invalid embedded genitive dative proof/);
 assert.equal(pick(reviewGrammaticalContext(build(undefined,999))),undefined);assert.equal(pick(reviewGrammaticalContext(build('τὴν τοῦ συμφέροντος ὑμῖν, αἵρεσιν'))),undefined);
});

test('coordinated genitives require exact noun tag and engine-attested enclitic',()=>{
 const n=(lemma,sourceId,pos,forme,morpho,tagId,tag,enclitic='')=>({lemma,sourceId,pos,readings:[{forme,morpho,tagId,tag,enclitic}]});
 const build=(enclitic='quĕ',tagId=4,text='suspecto senatus populique imperio')=>{const f=fixture('la',text,[['suspecto',[n('suspectus','21620','a','suspecto','ablativo neutro singular',42,'neuter ablative singular')]],['senatus',[n('senatus','20174','n','senatus','genitivo singular',4,'genitive singular')]],['populique',[n('populus','17247','n','populī·quĕ','genitivo singular',tagId,'genitive singular',enclitic)]],['imperio',[n('imperium','10446','n','imperio','ablativo singular',6,'ablative singular')]]]);f.latinGrammar={genderFor(c){return c.sourceId==='10446'?{genders:['neuter'],provenance:{type:'native-noun-grammar'}}:null;}};return f;};
 const pick=r=>r.hints.find(h=>h.pairs?.some(p=>p.traits.gapKind==='coordinated-genitive-nouns'));
 const f=build(),review=reviewGrammaticalContext(f);assert.ok(pick(review));
 const s=createContextDecisionSession({language:f.language,text:f.text,documentId:'D',revision:'1',review}),p=s.list().find(p=>p.traits.gapKind==='coordinated-genitive-nouns');assert.ok(p);assert.equal(p.confirmed,false);s.confirm({proposalId:p.proposalId,confirmed:true});
 for(const b of [build('ve'),build('que',5),build('que',4,'suspecto senatus populique, imperio')])assert.equal(pick(reviewGrammaticalContext(b)),undefined);
});
test('magis bridge does not skip an agreeing adjective',()=>{
 const n=(lemma,sourceId,pos,forme,morpho,tagId,tag)=>({lemma,sourceId,pos,readings:[{forme,morpho,tagId,tag,enclitic:''}]});
 const make=(agree=false)=>{const word=agree?'decoris':'decora',m=agree?'ablativo femenino plural':'nominativo neutro plural';const f=fixture('la','poeticis magis '+word+' fabulis',[['poeticis',[n('poeticus','17113','a','poeticis','ablativo femenino plural',36,'feminine ablative plural')]],['magis',[n('magis','13037','d','magis','invariable',416,'inv.')]], [word,[n('decorus','6088','a',word,m,agree?36:43,agree?'feminine ablative plural':'neuter nominative plural')]],['fabulis',[n('fabula','8310','n','fabulis','ablativo plural',12,'ablative plural')]]]);f.latinGrammar={genderFor(c){return c.sourceId==='8310'?{genders:['feminine'],provenance:{type:'native-noun-grammar'}}:null;}};return f;};
 const pick=r=>r.hints.find(h=>h.pairs?.some(p=>p.traits.gapKind==='interposed-comparative-adverb'));
 const f=make(),review=reviewGrammaticalContext(f);assert.ok(pick(review));
 const s=createContextDecisionSession({language:f.language,text:f.text,documentId:'D',revision:'1',review});assert.ok(s.list().some(p=>p.traits.gapKind==='interposed-comparative-adverb'&&!p.confirmed));assert.equal(pick(reviewGrammaticalContext(make(true))),undefined);
});
