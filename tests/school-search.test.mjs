import test from 'node:test';
import assert from 'node:assert/strict';
import {schoolIndex} from '../school-search.mjs';
const index=schoolIndex({
 'collatinus-school-glosses':new Map([['aqua',[
   {head:'ămnis',meaning:'río, agua',id:'a'},
   {head:'ăqua',meaning:'agua',id:'b'},
   {head:'frīgida',meaning:'agua fría',id:'c'},
   {head:'ager',meaning:'campo',id:'d'}
 ]]]),
 'grc-lector':{dict:{1:['ὕδωρ','agua','','ia','–ατος:n','n'],2:['ἔτος','año']}}
});
test('Las acepciones principales preceden a las secundarias y a expresiones relacionadas',()=>{
 const groups=index.search(' AGUA ');
 assert.deepEqual(groups.la.filter(r=>['a','b','c'].includes(r.id)).map(r=>r.lemma),['aqua','amnis','frigida']);
 assert.equal(groups.grc[0].lemma,'ὕδωρ');
 assert.equal(index.search('agua fria').la[0].id,'c');
 assert.equal(index.search('RIO').la[0].id,'a');
});
test('Respeta ñ, palabras completas y glosas castellanas en sugerencias',()=>{
 assert.equal(index.search('ano').grc.length,0);
 assert.equal(index.search('año').grc.length,1);
 assert.equal(index.search('agu').grc.length,0);
 assert.equal(index.preview('la','1 aqua'),'agua');
 assert.equal(index.preview('grc','ὕδωρ'),'agua');
 assert.deepEqual(index.search('...'),{la:[],grc:[]});
});

import {latinDisplay} from '../latin-display.mjs';
test('Solo liga diptongos documentados y terminaciones de primera declinación',()=>{
 assert.equal(latinDisplay('Caesar, Caesaris','Caesar','Cæsar'),'Cæsar, Cæsaris');
 assert.equal(latinDisplay('proelium, –i','proelium','prœlium'),'prœlium, –i');
 assert.equal(latinDisplay('prōelĭŭm','proelium','prœlium'),'prœlĭŭm');
 assert.equal(latinDisplay('poeta, –ae','poeta','poeta'),'poeta, –æ');
 assert.equal(latinDisplay('poena, poenae','poena','pœna'),'pœna, pœnæ');
 assert.equal(latinDisplay('aer, aeris','aer','aer'),'aer, aeris');
 assert.equal(latinDisplay('coëmo, aër, poēta'),'coëmo, aër, poēta');
});
