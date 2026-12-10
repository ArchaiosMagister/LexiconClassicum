import test from 'node:test';
import assert from 'node:assert/strict';
import {createGreekQueryResolver,splitSearchNumber,foldGreekSearch,foldRomanSearch,greekQueryCandidates,greekInputPreview,reviseGreekInput} from '../greek-query.mjs';
import {buildBaillyLookup} from '../bailly-editorial.mjs';
import '../vendor/eulexis/greek-tagged.js';
const rows=[{ordinal:0,head:'φύσις ¹'},{ordinal:1,head:'φύσις ²'},{ordinal:2,head:'πηυσις'},{ordinal:3,head:'λόγος'}];
const converter={convertDetailed(value,from,to){
  if(to==='transliteration')return {output:value.startsWith('φύσις')?'phusis':value==='λόγος'?'logos':'peusis',losses:[]};
  const output=from==='beta-code'?(value==='phusis'?'πηυσις':value==='fu/sis'?'φύσις':value):value==='phusis'?'φύσις':value;
  return {output,losses:from==='transliteration'?[{}]:[]};
}};
const lookup={search(q){
  const h=splitSearchNumber(q);return {entries:rows.filter(r=>splitSearchNumber(r.head).base===h.base&&(!h.number||h.number===splitSearchNumber(r.head).number))};
}};
test('auto preserves competing interpretations, source identities and homographs',()=>{
  const r=createGreekQueryResolver({converter,lookup,entries:rows});
  assert.deepEqual(r.search('phusis').entries.map(x=>x.entry.ordinal),[0,1,2]);
  assert.deepEqual(r.search('phusis',{mode:'transliteration'}).entries.map(x=>x.entry.ordinal),[0,1]);
  assert.deepEqual(r.search('fu/sis 2',{mode:'beta-code'}).entries.map(x=>x.entry.ordinal),[1]);
  assert.deepEqual(r.search('φύσις ¹').entries.map(x=>x.entry.ordinal),[0]);
  assert.equal(r.search('phusis').ambiguous,true);
  assert.deepEqual(r.search('').entries,[]);
});
test('ordinary Latin typing and Beta Code can both reach Greek heads',()=>{
  const search=(value,mode='auto')=>greekQueryCandidates(value,{mode,betaToUnicode:globalThis.GreekUtil.betaToUni});
  assert.ok(search('anthropos').includes('ανθρωπος'));
  assert.ok(search('physis').includes('φυσις'));
  assert.deepEqual(search('psuchê','transliteration'),['ψυχη']);
  assert.deepEqual(search('lu/w 2'),['λύω 2']);
  assert.deepEqual(search('λόγος ¹'),['λόγος 1']);
  assert.ok(search('eeeeeeoooooo').length<=24);
});
test('Greek typing retains Latin edits, digraphs and Beta Code markers',()=>{
  const options={mode:'auto',betaToUnicode:globalThis.GreekUtil.betaToUni};
  const convert=value=>greekInputPreview(value,options);
  let state={raw:'',display:''};
  for(const char of 'physis')state=reviseGreekInput(state,state.display+char,state.display.length+1,convert);
  assert.deepEqual(state,{raw:'physis',display:'φυσις',caret:5});
  assert.deepEqual(reviseGreekInput(state,'υσις',0,convert),{raw:'ysis',display:'υσις',caret:0});
  assert.deepEqual(reviseGreekInput(state,'φυaσις',3,convert),{raw:'phyasis',display:'φυασις',caret:3});
  state={raw:'',display:''};
  for(const char of 'lu/w')state=reviseGreekInput(state,state.display+char,state.display.length+1,convert);
  assert.deepEqual(state,{raw:'lu/w',display:'λύω',caret:3});
});
test('Bailly prefix suggestions retain the original headings and numbered entries',()=>{
  const index=buildBaillyLookup([{ordinal:0,head:'λόγος ¹'},{ordinal:1,head:'λόγος ²'},{ordinal:2,head:'λογάς'}]);
  assert.deepEqual(index.suggest(['λογος','λογ'],3).map(row=>row.ordinal),[0,1,2]);
  assert.deepEqual(index.suggest(['λογ 2'],2),[{ordinal:1,head:'λόγος ²'}]);
});
test('folding keeps iota subscript and diaeresis while handling editorial letter variants',()=>{
  assert.equal(foldGreekSearch('ϐάϲις'),'βασισ');
  assert.equal(foldGreekSearch('ᾠ'),'ῳ');
  assert.equal(foldGreekSearch('ϊ'),'ϊ');
  assert.equal(foldRomanSearch('phūsis'),'phusis');
  assert.deepEqual(splitSearchNumber('λόγος ¹²'),{base:'λόγος',number:'12'});
});
