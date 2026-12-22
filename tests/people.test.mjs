import test from 'node:test';
import assert from 'node:assert/strict';
import {identifyPeople,annotatePeople,identifyUnits} from '../people.mjs';
test('Nombres completos con concordancia, abreviaturas y grafías editoriales',()=>{
 for(const word of ['Titus Labienus','T. Labienum','Titi Labieni','Tito Labieno']){
  assert.equal(identifyPeople(word)[0]?.head,'Titus Labienus, –i');
 }
 for(const word of ['Iulius Cæsar','Gaium Iulium Caesarem','Julio Caesari','C. Iulii Caesaris']){
  assert.equal(identifyPeople(word)[0]?.head,'Iulius, –i Cæsar, –aris');
 }
 for(const word of ['Titus','Caesar','Tito','Labienus','Titus Labieno','Titus, Labienus','Titus venit. Labienus','L. Caesar','Κῦρος','Σωκράτης','T Labienus','Lucio Labieno','Lucius Iulius Caesar','L. Iulius Cæsar','Gaium Iulius Caesar']){
  assert.deepEqual(identifyPeople(word),[]);
 }
});
test('Homónimos y alternativa de seguridad',()=>{
 const names=['Apud eos fuisse regem nostra etiam memoria Diviciacum, totius Galliae potentissimum',
 'Ipse Diviciacum Haeduum magnopere cohortatus docet quanto opere'];
 const text=names.join('. ');
 assert.deepEqual(identifyPeople(text).map(x=>x.id),['div2','div']);
 const tokens=identifyPeople(text).map(p=>({w:text.slice(p.start,p.end),s:p.start,e:p.end,cands:[{lemma:'Diviciacus',trad:'Diviciaco'}]}));
 const marked=annotatePeople(tokens,text,()=>false);
 assert.equal(marked.tokens[0].cands[0].trad,'Diviciaco');
 assert.equal(marked.tokens[1].person.id,'div');
});
test('La identificación no modifica la identidad ni el análisis docente',()=>{
 const text='Titus Labienus';
 const t={w:'Labienus',s:6,e:14,sel:{lid:9},cands:[{lemma:'Labienus',lid:9,trad:'Labieno'}]};
 const [a]=annotatePeople([t],text,()=>false).tokens;
 assert.equal(a.sel,t.sel);
 assert.match(a.cands[0].trad,/Tito Labieno/);
 assert.equal(t.cands[0].trad,'Labieno');
 assert.equal(annotatePeople([t],text,()=>true).tokens[0],t);
});

test('Jenofonte distingue a los dos Ciros y la consulta respeta el texto original',()=>{
 const text='πρεσβύτερος μὲν Ἀρταξέρξης, νεώτερος δὲ Κῦρος· ἐπεὶ δὲ ἠσθένει Δαρεῖος';
 const old='ἀνὴρ ὢν Περσῶν τῶν μετὰ Κῦρον τὸν ἀρχαῖον γενομένων';
 assert.ok(identifyPeople(text).some(x=>x.id==='cyr'));
 assert.deepEqual(identifyPeople(old).map(x=>x.id),['old']);
 const nfd=old.normalize('NFD'),[hit]=identifyPeople(nfd);
 assert.equal(nfd.slice(hit.start,hit.end).normalize('NFC'),'Κῦρον');
});

test('BC I 8 recortado en legatus distingue al hijo del general',()=>{
 for(const t of ["Cognita militum voluntate Ariminum cum ea legione proficiscitur ibique tribunos plebis, qui ad eum profugerant, convenit; reliquas legiones ex hibernis evocat et [eas] subsequi iubet. Eo L. Cæsar adulescens venit, cuius pater Cæsaris erat legatus.","Cognita militum voluntate Ariminum cum ea legione proficiscitur ibique tribunos plebis, qui ad eum profugerant, convenit; reliquas legiones ex hibernis evocat et [eas] subsequi iubet. Eo L. Caesar adulescens venit, cuius pater Caesaris erat legatus."]){
  const hits=identifyUnits(t);
  assert.deepEqual(hits.map(x=>x.id),['office:tribunus plebis','lcs','cae']);
  assert.equal(t.slice(hits[1].start,hits[1].end).replace('æ','ae'),'L. Caesar');
  assert.equal(hits[2].name,'Julio César');
 }
});
test('Locuciones con genitivo sin cruzar puntuación ni aceptar casos incompatibles',()=>{
 for(const t of ['tribunos plebis','tribūnīs plēbis','magistro fabrum','magistrorum fabrum','præfecto fabrum']){
  assert.equal(identifyUnits(t)[0].kind,'phrase');
 }
 for(const t of ['tribunos, plebis','tribuni plebem','magister. Fabrum','magister faber','magister\nfabrum','L. Cæsar'])assert.deepEqual(identifyUnits(t),[]);
});
