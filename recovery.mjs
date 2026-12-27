import {fold} from './core.mjs';
import {foldGreekSearch} from './greek-query.mjs';

// A final apostrophe is significant: never turn an isolated tau or delta into a particle.
const elisions={
  'ἄλγε':'ἄλγεα',
  'μήδ':'μηδέ',
  'ἄλλ':'ἄλλα','ἄλλοτ':'ἄλλοτε','πότ':'πότε','ποτ':'ποτε','τότ':'τότε','τόθ':'τότε',
  'ἕνεκ':'ἕνεκα','οὐκέτ':'οὐκέτι','μηκέτ':'μηκέτι',
  'δέκ':'δέκα','δυναίμεθ':'δυναίμεθα','δύ':'δύο','δύναιντ':'δύναιντο','εἴθ':'εἴτε','εἴποιτ':'εἴποιτε',
  'εἴτ':'εἴτε','εἶθ':'εἶτα','θ':'τε','μάλ':'μάλα','μάλιστ':'μάλιστα','μέτ':'μετά','μήθ':'μήτε',
  'οἶδ':'οἶδα','οἶσθ':'οἶσθα','οὐδέν':'οὐδένα','οὐπώποθ':'οὐπώποτε','οὔθ':'οὔτε','οὔποτ':'οὔποτε',
  'πένθ':'πέντε','συγκαταστρέψαιντ':'συγκαταστρέψαιντο','τάδ':'τάδε','τάττετ':'τάττετε','τάχ':'τάχα',
  'τάχιστ':'τάχιστα','ταὔτ':'ταὐτά','τοῦτ':'τοῦτο','χρήματ':'χρήματα','ἀμφ':'ἀμφί','ἀνθ':'ἀντί',
  'ἐνταῦθ':'ἐνταῦθα','ἐπιτήδει':'ἐπιτήδεια','ἔγωγ':'ἔγωγε','ἔπειτ':'ἔπειτα','ἔσθ':'ἐστί','ἔτ':'ἔτι',
  'ἠδ':'ἠδέ','ἡνίκ':'ἡνίκα','ἥδιστ':'ἥδιστα','ὁπότ':'ὁπότε','ὁπότερ':'ὁπότερα','ὥσθ':'ὥστε','ὥστ':'ὥστε',
  'ἀλλ':'ἀλλά','δ':'δέ','γ':'γε','τ':'τε','οὐδ':'οὐδέ','μηδ':'μηδέ','οὔτ':'οὔτε','μήτ':'μήτε',
  'δι':'διά','ὑπ':'ὑπό','ὑφ':'ὑπό','κατ':'κατά','καθ':'κατά','μεθ':'μετά','μετ':'μετά',
  'παρ':'παρά','ἀντ':'ἀντί','ἐπ':'ἐπί','ἐφ':'ἐπί','ἀπ':'ἀπό','ἀφ':'ἀπό','ἐξ':'ἐκ',
  'ταῦθ':'ταῦτα','ταῦτ':'ταῦτα','πάνθ':'πάντα','πάντ':'πάντα','τιν':'τινά',
  'ἵν':'ἵνα','ὅτ':'ὅτε','ἆρ':'ἆρα','ἄρ':'ἄρα','ἔστ':'ἐστί','οὔδ':'οὐδέ'
};
export function expandGreek(word){
  const k=word.normalize('NFC').replace(/[’ʼ᾿᾽‘'ι]$/u,'');
  if(k===word.normalize('NFC'))return word;
  if(k==='Δί')return 'Δία';
  return elisions[k.toLowerCase()]??word;
}

// Alternatives go back through the normal analyzer. Never turn a suffix guess into a hit.
export function latinVariants(word){
  const proposals=new Set();
  const offer=(pattern,replacement)=>{if(pattern.test(word))proposals.add(word.replace(pattern,replacement));};
  offer(/([ai])s(se(?:m|s|t|mus|tis|nt)?|ti(?:s)?)$/iu,'$1vis$2');
  offer(/([ao])r(am|as|at|amus|atis|ant|im|is|it|imus|itis|int|o|unt)$/iu,'$1ver$2');
  // Before s + consonant the prefix ad- can lose d without gemination.
  // Offer only known stem families, then require a real analyzer hit.
  offer(/^ad(?=s(?:perg|pers|pir|pic|pec|cri|tru|cen|tan|tit))/iu,'a');
  offer(/^ad([sc])/iu,'a$1$1');
  offer(/^in([mpb])/iu,'im$1');
  offer(/^ptolom/iu,'Ptolem');
  offer(/^britan(i[aou])/iu,'Britann$1');
  offer(/^tamesim$/iu,'Tamesem');
  offer(/^decucurr/iu,'decurr');
  return [...proposals].filter(v=>v!==word&&v.length<=120);
}
export function romanValue(word){
  if(!/^(?=.)M{0,4}(CM|CD|D?C{0,4})(XC|XL|L?X{0,4})(IX|IV|V?I{0,4})$/u.test(word))return null;
  const n={I:1,V:5,X:10,L:50,C:100,D:500,M:1000};
  return [...word].reduce((v,c,i)=>v+(n[c]<n[word[i+1]]?-1:1)*n[c],0);
}

// Conservative supplements to the school vocabulary. These identify a lemma only.
// There is no automatic syntactic or morphological decision attached to them.
const la=[
 ['quocum','qui + cum','con quien, con el cual'],['quocum','quis + cum','¿con quién?'],
 ['pauperrimo pauperrimum','pauper','pobre'],['lacubus','lacus','lago, estanque'],
 ['carisio','Carisius','Carisio'],['maiorca','Maiorca','Mallorca'],['menorca','Menorca','Menorca'],
 ['transiri','transeo','pasar, atravesar'],['norat','nosco','conocer, saber'],
 ['sext','Sextus','Sexto'],['pr','pridie','el día anterior'],['oct','October','octubre'],
 ['ptolomaei ptolomaeus ptolomaeum','Ptolemaeus','Ptolomeo'],['tamesim','Tamesis','Támesis'],
 ['gladiadores','gladiator','gladiador'],['decent','decet','convenir, sentar bien'],
 ['parturibat','parturio','estar de parto'],['necuit','neco','matar'],['comesse','comedo','comer, devorar'],
 ['acerrume','acriter','con gran energía'],['lauru','laurus','laurel'],['adspiciunt','aspicio','mirar, ver'],
 ['adspectu','aspectus','aspecto, vista'],['adscivisse','ascisco','admitir, incorporar'],
 ['quoqueversum','quoqueversum','en todas direcciones'],['circuiretur','circumeo','rodear, recorrer'],
 ['decucurrerunt','decurro','correr hacia abajo, recorrer'],['aborigenes','Aborigines','aborígenes'],
 ['octaginta','octoginta','ochenta'],['suppelectilis','supellex','ajuar, mobiliario'],
 ['viridovix viridovice','Viridovix','Viridóvix'],['vcubim','Ucubi','Ucubi'],['ateguam','Ategua','Ategua'],
 ['vercassivellaunus','Vercassivellaunus','Vercasivelauno'],
 ['sedullus','Sedullus','Sedulo'],['catuvolcus','Catuvolcus','Catuvolco'],['volux','Volux','Vólux'],
 ['petrosidius','Petrosidius','Petrosidio'],['lugotorige','Lugotorix','Lugotórix'],
 ['otobesam','Otobesa','Otobesa'],['sicorim','Sicoris','Segre'],['carthalonem','Carthalo','Cartalón'],
 ['lidiam','Lydia','Lidia'],['britania','Britannia','Britania'],['britani','Britanni','britanos'],
 ['polypoetem','Polypoetes','Polipetes'],['anchisem anquises','Anchises','Anquises'],
 ['eurydicem','Eurydice','Eurídice'],['parin','Paris','Paris'],['palladaque','Pallas','Palas (Atenea) y…'],
 ['paelignus','Paelignus','peligno'],['aulerco','Aulercus','aulerco'],['sybilla','Sibylla','sibila'],
 ['samnitas','Samnites','samnitas'],['atrebatium','Atrebates','atrébates'],['lacedemoniis','Lacedaemonius','lacedemonio'],
 ['nomadas','Nomas','nómada'],['lilybitanum','Lilybitanus','de Lilibeo'],['polycritam','Polycrita','Polícrita']
];
const grc=[
 ['Ἰλισός','Ἰλισσός','Iliso'],['Γυμνήσιαι','Γυμνήσιαι','islas Gimnesias'],['Βαλιαρίδες','Βαλιαρίδες','islas Baleares'],
 ['Ἀρειόπαγον','Ἀρειόπαγος','Areópago'],['Σωκράτου','Σωκράτης','Sócrates'],['ἥποντο','ἕπομαι','seguir'],
 ['ἐφυτεύομεν','φυτεύω','plantar'],['ἐτέρπομεν','τέρπω','deleitar'],['ἐτίοντο','τίω','honrar, estimar'],
 ['ἁρπασόμεθα','ἁρπάζω','arrebatar, saquear'],['ἐπρεσβεύεσθε','πρεσβεύω','ser embajador, negociar'],
 ['ᾠκοδομήκεισαν','οἰκοδομέω','construir'],['ἐλελύκεσαν','λύω','desatar, soltar'],
 ['βουλευθεισῶν','βουλεύω','deliberar, decidir'],['ἤμπισχεν','ἀμπίσχω','vestir, envolver'],
 ['Ἄραβες','Ἄραψ','árabe'],['Ἀράσπης','Ἀράσπης','Araspas'],['Ῥωμαίων','Ῥωμαῖος','romano']
];
const indices={};
for(const [language,groups] of Object.entries({la,grc})){
  const map=indices[language]=new Map();
  for(const [forms,lemma,meaning] of groups)for(const form of forms.split(' ')){
    const k=language==='la'?fold(form):foldGreekSearch(form);
    if(!map.has(k))map.set(k,[]);
    map.get(k).push({lemma,meaning,source:'Suplemento escolar'});
  }
}
export function supplemental(language,input){
  const k=language==='la'?fold(input):foldGreekSearch(input);
  return indices[language].get(k)??[];
}

// Reviewed against the bundled edition. Match both fields to keep homonyms separate.
const schoolGlosses=new Map([
 ['6804:disco','aprender, estudiar'],['11701:irrigo','regar, irrigar'],
 ['5461:Corsica','Córcega'],['5463:Corsicus','corso, de Córcega']
]);
export const schoolGloss=(id,lemma)=>schoolGlosses.get(id+':'+lemma);
