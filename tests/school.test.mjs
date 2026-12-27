import test from 'node:test';
import assert from 'node:assert/strict';
import {parseMorphology,normalizeEngineCandidates,makeAnalysis} from '../lexicon-contract.mjs';
import {schoolMeaning,indexVocabulary,resolveVocabulary,recoverForm,collatinusMeaning,reverseLatin} from '../vocabulary.mjs';
import {schoolLines,nounStem} from '../school-analysis.mjs';
import {expandGreek,latinVariants,romanValue} from '../recovery.mjs';

test('La selección queda abierta, con una línea por caso y por género del sustantivo',()=>{
 const [c]=normalizeEngineCandidates('la',[{lemma:'canis',pos:'n',morphos:['nominativo vocativo singular']}]);
 const a=makeAnalysis({language:'la',word:'canis',candidates:[c]});
 const [row]=resolveVocabulary(a,{});
 const lines=schoolLines('la',row,c,{rawGrammar:'is, m. y f.',model:'miles',citation:{entry:'canis, canis (m. y f.)',category:'third'}});
 assert.equal(a.selected,null);
 assert.equal(lines.length,4);
 assert.match(lines[0].text,/^sustantivo, canis, canis, nominativo, masculino, singular, 3.ª declinación, tema mixto .*canum/u);
 assert.match(lines[3].text,/vocativo, femenino/u);
});
test('Temas latinos según el modelo y excepciones de los parisílabos',()=>{
 const latin=(entry,model)=>nounStem('la',entry,{model,citation:{category:'third'}});
 assert.match(latin('rex, regis','miles'),/consonante/u);
 assert.match(latin('iuvenis, iuvenis','miles'),/iuvenum/u);
 assert.equal(latin('mare, maris','mare'),'tema en -i');
 assert.equal(latin('urbs, urbis','ciuis'),'tema mixto en -i');
 assert.equal(latin('civis, civis','ciuis'),'tema en -i');
 assert.equal(nounStem('la','puella, –ae',{rawGrammar:'ae, f.'}),'');
});
test('Primera declinación griega por nominativo y genitivo, incluidos los masculinos',()=>{
 for(const [text,pattern] of [['χώρα, χώρας',/alfa/],['τιμή, τιμῆς',/eta/],['δόξα, δόξης',/mixto/],['νεανίας, νεανίου',/alfa/],['ποιητής, ποιητοῦ',/eta/]]){
  assert.match(nounStem('grc',text.normalize('NFD')),pattern);
 }
 assert.equal(nounStem('grc','λόγος, λόγου'),'');
});
test('Orden escolar en adjetivos, pronombres, formas personales, participios e infinitivos',()=>{
 const line=(lemma,pos,raw,entry)=>schoolLines('la',{lemma,pos},{readings:[parseMorphology(raw)]},{citation:{entry}})[0].text;
 assert.equal(line('bonus','a','nominativo masculino singular','bonus, bona, bonum'),'adjetivo, positivo, bonus, bona, bonum, nominativo, masculino, singular, 1.ª clase');
 assert.equal(line('ille','p','acusativo femenino singular','ille, illa, illud'),'pronombre, demostrativo, ille, illa, illud, acusativo, femenino, singular');
 const verb=raw=>line('amo','v',raw,'amo, amavi, amatum (1ª)');
 assert.equal(verb('perfecto de indicativo activo, 3ª pers. plural'),'verbo, amo, amavi, amatum (1ª), 3.ª persona, plural, perfecto, indicativo, activa');
 assert.equal(verb('participio de perfecto pasivo, nominativo masculino singular'),'participio, amo, amavi, amatum (1ª), perfecto, pasiva, nominativo, masculino, singular');
 assert.equal(verb('infinitivo de presente activo'),'infinitivo, amo, amavi, amatum (1ª), presente, activa');
});
test('Elisiones, perfectos sincopados y numerales solo donde hay evidencia',()=>{
 assert.equal(expandGreek('ἀλλʼ'),'ἀλλά');
 assert.equal(expandGreek('δ'),'δ');
 assert.ok(latinVariants('norat').includes('noverat'));
 assert.equal(romanValue('XLIV'),44);
 assert.equal(romanValue('IC'),null);
});
test('Las glosas conservan el idioma y la identidad de la fuente',()=>{
 assert.equal(collatinusMeaning({head:'ărēna',short:'arena',resolved:{language:'es'}}),'arena');
 assert.equal(collatinusMeaning({head:'Q',short:'Q',resolved:{languageCode:'ia',text:'Q. = Quinto'}}),'Q. = Quinto');
 assert.equal(collatinusMeaning({short:'amour',resolved:{language:'fr'}}),'');
 const [row]=resolveVocabulary({language:'la',input:'x',candidates:[{lemma:'X',sourceId:'4',gloss:{short:'diez',resolved:{languageCode:'ia'}}}]},{});
 assert.equal(row.provisional,true);
 const reader=indexVocabulary('grc-lector',{dict:{1:['τίς','quién'],2:['τις','alguien']},byHead:{'τίς':[1],'τις':[2]}});
 const item={language:'grc',input:'τίνα',candidates:[{lemma:'τίς',sourceId:'2'}]};
 assert.equal(resolveVocabulary(item,{'grc-lector':reader})[0].meaning,'');
});
test('Los repertorios de respaldo no fabrican análisis ni pierden homónimos',()=>{
 const index=indexVocabulary('la-logeion','amor1\tlove\namor2\tobject of love\n');
 assert.deepEqual(resolveVocabulary({language:'la',input:'ămor'},{'la-logeion':index}).map(x=>x.meaningLanguage),['en','en']);
 assert.deepEqual(resolveVocabulary({language:'la',input:'zzzzzy'},{'la-logeion':index}),[]);
 const data={'grc-morpheus':{forms:{'ἔλαβον':'4'},heads:{4:'λαμβάνω'}}};
 assert.equal(recoverForm('grc','ἔλαβον',data)[0].lemma,'λαμβάνω');
 for(const name of ['grc-glaux','grc-apoyo','grc-gorman','grc-unimorph']){
  const table=indexVocabulary(name,{forms:{'λόγους':['λόγος','n']}});
  assert.equal(recoverForm('grc','λόγους',{[name]:table})[0].lemma,'λόγος');
 }
});
test('El índice inverso conserva formas completas y rechaza los prefijos',()=>{
 const table={buckets:{ama:'\namauerunt\t1:144\n'},heads:{1:['amo','v','amo','',{},'amar',false]},tags:{144:'perfecto de indicativo activo, 3ª pers. plural'}};
 assert.equal(reverseLatin('amaverunt',table)[0].readings[0].tenses[0],'perfect');
 assert.deepEqual(reverseLatin('amaver',table),[]);
});
test('La revisión de una glosa requiere identidad y lema y alcanza los paradigmas',()=>{
 const candidate={lemma:'constituo',sourceId:'5134',gloss:{short:'colocar',resolved:{languageCode:'ia'}}};
 const read=c=>resolveVocabulary({language:'la',input:'constituit',candidates:[c]}, {})[0];
 assert.match(read(candidate).meaning,/decidir/u);
 assert.ok(!read(candidate).provisional);
 assert.ok(read({...candidate,lemma:'consto'}).provisional);
 assert.ok(read({...candidate,sourceId:'0000'}).provisional);
 const table={buckets:{con:'\nconstituit\t5134:12\n'},heads:{5134:['constituo','v','lego','',{},'colocar',true]},tags:{12:'perfecto de indicativo activo, 3ª pers. singular'}};
 const [recovered]=reverseLatin('constituit',table);
 assert.equal(recovered.meaning,read(candidate).meaning);
 assert.equal(recovered.provisional,false);
});
test('Nombres, variantes y homógrafos de los textos continuos',()=>{
 const look=(language,word,candidates=[])=>resolveVocabulary({language,input:word,candidates},{});
 assert.equal(look('la','Vercassivellauno')[0].lemma,'Vercassivellaunus');
 assert.equal(look('grc','κατακανὼν')[0].lemma,'κατακαίνω');
 assert.equal(look('grc','Σκιλλοῦντι')[0].meaning.split(',')[0],'Escilunte');
 assert.match(look('la','H')[0].source,/Variante/u);
 assert.deepEqual(look('la','h'),[]);
 assert.match(look('grc','Εὐρυ')[0].note,/perdido/u);
 assert.equal(expandGreek('Δίʼ'),'Δία');
 assert.equal(expandGreek('διʼ'),'διά');
 assert.equal(expandGreek('θʼ'),'τε');
 assert.match(look('grc','θ')[0].meaning,/9$/u);
 assert.match(look('grc','αιγ')[0].meaning,/1013/u);
 const homographs=look('la','Caesarisque',[{sourceId:'45184',lemma:'caesar',gloss:{short:'= caeso',resolved:{languageCode:'ia'}}}]);
 assert.deepEqual(homographs.map(r=>r.lemma),['Caesar','caesar']);
 assert.equal(homographs[0].readings,undefined);
 assert.ok(homographs[0].schoolId);
});
test('Los identificadores persistentes de los dos repertorios son únicos',async()=>{
 const {readFile}=await import('node:fs/promises');
 for(const name of ['corpus-lexicon','revised-latin']){
   const source=await readFile(new URL('../'+name+'.mjs',import.meta.url),'utf8');
   const keys=new Set();
   for(const line of source.split('\n').filter(l=>/^\d+\|/u.test(l))){
     const fields=line.split('|'),id=fields[0];
     assert.equal(fields.length,name==='corpus-lexicon'?4:3);
     assert.ok(!keys.has(id)&&fields.every(Boolean),line);
     assert.doesNotMatch(fields.at(-1),/^(?:=|véase|part\. de|arc$)/iu);
     keys.add(id);
   }
   assert.ok(keys.size>300);
 }
});
test('La pérdida de un separador TEI en el lector conserva ambos lemas',()=>{
 const rows=resolveVocabulary({language:'grc',input:'ἔχωσιτόξα'},{});
 assert.deepEqual(rows.map(r=>r.lemma),['ἔχω','τόξον']);
 assert.ok(rows.every(r=>r.meaning&&!r.readings));
});

test('μεγάλαι conserva el dativo singular dialectal junto a los dos plurales',()=>{
 const linesFor=tags=>{
   const [c]=normalizeEngineCandidates('grc',[{lemma:'μέγας',pos:'a',
     readings:tags.map(tag=>({tag,exact:true,morpho:''}))}]);
   return schoolLines('grc',{lemma:'μέγας',pos:'a'},c);
 };
 const rows=linesFor(['fem dat sg (doric aeolic)','fem nom/voc pl','fem voc pl']);
 assert.equal(rows.length,3);
 assert.match(rows[0].text,/nominativo, femenino, plural/u);
 assert.match(rows[1].text,/vocativo, femenino, plural/u);
 assert.match(rows[2].text,/dativo, femenino, singular.*dórico, eólico/u);
 assert.deepEqual(rows[2].varieties,['dórico','eólico']);
 assert.match(linesFor(['fem dat pl'])[0].text,/dativo, femenino, plural/u);
 assert.match(linesFor(['fem dat pl (epic ionic)'])[0].text,/épico, jónico/u);
});
test('Respaldo de vocabulario para griego sin acentos y latín con enclíticas',()=>{
 const look=(language,input)=>resolveVocabulary({language,input},{});
 assert.equal(look('grc','κατακαινειν')[0].lemma,'κατακαίνω');
 assert.match(look('grc','κατακαινειν')[0].meaning,/matar/u);
 assert.equal(look('grc','Καρδουχων')[0].lemma,'Καρδοῦχος');
 assert.equal(look('la','Vercassivellaunoque')[0].lemma,'Vercassivellaunus');
 assert.deepEqual(look('la','zzzzychque'),[]);
 assert.equal(expandGreek('οὐκέτʼ'),'οὐκέτι');
});

test('Perfectos escolares, nu móvil y revisión por identidad',()=>{
 for(const [language,input,lemma,number] of [
  ['la','explicavi','explico','singular'],['grc','πεπαιδεύκασιν','παιδεύω','plural'],
  ['grc','πεφύλαχεν','φυλάσσω','singular'],['grc','πεφυλάχασιν','φυλάσσω','plural']
 ]){
  const [r]=resolveVocabulary({language,input},{});
  assert.equal(r.lemma,lemma);
  assert.ok(r.readings[0].numbers.includes(number));
 }
 for(const tag of ['tr','intr.'])assert.equal(schoolMeaning(tag),'');
 const [plup]=resolveVocabulary({language:'grc',input:'ἐλελύκεσαν'},{});
 assert.deepEqual(plup.readings[0].tenses,['pluperfect']);
 const read=id=>resolveVocabulary({language:'la',input:'discere',candidates:[{sourceId:id,lemma:'disco'}]}, {})[0].meaning;
 assert.match(read(6804),/aprender/);
 assert.equal(read(6805),'');
});

test('ad- ante s más consonante admite la grafía simplificada',()=>{
 for(const [w,variant] of [['adspirate','aspirate'],['adspicio','aspicio'],['adspectum','aspectum'],['adscripsit','ascripsit']]){
  assert.ok(latinVariants(w).includes(variant));
 }
 assert.ok(!latinVariants('adsunt').includes('asunt'));
 assert.ok(!latinVariants('adsum').includes('asum'));
});

test('ἄλγε᾽ conserva el plural épico del sustantivo neutro',()=>{
 assert.equal(expandGreek('ἄλγε᾽'),'ἄλγεα');
 assert.equal(expandGreek('ἄλγε'),'ἄλγε');
 const [candidate]=normalizeEngineCandidates('grc',[{lemma:'ἄλγος',pos:'a',
  readings:[{tag:'neut acc pl (epic)',exact:true,morpho:''}]}]);
 const lines=schoolLines('grc',{lemma:'ἄλγος',pos:'a'},candidate);
 assert.match(lines[0].text,/sustantivo, ἄλγος, ἄλγους, acusativo, neutro, plural/u);
});
test('formas clásicas con caso, acento grave y ambigüedad verbal',()=>{
 const get=(input,language='grc')=>resolveVocabulary({language,input},{})[0];
 assert.equal(get('Σολεὺς').lemma,'Σολεύς');
 assert.equal(get('Εὐρυπωντίδας').readings[0].grammaticalCases[0],'accusative');
 assert.equal(get('ἐπετρόπευον').readings.length,2);
 assert.equal(get('Gitona','la').lemma,'Giton');
 assert.ok(latinVariants('adspersos').includes('aspersos'));
});
test('un candidato sin lema utilizable no impide recuperar el infinitivo compuesto',()=>{
 const rows=resolveVocabulary({language:'grc',input:'συνδιαθεῖναι',candidates:[{dictionaryMatches:[]}]},{});
 assert.equal(rows[0].lemma,'συνδιατίθημι');
 assert.deepEqual(rows[0].readings[0].moods,['infinitive']);
});
