import test from 'node:test';
import assert from 'node:assert/strict';
import {dependencies,complete} from './school-engine.mjs';
import {pairs} from './dependency-features.mjs';

const n=(w,m='nominativo singular',im='is, m.')=>[w,'n',m,im];
const v=w=>[w,'v','presente de indicativo activo, 3ª pers. singular'];
function sample(...parts){
 let text='';
 const tokens=parts.map(part=>{
  const [w,pos,m,im]=typeof part==='string'?[part]:part;
  if(text)text+=' ';
  const s=text.length;
  text+=w;
  return {w,s,e:text.length,sent:0,cands:m?[{lid:s,lemma:w,pos,morphos:[m],im,trad:'glosa'}]:[]};
 });
 return {text,tokens};
}
for(const [kind,parts] of [
 ['v',[n('rex'),'iam','nunc','tamen',v('venit')]],
 ['v',[n('Γύγης','nominativo masculino singular'),'τέως','μὲν',v('ἀπεθώμαζε')]],
 ['a',[['διαρκῆ','a','acusativo femenino singular'],v('εἶχον'),n('χώραν','acusativo femenino singular')]],
 ['p',[['γινομένης','v','participio de presente medio: genitivo femenino singular'],'τῆς',n('νούσου','genitivo femenino singular')]]
]){
 const {tokens,text}=sample(...parts);
 test('relación a distancia · '+text,()=>{
  const saved=structuredClone(tokens);
  const links=dependencies(tokens,text);
  const h=links.find(x=>x.kind===kind);
  assert.ok(h);
  assert.equal(h.distance,parts.length-1);
  assert.equal(h.certified,false);
  assert.ok(h.score>0&&h.score<=1);
  assert.equal(text.slice(h.nounStart,h.nounEnd),parts.find(x=>x[1]==='n')[0]);
  assert.deepEqual(tokens,saved);
 });
}
test('una decisión guardada prevalece incluso en una palabra intermedia',()=>{
 for(const patch of [{note:'selección'},{teacherEdited:true},{manual:true},{locked:true},{sent:1}]){
  const {tokens,text}=sample(n('rex'),'iam',v('venit'));
  Object.assign(tokens[1],patch);
  assert.deepEqual(dependencies(tokens,text),[]);
 }
});
test('la concordancia y los límites bloquean pares antes de puntuarlos',()=>{
 for(const s of [sample(n('reges','nominativo plural'),v('venit')),
  sample(n('rex'),'quod',v('venit')),sample(n('rex'),'γάρ',v('venit')),
  sample(n('rex'),...Array(10).fill('iam'),v('venit'))])
  assert.deepEqual(pairs(s.tokens,s.text),[]);
 const {tokens,text}=sample(n('rex'),'iam',v('venit'));
 for(const ch of [',',';','\n'])assert.deepEqual(pairs(tokens,text.replace(' ',ch)),[]);
 tokens[0].sel={lid:0,morpho:'vocativo singular'};
 assert.deepEqual(pairs(tokens,text),[]);
});
test('complete devuelve las sugerencias por separado sin imponer una selección',async()=>{
 const {tokens,text}=sample(n('rex'),v('venit'));
 const result=await complete({tokens},text);
 assert.deepEqual(result.dependencySuggestions,dependencies(result.tokens,text));
 assert.ok(result.tokens.every(t=>!t.sel));
});
test('la segunda pasada distingue adjetivos de determinantes y conserva la ambigüedad',()=>{
 const {tokens,text}=sample(n('utres','acusativo plural'),['novos','a','acusativo masculino plural','a, um']);
 const noun=tokens[0].cands[0],adj=tokens[1].cands[0];
 noun.lemma='utris';
 noun.morphos.unshift('vocativo plural','nominativo plural');
 adj.lemma='novus';
 const before=structuredClone(tokens);
 const links=dependencies(tokens,text);
 assert.deepEqual(tokens,before);
 assert.deepEqual(links.map(d=>[d.model,d.kind,d.certified]),[['links/2','a',false]]);
 adj.lemma='totus';
 assert.deepEqual(dependencies(tokens,text),[]);
});
test('la segunda pasada admite acento grave en griego',()=>{
 const {tokens,text}=sample(n('ὄχλος','nominativo masculino singular',', ου, ὁ'),
  ['πολὺς','a','nominativo masculino singular',', πολλή, πολύ']);
 tokens[1].cands[0].lemma='πολύς';
 assert.deepEqual(dependencies(tokens,text).map(d=>d.model),['links/2']);
});
