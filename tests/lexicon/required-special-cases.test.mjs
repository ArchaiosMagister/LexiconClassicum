import {test} from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {candidateKey} from '../../portable-identity.mjs';
import {createCurriculumIndex,compareRequired,openRequiredExport} from '../../experimental/lexicon/curriculum-bridge.mjs';
import {REQUIRED_REVIEW_RULES,reviewRequiredAlternatives,auditRequiredGreekForms} from '../../experimental/lexicon/required-special-cases.mjs';
const rows=REQUIRED_REVIEW_RULES.flatMap(r=>r.targets.map(t=>({language:r.language,kind:'lemma',headword:t.head,targetId:candidateKey({source:t.source,sourceId:t.id}),provenance:{type:t.source,sourceId:t.id}})));
const index=createCurriculumIndex([...rows,{language:'grc',kind:'lemma',headword:'ἕξ',targetId:candidateKey({source:'Eulexis',sourceId:'32281'})}]);
const row=(entry,extra={})=>({course:'greek1',unit:'Básicas',entry,...extra});
const snapshot=entries=>openRequiredExport({format:'examina-required-v1',entries},{cryptoImpl:webcrypto});
test('review candidates preserve original school head, both preposition identities, no numeral or selected ID',async()=>{
 const s=await snapshot([row('ἐκ/ἐξ + genitivo'),row('πρῶτον (adv.)'),row('θάλαττα, –ης'),row('σῴζω')]),c=compareRequired(s,{course:'greek1',index});
 assert.equal(c.counts.notFound,4);
 const r=reviewRequiredAlternatives(c,index);
 assert.equal(r.length,4);assert.ok(r.every(x=>x.selected===null&&x.status==='review-candidates'));
 assert.deepEqual(r[0].candidates.map(x=>x.provenance.sourceId),['35494','34004']);
 assert.equal(r[1].candidates[0].headword,'πρῶτος');
 assert.equal(r[2].entry,'θάλαττα, –ης');assert.equal(r[2].candidates[0].headword,'θάλασσα');
 assert.equal(c.counts.confirmed,0);assert.equal(c.rows[0].confirmed,null);
});
test('variant relations are exact scoped rules, not global folding or correction of explicit identities',async()=>{
 const s=await snapshot([row('νεανίας'),row('σῴζω',{canonicalIdentity:candidateKey({source:'Eulexis',sourceId:'1'})}),row('ἄλλο')]);
 const c=compareRequired(s,{course:'greek1',index}),r=reviewRequiredAlternatives(c,index);
 assert.equal(r.length,2);assert.equal(r[0].relation,'related-head-needs-review');assert.equal(r[1].status,'unreviewed');
 assert.equal(c.counts.identityUnresolved,1);
 const wrong=createCurriculumIndex([{...rows.find(r=>r.headword==='θάλασσα'),headword:'ἄλλο'}]);
 const x=compareRequired(await snapshot([row('θάλαττα')]),{course:'greek1',index:wrong});
 assert.equal(reviewRequiredAlternatives(x,wrong)[0].status,'source-evidence-unavailable');
});
test('passive Latin citation remains a separate review question, never an inferred deponent',async()=>{
 const s=await snapshot([{course:'latin4',unit:'UD10',entry:'lavor, lavatus sum (1ª)'}]);
 const c=compareRequired(s,{course:'latin4',includeReserve:true,index}),r=reviewRequiredAlternatives(c,index)[0];
 assert.equal(r.relation,'inflected-passive-citation');assert.equal(r.candidates.length,2);assert.equal(r.selected,null);
 assert.equal(compareRequired(s,{course:'latin4',index}).counts.rows,0);
 await assert.rejects(auditRequiredGreekForms(new Uint8Array([0])));
});
