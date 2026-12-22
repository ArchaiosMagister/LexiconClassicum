import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import vm from 'node:vm';
import {courseVocabulary,suggestUnits,contextRules} from '../school-engine.mjs';
const gen=resolve('build/apps/GeneradorExamenes'),scr=resolve('build/apps/ThesaurusScriptorumLatinorum');
const read=p=>readFileSync(p,'utf8');
const json=p=>JSON.parse(read(p));
const audit=JSON.parse(execFileSync(process.execPath,['scripts/scrinium-lexico/audit-corpus.mjs',
  'data/pau/bank.json','--visible','--decisions','docs/scrinium-cotejo-pau.json'],{cwd:scr,maxBuffer:16000000}));
const cards=new Map(json(scr+'/data/pau/bank.json').exchange.bank.payload.corpus.texts.map(t=>[t.id,t.latin]));
const refs=new Map();
for(const r of audit.review){
  assert.ok(['compatible','precisar'].includes(r.decision));
  if(!refs.has(r.textSha256))refs.set(r.textSha256,new Map());
  refs.get(r.textSha256).set(r.occurrenceId,r);
}
let n=0,reviewed=0;
for(const item of audit.textCoverage){
  const text=cards.get(item.cardIds[0]);
  const result=suggestUnits(text);
  assert.equal(result.automatic.length,0);
  const hits=[...result.suggestions,...result.unresolvedNames];
  assert.equal(hits.length,item.candidateCount);
  const expected=refs.get(item.textSha256);
  for(const h of hits){
    const ref=expected.get(h.occurrenceId);
    assert.ok(ref);
    if(ref.decision==='precisar'){
      assert.ok(h.contextReviewIds.includes(ref.reviewId));
      assert.ok(h.contextNote?.trim());
      reviewed++;
    }else assert.equal(h.contextNote,undefined);
    for(const field of ['kind','exact','lemma','headword','meaning','members'])
      assert.deepEqual(h[field]??null,ref[field],field+' '+h.occurrenceId);
    assert.equal(text.slice(h.start,h.end),h.exact);
    expected.delete(h.occurrenceId);
    n++;
  }
}
assert.equal(n,audit.review.length);
assert.equal(reviewed,160);
console.log('Precisiones PAU verificadas',reviewed);
for(const text of ['C. Caesar','Hac re cognita','Q. Caepio','P. Scipio Africanus']){
  assert.ok(suggestUnits(text).suggestions.every(h=>!h.contextNote));
}
for(const withdrawn of audit.contextualReview.withdrawn){
  const result=suggestUnits(cards.get(withdrawn.cardId));
  assert.ok(![...result.suggestions,...result.unresolvedNames].some(h=>h.occurrenceId===withdrawn.occurrenceId));
}
console.log('PAU',audit.cards,n,audit.contextualReview.totals,'retiradas',audit.contextualReview.withdrawn.length);
const host={window:{},document:{readyState:'loading',addEventListener(){}}};
for(const name of ['offline-lemmas.js','vocabulary-generator.js'])vm.runInNewContext(read(gen+'/'+name),host);
const original=host.window.ExaminaVocabulary;
const data=json(gen+'/data/lemmas/teacher-forms.json');
const html=read(gen+'/index.html'),start=html.indexOf('let vocab=')+10;
assert.ok(start>10);
const bank=JSON.parse(html.slice(start,html.indexOf(';',start)));
for(const m of html.matchAll(/vocab\.push\(\.\.\.(\[.*\])\);/g))bank.push(...JSON.parse(m[1]));
let texts=0,words=0,phrases=0;
for(const year of ['2026','2027']){
  const dir=gen+'/banco-'+year;
  for(const name of readdirSync(dir).filter(x=>/-(exam|review)\.json$/u.test(x))){
    const course=name.startsWith('greek')?'gr1':/latin4|lat4/.test(name)?'lat4':'lat1';
    const rows=bank.filter(r=>!r.course||r.course===({lat1:'latin1',lat4:'latin4',gr1:'greek1'})[course]);
    for(const {text} of json(dir+'/'+name)){
      const analyze=api=>{
        const found=api.analyze(data,text,course,rows,{contextual:true});
        return {found,entries:api.entries(found),phrases:api.passivePhrases(data,found,course,rows)};
      };
      const a=analyze(original),b=analyze(courseVocabulary);
      assert.equal(JSON.stringify(a)===JSON.stringify(b),true,name+' '+texts);
      texts++;words+=b.found.length;phrases+=b.phrases.length;
    }
  }
}
assert.ok(texts&&words);
console.log('Generador',texts,words,phrases);
const greek=await import('../build/apps/Kibotos/src/teacher-morphology-record.mjs');
for(const tag of ['n-s---mn-','v3spia---','v3saip---','a-p---fa-','---------','bad'])
  assert.deepEqual(contextRules.describeExternalPostag(tag),greek.describeExternalPostag(tag));

let editorial=0;
for(const passage of json('build/apps/Kibotos/data/greek-corpus.json')){
  const tokens=[...passage.text.matchAll(/[\p{Script=Greek}\p{M}]+(?:[’ʼ᾽'][\p{Script=Greek}\p{M}]*)?/gu)];
  assert.equal(tokens.length,passage.analysis.length);
  const hits=contextRules.editorialGreek(passage.text);
  assert.equal(hits.length,passage.analysis.filter(t=>t.editorial).length);
  for(const [i,t] of passage.analysis.entries()){
    if(!t.editorial)continue;
    const h=hits.find(x=>x.start===tokens[i].index);
    assert.deepEqual([h.word,h.lemma,h.tag],[tokens[i][0],...t.m[0].slice(0,2)]);
    editorial++;
  }
}
assert.equal(editorial,25);
console.log('Kibotos · anotaciones editoriales',editorial);
