import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalizeEngineCandidates,makeAnalysis} from '../../lexicon-contract.mjs';
import {evaluateContextCorpus} from '../../experimental/lexicon/context-evaluation.mjs';
const corpus=JSON.parse(readFileSync(new URL('../../experimental/lexicon/context-corpus.json',import.meta.url),'utf8'));
test('classical benchmark retains locators, source hashes and separate provisional annotations',()=>{
 assert.ok(corpus.fixtures.length>=80);
 assert.equal(new Set(corpus.fixtures.map(f=>f.id)).size,corpus.fixtures.length);
 assert.ok(corpus.fixtures.every(f=>f.ref&&f.text&&f.expect.length&&corpus.sources.some(s=>s.id===f.source&&/^[a-f0-9]{40}$/.test(s.sha))));
 assert.equal(corpus.annotationStatus,'editorial-provisional-not-teacher-confirmed');
 assert.ok(corpus.fixtures.some(f=>f.expect.some(e=>e.absent)));
});
test('unavailable engine data never counts as a successful negative control',async()=>{
 const report=await evaluateContextCorpus({corpus,core:{async analyzeMany(){throw Error('offline unavailable');}}});
 assert.equal(report.counts.extendedMatched,0);assert.equal(report.counts.controlAbstained,0);
 assert.equal(report.counts.unavailable,report.counts.positive);assert.equal(report.counts.controlUnavailable,report.counts.controls);
});
test('baseline and extended coverage differ on constructed variable-regime example',async()=>{
 const c={schema:corpus.schema,sources:[{id:'synthetic'}],fixtures:[{id:'synthetic:1',source:'synthetic',ref:'fixture',language:'la',text:'in urbe',expect:[{rule:'adjacent-preposition-case',leftIndex:0,case:'ablative'}]}]};
 const core={async analyzeMany(words,{language}){return words.map((word,i)=>makeAnalysis({language,word,candidates:normalizeEngineCandidates(language,[{lemma:i?'urbs':'in',sourceId:String(i+1),pos:i?'n':'r',readings:[{forme:word,morpho:i?'ablativo femenino singular':'invariable',tag:'synthetic',tagId:i+1,enclitic:''}]}])}));}};
 const r=await evaluateContextCorpus({corpus:c,core});assert.equal(r.counts.baselineMatched,0);assert.equal(r.counts.extendedMatched,1);assert.equal(r.automaticConfirmations,0);
});
