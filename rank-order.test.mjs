import test from 'node:test';
import assert from 'node:assert/strict';
import {arbitrateSentence,rankSentence,orderEntries} from './rank-order.mjs';

const phrase='ad urbem';
const raw=[{w:'ad',s:0,e:2,cands:[]},{w:'urbem',s:3,e:8,cands:[{lemma:'urbs',lid:1,morphos:['acusativo singular','nominativo singular']}]}];
test('la ordenación conserva candidatos y no toca las correcciones',()=>{
 const original=structuredClone(raw);
 const [h]=rankSentence(raw,phrase);
 assert.equal(h.case,'Acc');
 assert.equal(h.certified,false);
 assert.deepEqual(raw,original);
 for(const flag of ['teacherEdited','manual','locked','lexLocked','atlManualReading','preferred','confirmed','eHead','eTrad','eNote']){
  const t={...raw[1],[flag]:true};
  assert.deepEqual(rankSentence([raw[0],t],phrase),[]);
  assert.deepEqual(rankSentence([raw[0],{...raw[1],cands:[{...raw[1].cands[0],[flag]:true}]}],phrase),[]);
 }
 assert.deepEqual(rankSentence([raw[0],{...raw[1],sel:{lid:1,morpho:'nominativo singular'}}],phrase),[]);
 assert.deepEqual(rankSentence(raw,'ad urbēs'),[]);
});
test('las alternativas griegas conservan identidad, no se reescriben los objetos',()=>{
 const candidates=[{lemma:'ἀνήρ',lid:5},{lemma:'ὁ',lid:3}];
 const sorted=orderEntries(candidates,'τῷ','grc',{profile:'guarded'});
 assert.equal(sorted[0],candidates[1]);
 assert.equal(sorted[1],candidates[0]);
 assert.deepEqual(candidates.map(x=>x.lid),[5,3]);
 candidates[0].manual=true;
 assert.equal(orderEntries(candidates,'τῷ','grc'),candidates);
});

test('el consenso de frecuencia no desplaza un lema que admite el mismo caso',()=>{
 const rows=['ἥμερος','ἡμέρα'].map((lemma,lid)=>({lemma,lid,morphos:['genitivo singular']}));
 assert.equal(orderEntries(rows,'ἡμέρας','grc',{profile:'guarded'})[0],rows[1]);
 assert.equal(orderEntries(rows,'ἡμέρας','grc')[0],rows[0]);
});

test('un neutro plural en -a conserva el acusativo inicial ante una propuesta de nominativo',()=>{
 const token={s:0,e:3,w:'tua',cands:[{lemma:'tuus',lid:1,morphos:['acusativo plural neutro','nominativo plural neutro']}]};
 assert.notEqual(rankSentence([token],'tua')[0]?.case,'Nom');
});

test('un voto externo nunca reemplaza una lectura docente ni modifica ranking',()=>{
 const votes=[{start:3,end:8,word:'urbem',lemma:'urbs',case:'Nom'}];
 const fixed=[raw[0],{...raw[1],teacherEdited:true}];
 assert.deepEqual(arbitrateSentence(fixed,phrase,[],votes),{ranking:[],review:[]});
 assert.deepEqual(arbitrateSentence(raw,phrase,[],votes.concat(votes)),{ranking:rankSentence(raw,phrase),review:[]});
});

test('el régimen no inventa casos ausentes de los candidatos',()=>{
 const token={...raw[1],cands:[{lemma:'urbs',lid:1,morphos:['genitivo singular','dativo singular']}]};
 assert.notEqual(rankSentence([raw[0],token],phrase)[0]?.case,'Acc');
});

test('el segundo análisis contrasta solo votos discrepantes y alineados',()=>{
 const text='cum militibus';
 const tokens=[{w:'cum',s:0,e:3,cands:[]},{w:'militibus',s:4,e:13,cands:[
  {lemma:'miles',lid:1,morphos:['dativo plural','ablativo plural']}]}];
 const vote={start:4,end:13,word:'militibus',lemma:'mīles',case:'Abl'};
 const result=arbitrateSentence(tokens,text,[],[vote]);
 assert.deepEqual(result.ranking,rankSentence(tokens,text));
 assert.deepEqual(result.review.map(h=>[h.lemma,h.case]),[['miles','Abl']]);
 for(const overrides of [{end:12},{lemma:'mille'},{case:'Dat'}])
  assert.deepEqual(arbitrateSentence(tokens,text,[],[{...vote,...overrides}]).review,[]);
});

test('el apoyo de Genuensis solo rebaja el umbral frente al vocativo inicial',()=>{
 const text='cuius modi';
 const token={s:6,e:10,w:'modi',cands:[{lemma:'modus',lid:1,morphos:['vocativo plural','nominativo plural','genitivo singular']}]};
 const run=t=>rankSentence([{s:0,e:5,w:'cuius',cands:[]},t],text);
 const [hit]=run(token);
 assert.equal(hit.reader,'Genuensis');
 assert.equal(hit.case,'Gen');
 assert.equal(hit.morpho,'genitivo singular');
 assert.deepEqual(run({...token,teacherEdited:true}),[]);
 assert.deepEqual(run({...token,sel:{lid:1,morpho:'vocativo plural'}}),[]);
 const other={...token,cands:[{...token.cands[0],morphos:['nominativo plural','genitivo singular']}]};
 assert.ok(run(other).every(h=>!h.reader));
});

test('la frecuencia respalda partículas, artículos y verbos griegos exactos',()=>{
 for(const [w,wrong,lemma,morpho,pos] of [
  ['τε','σύ','τε','partícula, enclítica',''],
  ['τῷ','τις','ὁ','dativo masculino o neutro singular','a'],
  ['σου','σέω','σύ','genitivo singular',''],
  ['ἔχει','ἔχις','ἔχω','presente de indicativo activo','v']
 ]){
  const cands=[wrong,lemma].map((lemma,lid)=>({lemma,lid,exact:true,pos:lid?pos:'a',morphos:[lid?morpho:'acusativo singular']}));
  const token={s:0,e:w.length,w,cands};
  const run=t=>rankSentence([t],w)[0];
  assert.equal(run(token)?.lemma,lemma);
  assert.equal(run({...token,manual:true}),undefined);
  assert.notEqual(run({...token,cands:[cands[0],{...cands[1],exact:false}]})?.lemma,lemma);
  assert.notEqual(run({...token,sel:{lid:0,morpho:''}})?.lemma,lemma);
 }
});

test('la alternativa nominativa respeta las llamadas y los vocativos documentados',()=>{
 const run=(text,w)=>{
  const tokens=Array.from(text.matchAll(/\w+/gu),({0:word,index:s})=>({s,e:s+word.length,w:word,
   cands:word===w?[{lid:1,lemma:w,morphos:['vocativo singular','nominativo singular']}]:[]}));
  return rankSentence(tokens,text).find(h=>h.word===w)?.case;
 };
 assert.equal(run('Trimalchio dixit','Trimalchio'),'Nom');
 assert.notEqual(run('o Trimalchio','Trimalchio'),'Nom');
 assert.notEqual(run('Trimalchio,','Trimalchio'),'Nom');
 assert.notEqual(run('frater','frater'),'Nom');
});

function nominalRanking(text,dict,profile='consensus'){
 const tokens=Array.from(text.matchAll(/\p{L}+/gu),({0:w,index:s})=>({
  w,s,e:s+w.length,cands:(dict[w]??[]).map(([lemma,pos,...morphos],lid)=>({lemma,pos,lid,exact:true,morphos}))
 }));
 return rankSentence(tokens,text,[],{profile});
}

test('la cópula exige concordancia y el régimen conserva el acusativo',()=>{
 const possible=['acusativo neutro plural','nominativo neutro plural'];
 const dict={haec:[['hic','p',...possible]],sunt:[['sum','v','presente de indicativo activo, 3ª pers. plural']],
  est:[['sum','v','presente de indicativo activo, 3ª pers. singular']],ad:[['ad','r','preposición']],
  per:[['per','r','preposición']],nubes:[['nubes','n','nominativo plural','acusativo plural']]};
 const read=(text,w)=>nominalRanking(text,dict).find(h=>h.word===w)?.case;
 assert.equal(read('haec sunt','haec'),'Nom');
 for(const text of ['haec est','haec, sunt','ad haec sunt','haec'])assert.notEqual(read(text,'haec'),'Nom',text);
 assert.equal(read('per nubes','nubes'),'Acc');
 assert.notEqual(read('per, nubes','nubes'),'Acc');
});

test('los homógrafos nominales conservan la lectura de caso compatible',()=>{
 const gen='genitivo femenino singular',acc='acusativo femenino plural';
 const dict={'γῆς':[['Γαῖα','n',gen],['γῆ','n',gen]],'ἡμέρας':[['ἥμερος','a',acc,gen],['ἡμέρα','n',acc,gen]],
  'τρυφῆς':[['τρυφάω','v','presente de indicativo activo, 2ª pers. singular'],['τρυφή','n',gen]]};
 const read=text=>nominalRanking(text,dict).at(-1);
 assert.equal(read('γῆς')?.lemma,'γῆ');
 assert.equal(read('γῆς')?.case,'Gen');
 assert.equal(read('τῆς τρυφῆς')?.lemma,'τρυφή');
 assert.notEqual(read('τῆς, τρυφῆς')?.lemma,'τρυφή');
 assert.notEqual(read('ἡμέρας')?.lemma,'ἡμέρα');
});

test('el régimen discrimina lemas nominales sin cruzar puntuación ni decisiones',()=>{
 const words=[{s:0,e:2,w:'de',cands:[{pos:'r',lemma:'de',lid:1,morphos:['']}]},
  {s:3,e:7,w:'oris',cands:[{pos:'n',lemma:'os',lid:2,morphos:['genitivo singular']},
   {pos:'n',lemma:'ora',lid:3,morphos:['ablativo plural','dativo plural']}]}];
 const pick=(s='de oris')=>rankSentence(words,s).find(h=>h.start===3);
 assert.equal(pick().lemma,'ora');
 assert.equal(pick().case,'Abl');
 assert.notEqual(pick('de,oris')?.lemma,'ora');
 words[1].manual=true;
 assert.equal(pick(),undefined);
});
test('quam con superlativo y sustantivo griego con artículo',()=>{
 const token=(w,s,cands)=>({w,s,e:s+w.length,cands:cands.map(([lemma,pos,r],lid)=>({lemma,pos,lid,exact:true,morphos:[r]}))});
 const latin=[token('quam',0,[['qui','p','acusativo femenino singular'],['quam','d','']]),
  token('plurimos',5,[['multus','a','acusativo masculino plural, superlativo']])];
 assert.equal(rankSentence(latin,'quam plurimos')[0].lemma,'quam');
 const greek=[token('τὴν',0,[['ὁ','a','acusativo femenino singular']]),
  token('γῆν',4,[['Γαῖα','n','acusativo femenino singular'],['γῆ','n','acusativo femenino singular']])];
 assert.equal(rankSentence(greek,'τὴν γῆν').at(-1).lemma,'γῆ');
});
