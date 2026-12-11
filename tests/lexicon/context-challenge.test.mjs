import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {tokenize} from '../../experimental/phraseology/recognizer.mjs';
import {tokenizeGreek} from '../../experimental/phraseology/greek-phraseology.mjs';
import {evaluateContextCorpus} from '../../experimental/lexicon/context-evaluation.mjs';
const corpus=JSON.parse(readFileSync(new URL('../../experimental/lexicon/context-challenge-corpus.json',import.meta.url),'utf8'));
test('frozen independent-source challenge preserves exact annotated token endpoints',()=>{
 assert.equal(corpus.sources.length,6);assert.ok(corpus.fixtures.length>=25);
 const ids=new Set();
 for(const f of corpus.fixtures){assert(!ids.has(f.id));ids.add(f.id);const tokens=(f.language==='la'?tokenize:tokenizeGreek)(f.text);assert.ok(f.expect.length);
 for(const e of f.expect){assert.equal(tokens[e.leftIndex].word,e.leftExact);assert.equal(tokens[e.rightIndex].word,e.rightExact);assert.ok(e.rightIndex>e.leftIndex);if(e.absent)assert.ok(e.reason);}
 }
 assert.ok(corpus.fixtures.some(f=>f.expect.some(e=>e.rightIndex>e.leftIndex+1)));
});
test('challenge controls cannot pass merely because morphology is unavailable',async()=>{
 const r=await evaluateContextCorpus({corpus,core:{async analyzeMany(){throw Error('unavailable');}}});
 assert.equal(r.counts.controlUnavailable,r.counts.controls);assert.equal(r.counts.controlAbstained,0);
});
