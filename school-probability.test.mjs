import test from 'node:test';
import assert from 'node:assert/strict';
import {contextRules as rules} from './school-engine.mjs';
function sample(prep,word,lemma,morphos){
 const text=prep+' '+word;
 return {text,tokens:[{s:0,e:prep.length,w:prep,sent:0},{s:prep.length+1,e:text.length,w:word,sent:0,cands:[{lemma,morphos,lid:7}]}]};
}
test('la propuesta de caso conserva la selección, las notas y el original',()=>{
 const {tokens,text}=sample('sine','cura','cura',['nominativo singular','ablativo singular']);
 const before=structuredClone(tokens);
 const [hit]=rules.probabilisticReadings(tokens,text);
 assert.equal(hit.morpho,'ablativo singular');
 assert.equal(hit.certified,false);
 assert.ok(hit.evidence.case.probability>=.94);
 assert.deepEqual(tokens,before);
 for(const patch of [{manual:true},{teacherEdited:true},{lexLocked:true},{locked:true},{atlManualReading:true},{sel:{lid:7,morpho:'nominativo singular'}},{note:'lectura'}]){
  assert.deepEqual(rules.probabilisticReadings([tokens[0],{...tokens[1],...patch}],text),[]);
 }
 assert.deepEqual(rules.probabilisticReadings(tokens,'sine,cura'),[]);
 assert.deepEqual(rules.probabilisticReadings(tokens,text,[{start:5}]),[]);
});
test('el caso griego no inventa género ni número y no cruza frases',()=>{
 const {tokens,text}=sample('πρό','τῶν','ὁ',['genitivo plural femenino','genitivo plural masculino','acusativo singular']);
 const [hit]=rules.probabilisticReadings(tokens,text);
 assert.equal(hit.evidence.case.label,'Gen');
 assert.equal(hit.morpho,'');
 tokens[1].sent=1;
 assert.deepEqual(rules.probabilisticReadings(tokens,text),[]);
});
test('el lema debe constar entre los candidatos y tener identidad única',()=>{
 const {tokens,text}=sample('ad','eum','eo',['acusativo singular']);
 const other={lemma:'is',lid:8,morphos:['acusativo singular']};
 tokens[1].cands.push(other);
 assert.equal(rules.probabilisticReadings(tokens,text)[0].lemma,'is');
 tokens[1].cands.push({...other,lid:9});
 assert.deepEqual(rules.probabilisticReadings(tokens,text),[]);
});

test('una decisión guardada prevalece sobre la propuesta de lema',()=>{
 const {tokens,text}=sample('ad','eum','eo',['acusativo singular']);
 tokens[1].cands.push({lemma:'is',lid:8,morphos:['acusativo singular']});
 tokens[1].sel={lid:7,morpho:''};
 assert.deepEqual(rules.probabilisticReadings(tokens,text),[]);
 delete tokens[1].sel;
 tokens[1].cands[1].teacherEdited=true;
 assert.deepEqual(rules.probabilisticReadings(tokens,text),[]);
});

test('un artículo puede preceder a otro grupo y se respeta la acentuación de τις',()=>{
 const nested=sample('τοῖς','τῆς','ὁ',['genitivo singular femenino','dativo plural masculino']);
 assert.deepEqual(rules.probabilisticReadings(nested.tokens,nested.text),[]);
 const accent=sample('δέ','τις','τις',['nominativo singular']);
 accent.tokens[1].cands.push({lemma:'τίς',lid:8,morphos:['nominativo singular']});
 assert.deepEqual(rules.probabilisticReadings(accent.tokens,accent.text),[]);
});
test('régimen con grafías de imprenta y genitivos griegos',()=>{
 for(const [prep,w,l,cas] of [
  ['præter','omnia','omnis','acusativo'],['ſine','cura','cura','ablativo'],
  ...['μέχρι','ἄχρι','ἐνώπιον','ἐϰ','εἰϲ'].map(p=>[p,p==='εἰϲ'?'τά':'τῆς','ὁ',p==='εἰϲ'?'acusativo':'genitivo'])
 ]){
  const {tokens,text}=sample(prep,w,l,[cas+' singular','dativo plural']);
  const [hit]=rules.probabilisticReadings(tokens,text,[]);
  assert.equal(hit?.morpho,cas+' singular',prep);
  assert.equal(hit.evidence.previous,prep);
  assert.equal(text.slice(hit.start,hit.end),w);
  assert.equal(hit.certified,false);
  tokens[1].locked=true;
  assert.deepEqual(rules.probabilisticReadings(tokens,text,[]),[]);
 }
});
test('secundum necesita una lectura preposicional inequívoca',()=>{
 const {tokens,text}=sample('secundum','animal','animal',['nominativo singular','acusativo singular']);
 const run=()=>rules.probabilisticReadings(tokens,text,[]);
 assert.deepEqual(run(),[]);
 tokens[0].cands=[{lid:1,pos:'r',lemma:'secundum'},{lid:2,pos:'a',lemma:'secundus'}];
 assert.deepEqual(run(),[]);
 tokens[0].sel={lid:2};
 assert.deepEqual(run(),[]);
 tokens[0].sel={lid:1};
 assert.equal(run()[0]?.morpho,'acusativo singular');
});
test('el régimen solo separa lemas nominales con un candidato compatible',()=>{
 for(const [prep,w,l,alt] of [['ad','mare','mare','mas'],['εἰς','πόλεμον','πόλεμος','πολεμέω']]){
  const {tokens,text}=sample(prep,w,l,['nominativo singular','acusativo singular']);
  const other={lemma:alt,lid:8,morphos:['dativo singular']};
  tokens[1].cands.unshift(other);
  const run=()=>rules.probabilisticReadings(tokens,text,[]);
  const [hit]=run();
  assert.equal(hit?.lid,7);
  assert.equal(hit.evidence.lemma,null);
  assert.equal(hit.evidence.case.label,'Acc');
  for(const readings of [[],['acusativo singular'],['verbo'],['dativo singular','infinitivo']]){
   other.morphos=readings;
   assert.deepEqual(run(),[]);
  }
 }
});
test('las pautas complementarias se abstienen ante contextos inciertos',()=>{
 const morphos=['nominativo singular','ablativo singular','dativo singular'];
 const {tokens,text}=sample('in','terra','terra',morphos);
 const [hit]=rules.probabilisticReadings(tokens,text);
 assert.equal(hit.evidence.case.pattern,'in terra');
 assert.equal(hit.certified,false);
 assert.equal(hit.morpho,'ablativo singular');
 for(const word of ['domino','ignoto']){
  const s=sample('in',word,word,morphos);
  assert.deepEqual(rules.probabilisticReadings(s.tokens,s.text),[]);
 }
});
test('el artículo griego no permite saltar una pausa o una lectura protegida',()=>{
 const {tokens,text}=sample('τῇ','κώμῃ','κώμη',['nominativo femenino plural','dativo femenino singular']);
 for(const t of tokens){t.s+=3;t.e+=3;}
 tokens.unshift({w:'ἐν',s:0,e:2,sent:0});
 const [hit]=rules.probabilisticReadings(tokens,'ἐν '+text);
 assert.equal(hit.morpho,'dativo femenino singular');
 assert.deepEqual(rules.probabilisticReadings(tokens,'ἐν,'+text),[]);
 tokens[0].locked=true;
 assert.deepEqual(rules.probabilisticReadings(tokens,'ἐν '+text),[]);
});
test('el participio exige concordancia, contexto intacto y una sola lectura',()=>{
 const part='participio de perfecto pasivo: nominativo neutro singular';
 const {tokens,text}=sample('scriptum','est','sum',['presente de indicativo activo, 3ª pers. singular']);
 tokens[0].cands=[{lid:1,lemma:'scribo',morphos:[part,'supino en -um']},{lid:2,lemma:'scriptum',morphos:['nominativo singular']}];
 const run=(prior=[])=>rules.probabilisticReadings(tokens,text,prior);
 assert.equal(run()[0].morpho,part);
 assert.equal(run()[0].certified,false);
 assert.deepEqual(run([{start:0}]),[]);
 assert.deepEqual(run([{start:9,lemma:'edo'}]),[]);
 assert.deepEqual(rules.probabilisticReadings(tokens,'scriptum,est',[]),[]);
 tokens[0].cands[1].morphos.push(part);
 assert.deepEqual(run(),[]);
 tokens[0].cands.pop();
 tokens[1].locked=true;
 assert.deepEqual(run(),[]);
});
test('ὁ ἔχων distingue el participio de las formas personales',()=>{
 const {tokens,text}=sample('ὁ','ἔχων','ἔχω',['participio de presente activo: nominativo masculino singular']);
 tokens[0].cands=[{lid:2,lemma:'ὁ',morphos:['nominativo masculino singular']}];
 tokens[1].cands.push({lemma:'χόω',lid:8,morphos:['imperfecto de indicativo activo, 3ª pers. plural']});
 assert.equal(rules.probabilisticReadings(tokens,text,[])[0].lemma,'ἔχω');
 tokens[1].sel={lid:8};
 assert.deepEqual(rules.probabilisticReadings(tokens,text,[]),[]);
});

test('tu es distingue indicativo, imperativo y el homógrafo de edo',()=>{
 const ind='presente de indicativo activo, 2ª pers. singular';
 const {tokens,text}=sample('tu','es','sum',['presente de imperativo activo, 2ª pers. singular',ind]);
 const homograph=structuredClone(tokens);
 homograph[1].cands.push({lemma:'edo',lid:8,morphos:[ind]});
 const [legacy]=rules.probabilisticReadings(homograph,text,[]);
 assert.equal(legacy.lemma,'sum');
 assert.equal(legacy.evidence.model,'PROIEL/1');
 const before=structuredClone(tokens);
 const [hit]=rules.probabilisticReadings(tokens,text,[]);
 assert.equal(hit.morpho,ind);
 assert.equal(hit.lid,7);
 assert.equal(hit.evidence.finite.pattern,'es<tu');
 assert.equal(hit.certified,false);
 assert.deepEqual(tokens,before);
 for(const patch of [{note:'manual'},{locked:true},{sel:{lid:8}},{sel:{morpho:ind}},{sent:1}]){
  assert.deepEqual(rules.probabilisticReadings([tokens[0],{...tokens[1],...patch}],text,[]),[]);
 }
 for(const gap of [',','\n'])assert.deepEqual(rules.probabilisticReadings(tokens,'tu'+gap+'es',[]),[]);
 assert.deepEqual(rules.probabilisticReadings(tokens,text,[{start:3}]),[]);
 tokens[1].cands.push({...tokens[1].cands[0],lid:9});
 assert.deepEqual(rules.probabilisticReadings(tokens,text,[]),[]);
});
test('ἔχει distingue persona y voz sin reconstruir una lectura ausente',()=>{
 const {tokens,text}=sample('οὐκ','ἔχει','ἔχω',['presente de indicativo medio-pasivo, 2ª pers. singular','presente de indicativo activo, 3ª pers. singular']);
 const run=()=>rules.probabilisticReadings(tokens,text,[]);
 assert.equal(run()[0].morpho,tokens[1].cands[0].morphos[1]);
 for(const flag of [{exact:false},{provisional:true},{language:'la'}]){
  const other=structuredClone(tokens);
  Object.assign(other[1].cands[0],flag);
  assert.deepEqual(rules.probabilisticReadings(other,text,[]),[]);
 }
 tokens[1].cands[0].morphos.pop();
 assert.deepEqual(run(),[]);
});
test('ἦν admite contexto derecho pero respeta un sujeto de primera persona',()=>{
 const text='ἐγὼ ἦν δέ';
 const tokens=[{w:'ἐγὼ',s:0,e:3},{w:'ἦν',s:4,e:6,cands:[{lemma:'εἰμί',lid:1,
  morphos:['imperfecto de indicativo activo, 1ª pers. singular','imperfecto de indicativo activo, 3ª pers. singular']}]},{w:'δέ',s:7,e:9}];
 assert.deepEqual(rules.probabilisticReadings(tokens.slice(1),text,[]),[]);
 tokens[2]={w:'ὁ',s:7,e:8};
 const article='ἐγὼ ἦν ὁ';
 assert.equal(rules.probabilisticReadings(tokens.slice(1),article,[])[0].evidence.finite.person,'3');
 assert.deepEqual(rules.probabilisticReadings(tokens,article,[]),[]);
});
test('una cantidad vocálica expresa impide asimilar ēst a est',()=>{
 const s=sample('bonum','ēst','sum',['presente de indicativo activo, 3ª pers. singular','otra lectura']);
 assert.deepEqual(rules.probabilisticReadings(s.tokens,s.text,[]),[]);
});
