// Reused lexical tests from ArchaiosMagister/ThesaurusScriptorumLatinorum@68babcafd6c059ad890a699433407be003f96cea (77c0f5220c88605b6f277273227e65a31041cc22).
// Dictionary and corpus-specific tests remain in Scrinium.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fold,tokenize,makeRecognizer,selectionAt,vocabularyPlan} from '../../experimental/phraseology/recognizer.mjs';
const json=name=>JSON.parse(readFileSync(new URL('../../experimental/phraseology/'+name,import.meta.url),'utf8'));
const phrases=json('phrases.json'),names=json('names.json');
const engine=makeRecognizer(phrases,names);
const auto=s=>engine.detect(s).automatic;
const suggest=s=>engine.detect(s).suggestions;
const has=(hits,id)=>hits.some(h=>h.id===id);
const dataTests=[
  ['Prima luce exercitus profectus est.','phrase:prima-luce','prima luce','al amanecer'],
  ['Luce prima profectus est.','phrase:prima-luce','prima luce','al amanecer'],
  ['Magnis itineribus contendit.','phrase:magnis-itineribus','magnis itineribus','a marchas forzadas'],
  ['Itineribus magnis contendit.','phrase:magnis-itineribus','magnis itineribus','a marchas forzadas'],
  ['Postero die venit.','phrase:postero-die','postero die','al día siguiente'],
  ['Media nocte pervenit.','phrase:media-nocte','media nocte','a medianoche'],
  ['ad rem publicam latus sum','phrase:res-publica','res publica','Estado, república, asuntos públicos'],
  ['rei publicæ consilium','phrase:res-publica','res publica','Estado, república, asuntos públicos'],
  ['rei publicae consilium','phrase:res-publica','res publica','Estado, república, asuntos públicos'],
  ['re publica','phrase:res-publica','res publica','Estado, república, asuntos públicos'],
  ['rem militarem','phrase:res-militaris','res militaris','arte militar, asuntos militares'],
  ['Castra posuit.','phrase:castra-ponere','castra ponere','acampar'],
  ['Castra posuerunt.','phrase:castra-ponere','castra ponere','acampar'],
  ['Gratias egit.','phrase:gratias-agere','gratias agere','dar las gracias'],
  ['Gratias agunt.','phrase:gratias-agere','gratias agere','dar las gracias'],
  ['proelium commisit','phrase:proelium-committere','prœlium committere','entablar combate'],
  ['prœlium commisit','phrase:proelium-committere','prœlium committere','entablar combate'],
  ['poenas dedit','phrase:poenas-dare','pœnas dare','pagar una pena, sufrir castigo'],
  ['tribunos plebis','phrase:tribunus-plebis','tribunus plebis','tribuno de la plebe'],
  ['L. Caesar adulescens venit.','name:lucius-caesar','L. Cæsar, –aris','Lucio César'],
  ['Lucius Caesar adulescens venit.','name:lucius-caesar','Lucius, –i Cæsar, –aris','Lucio César'],
  ['Lucio Cæsari','name:lucius-caesar','Lucius, –i Cæsar, –aris','Lucio César'],
  ['L. Caesarem','name:lucius-caesar','L. Cæsar, –aris','Lucio César'],
  ['M. Tullium Ciceronem','name:marcus-tullius-cicero','M. Tullius, –i Cicero, –onis','Marco Tulio Cicerón'],
  ['Cornelii Nepotis','name:cornelius-nepos','Cornelius, –i Nepos, –otis','Cornelio Nepote'],
  ['Corneli Nepotis','name:cornelius-nepos','Cornelius, –i Nepos, –otis','Cornelio Nepote'],
  ['L. Valerio Flacco','name:lucius-ualerius-flaccus','L. Valerius, –i Flaccus, –i','Lucio Valerio Flaco'],
  ['P. Scipio Africanus','name:publius-scipio-africanus','P. Scipio, –onis Africanus, –i','Publio Escipión Africano'],
  ['M. Licinio Crasso','name:marcus-licinius-crassus','M. Licinius, –i Crassus, –i','Marco Licinio Craso'],
  ['Q. Titurius Sabinus','name:quintus-titurius-sabinus','Q. Titurius, –i Sabinus, –i','Quinto Titurio Sabino'],
  ['Cn. Domitius','name:gnaeus-domitius','Cn. Domitius, –i','Cneo Domicio'],
  ['M. Aemilio Paulo','name:marcus-aemilius-paulus','M. Æmilius, –i Paulus, –i','Marco Emilio Paulo'],
  ['Ser. Fuluio Nobiliore','name:seruius-fuluius-nobilior','Ser. Fulvius, –i Nobilior, –oris','Servio Fulvio Nobilior'],
];
for(const [text,id,headword,meaning] of dataTests)test('Reconoce '+text,()=>{const h=auto(text).find(x=>x.id===id);assert.ok(h,JSON.stringify(engine.detect(text)));assert.equal(h.headword,headword);assert.equal(h.meaning,meaning);assert.equal(text.slice(h.start,h.end),h.exact);});
for(const text of ['magna urbs','bonum consilium','prima. Luce','prima, luce','prima luces','rem publica','magnis itinere','M. Cæsar','L. Cæsaribus','Lucius Cæsarem','M. Tullius Ciceronem','cornelius nepos','L. Caesaribus','L.\nCaesari.'])test('No agrupa indebidamente '+text,()=>{
  // L. Caesari is valid even after whitespace (including a line break).
  if(text==='L.\nCaesari.')assert.equal(auto(text).length,1);else assert.equal(auto(text).length,0);
});
test('Los contextos PAU reales con post preposición no se agrupan automáticamente',()=>{
  const text='Eodem die legati, ab hostibus missi, ad Cæsarem de pace venerunt. Ipse, idoneam tempestatem nactus, paulo post mediam noctem naves solvit.';
  assert.ok(has(auto(text),'phrase:eodem-die'));assert.ok(!has(auto(text),'phrase:paulo-post'));assert.ok(has(suggest(text),'phrase:paulo-post'));
});
test('paulo post ante pausa',()=>assert.ok(has(auto('Paulo post, Cæsar venit.'),'phrase:paulo-post')));
test('hac re nuntiata no se glosa automáticamente como causal',()=>{assert.equal(auto('Hac re nuntiata, Caesar equitatum misit.').length,0);assert.ok(has(suggest('Hac re nuntiata'),'phrase:hac-re'));});
test('caso interrogativo qua de causa queda como sugerencia',()=>assert.ok(has(suggest('Qua de causa hoc fecisti?'),'phrase:qua-de-causa')));
test('nombre más largo gana; no duplica el segmento interior',()=>{const h=auto('Marcus Tullius Cicero');assert.equal(h.length,1);assert.equal(h[0].id,'name:marcus-tullius-cicero');});
test('una continuación onomástica desconocida impide truncar automáticamente',()=>{assert.equal(auto('L. Caesar Iuvenalis').length,0);assert.ok(has(suggest('L. Caesar Iuvenalis'),'name:lucius-caesar'));});
test('identidad no se trunca en el primer lema',()=>{const h=auto('rem publicam, rem militarem');assert.equal(h.length,2);assert.notEqual(h[0].id,h[1].id);});
test('normalización no modifica texto, respeta UTF-16 y ligaduras',()=>{const text='🙂 Prīma lūce Cæsar venit.';const r=engine.detect(text);const h=r.automatic[0];assert.equal(h.exact,'Prīma lūce');assert.equal(h.start,3);assert.equal(text.slice(h.start,h.end),h.exact);assert.equal(fold('CÆSAR'),'caesar');});
test('abreviatura conserva su punto sin confundir límite de frase',()=>{assert.deepEqual(tokenize('L. Caesar. Prima luce').map(t=>t.word),['L.','Caesar','Prima','luce']);assert.equal(auto('L. Caesar. Prima luce').length,2);});
test('expresión discontinua con adverbio no absorbe el adverbio',()=>{const r=engine.detect('Consilium statim cepit.');assert.equal(r.automatic.length,0);const h=r.suggestions.find(h=>h.id==='phrase:consilium-capere');assert.deepEqual(h.members.map(t=>t.exact),['Consilium','cepit']);assert.equal(selectionAt(r,10).suggestions.length,0);});
test('no cruza puntuación o dos palabras intercaladas',()=>{assert.equal(suggest('Consilium, statim cepit.').length,0);assert.equal(suggest('Consilium statim iterum cepit.').length,0);});
test('atestiguado en PAU: Magnis diurnis nocturnisque itineribus',()=>{const r=engine.detect('Magnis diurnis nocturnisque itineribus confectis');const h=r.suggestions.find(h=>h.id==='phrase:magnis-itineribus');assert.ok(h);assert.deepEqual(h.members.map(t=>t.exact),['Magnis','itineribus']);assert.equal(r.automatic.length,0);});
test('elegir palabras no implica lematizar todas',()=>{const text='Prima luce Cæsar magnis itineribus contendit.';const r=engine.detect(text);const p=vocabularyPlan(r);assert.equal(p.groups.length+p.individuals.length,0);const tap=vocabularyPlan(r,{selectedOffsets:[7]});assert.equal(tap.groups.length,1);assert.equal(tap.groups[0].id,'phrase:prima-luce');assert.equal(tap.individuals.length,0);});
test('seleccionar dos miembros del mismo grupo no duplica',()=>{const r=engine.detect('prima luce');assert.equal(vocabularyPlan(r,{selectedOffsets:[0,6]}).groups.length,1);});
test('modo todo conserva palabras aisladas aunque agrupadas en otra ocurrencia',()=>{const r=engine.detect('Prima luce venit. Lux, prima dies.');const p=vocabularyPlan(r,{mode:'all'});assert.equal(p.groups.length,1);assert.ok(p.individuals.some(t=>t.word==='Lux'));assert.ok(p.individuals.some(t=>t.word==='prima'));});
test('desagrupar una ocurrencia no cambia otra ni el texto',()=>{const text='prima luce venit; prima luce discessit';const r=engine.detect(text);const id=r.automatic[0].occurrenceId;const next=engine.detect(text,{excludedOccurrences:[id]});assert.equal(next.automatic.length,1);assert.equal(next.automatic[0].occurrenceId,r.automatic[1].occurrenceId);});
test('no propone agrupación que pise una ocurrencia protegida',()=>{assert.equal(engine.detect('prima luce',{protectedRanges:[{start:6,end:10}]}).automatic.length,0);});
test('interruptores independientes',()=>{const t='Prima luce L. Caesar venit';assert.deepEqual(engine.detect(t,{phrases:false}).automatic.map(h=>h.kind),['name']);assert.deepEqual(engine.detect(t,{names:false}).automatic.map(h=>h.kind),['phrase']);});
test('flexión no prevista con lectura inequívoca: solo sugerencia',()=>{const latin='bellum geremus';const morphology=[{s:7,e:14,w:'geremus',cands:[{lemma:'gero',lid:1}]}];const r=engine.detect(latin,{morphology});assert.equal(r.automatic.length,0);assert.ok(has(r.suggestions,'phrase:bellum-gerere'));});
test('normalización de i/j y u/v en regla morfológica',()=>{const latin='castra movebimus';const morphology=[{s:7,e:16,w:'movebimus',cands:[{lemma:'moveo',lid:1}]}];assert.ok(has(engine.detect(latin,{morphology}).suggestions,'phrase:castra-mouere'));});
test('lectura automática ambigua no se convierte en confirmada',()=>{const latin='bellum geremus';const morphology=[{s:7,e:14,w:'geremus',sel:{lid:1},cands:[{lemma:'gero',lid:1},{lemma:'gero2',lid:2}]}];assert.equal(engine.detect(latin,{morphology}).suggestions.length,0);morphology[0].manualReading=true;assert.ok(has(engine.detect(latin,{morphology}).suggestions,'phrase:bellum-gerere'));});
test('rechaza anclajes morfológicos obsoletos',()=>{const latin='bellum geremus';const morphology=[{s:7,e:14,w:'gerimus',cands:[{lemma:'gero',lid:1}]}];assert.equal(engine.detect(latin,{morphology}).suggestions.length,0);});
test('colisión de patrones entre ids diferentes degrada ambos a sugerencia',()=>{const entry={id:'phrase:alternative',lemma:'prima luce',headword:'prima luce',meaning:'otra lectura',mode:'auto',category:'temporal',patterns:['prima luce']};const r=makeRecognizer({entries:[...phrases.entries,entry]},names).detect('prima luce');assert.equal(r.automatic.length,0);assert.equal(r.suggestions.length,2);});
