import test from 'node:test';
import assert from 'node:assert/strict';
import {predict} from './probability.mjs';
import {contextRules} from './school-engine.mjs';

const cand=(lemma,pos,...morphos)=>({lemma,pos,morphos,lid:lemma});
const finite=(person=3,n='singular')=>'presente de indicativo activo, '+person+'ª pers. '+n;
const inf='infinitivo de presente activo';
function sentence(...parts){
 let text='';
 const tokens=parts.map(part=>{
  const [w,...cands]=typeof part==='string'?[part]:part;
  if(text)text+=' ';
  const s=text.length;
  text+=w;
  return {s,e:text.length,w,cands,sent:0};
 });
 return {tokens,text};
}
const hits=({tokens,text},prior=[])=>predict(tokens,text,prior).filter(h=>h.evidence.syntax);
const king=['rex',{...cand('rex','n','nominativo singular','vocativo singular'),im:'regis, m.'}];
const obj=['librum',{...cand('liber','n','acusativo singular'),im:'bri, m.'}];
const verb=['legit',cand('lego','v',finite())];
const modal=['potest',cand('possum','v',finite())];
const read=['legere',cand('lego','v',inf,'presente de imperativo pasivo, 2ª pers. singular')];
const grInf=['ποιῆσαι',cand('ποιέω','v','infinitivo de aoristo activo','aoristo de optativo activo, 3ª pers. singular')];
const desire=['βούλομαι',cand('βούλομαι','v','presente de indicativo medio-pasivo, 1ª pers. singular')];
const ambiguous=['ἦν',cand('εἰμί','v','imperfecto de indicativo activo, 1ª pers. singular','imperfecto de indicativo activo, 3ª pers. singular')];
const article=['τῆς',cand('ὁ','a','genitivo femenino singular')];
const army=['στρατείας',cand('στρατεία','n','genitivo femenino singular','acusativo femenino plural')];
const city=['πόλεως',cand('πόλις','n','genitivo femenino singular')];
const adj=['magno',cand('magnus','a','dativo masculino singular','ablativo masculino singular','ablativo neutro singular')];
const boy=['puero',{...cand('puer','n','ablativo singular'),im:'eri, m.'}];
for(const [kind,example,word,expected] of [
 ['nominative',sentence(king,obj,verb),'rex','nominativo singular'],
 ['subject',sentence('ἐγώ','νῦν',ambiguous),'ἦν',ambiguous[1].morphos[0]],
 ['subject',sentence('tu','nunc',['legis',cand('lego','v',finite(2)),cand('lex','n','genitivo singular')]),'legis',finite(2)],
 ['subject',sentence(king,'ad',['urbem',cand('urbs','n','acusativo singular')],['venit',cand('venio','v',finite(),finite(1))]),'venit',finite()],
 ['infinitive',sentence(modal,obj,read),'legere',inf],
 ['infinitive',sentence(read,obj,modal),'legere',inf],
 ['infinitive',sentence(grInf,'δέ',desire),'ποιῆσαι',grInf[1].morphos[0]],
 ['accusative-infinitive',sentence(['iubet',cand('iubeo','v',finite())],['puerum',cand('puer','n','acusativo singular')],read),'legere',inf],
 ['accusative-infinitive',sentence(['κελεύει',cand('κελεύω','v',finite())],['παῖδα',cand('παῖς','n','acusativo masculino singular')],grInf),'ποιῆσαι',grInf[1].morphos[0]],
 ['agreement',sentence(adj,'quidem',boy),'magno','ablativo masculino singular'],
 ['agreement',sentence(article,city,['γυναικός',cand('γυνή','n','genitivo femenino singular','dativo femenino plural')]),'γυναικός','genitivo femenino singular']
]){
 test(kind+' · '+example.text,()=>{
  const saved=structuredClone(example);
  const [hit]=hits(example);
  assert.equal(hit?.evidence.syntax.kind,kind);
  assert.equal(hit.word,word);
  assert.equal(hit.morpho,expected);
  assert.equal(hit.certified,false);
  assert.equal(example.text.slice(hit.start,hit.end),word);
  assert.deepEqual(example,saved);
  assert.deepEqual(hits(example,[{start:hit.start}]),[]);
 });
}
test('la interfaz pública mantiene las decisiones y las notas del lector',()=>{
 const s=sentence('ἐγώ','νῦν',ambiguous);
 assert.equal(contextRules.probabilisticReadings(s.tokens,s.text,[])[0].morpho,ambiguous[1].morphos[0]);
 for(const index of [0,1,2])for(const field of ['manual','locked','teacherEdited','note','preferred','lexLocked']){
  const x=structuredClone(s);
  x.tokens[index][field]=true;
  assert.deepEqual(hits(x),[]);
 }
});
test('límites de oración, idioma y distancia',()=>{
 for(const example of [sentence(modal,'νῦν',read),sentence(modal,'sed',read),
  sentence(modal,'iam','nunc','non','bene','semper',read),sentence(modal,'non',read, 'non',modal)])
  assert.deepEqual(hits(example),[]);
 const s=sentence(modal,obj,read);
 for(const gap of [',',';','\n'])assert.deepEqual(hits({...s,text:s.text.replace(' ',gap)}),[]);
 s.tokens[1].sent=1;
 assert.deepEqual(hits(s),[]);
});
test('no decidir entre tiempos, participios, géneros o lecturas sin confirmar',()=>{
 const untrusted=structuredClone(read);
 untrusted[1].provisional=true;
 for(const x of [sentence(modal,obj,untrusted),sentence(king,'nunc',['legit',cand('lego','v',finite(),'perfecto de indicativo activo, 3ª pers. singular')]),
  sentence(article,city,army),sentence(adj,'quidem',['puero',cand('puer','n','ablativo singular')]),
  sentence([...adj,cand('fingo','v','participio de perfecto pasivo: ablativo masculino singular')],'quidem',boy)])
  assert.deepEqual(hits(x),[]);
});
test('la concordancia no elige entre δοῦλος y δούλη con idéntica flexión',()=>{
 const dat='dativo femenino plural';
 const s=sentence(['ταῖς',cand('ὁ','a',dat)],['ἄλλαις',cand('ἄλλος','a',dat)],
  ['δούλαις',cand('δοῦλος','a',dat),cand('δούλη','n',dat)]);
 assert.deepEqual(hits(s),[]);
});
test('un pronombre posterior no transforma un infinitivo en una segunda persona',()=>{
 const s=sentence(['interficere',cand('interficio','v',inf,'presente de indicativo pasivo, 2ª pers. singular')],
  ['me',cand('ego','p','acusativo singular')],'tu');
 assert.deepEqual(hits(s),[]);
});
test('respetar nombres propios y no coordinar sujetos por proximidad',()=>{
 const t=['Πέτρου',cand('Πέτρος','n','genitivo masculino singular'),cand('πετρόω','v',finite())];
 assert.deepEqual(hits(sentence(['ἀδελφός',cand('ἀδελφός','n','nominativo masculino singular')],city,t)),[]);
 assert.deepEqual(hits(sentence('et',king,obj,verb)),[]);
});
