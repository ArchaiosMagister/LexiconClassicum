// Run from the repository root with the pinned build/reference indices.
import {readFileSync as read,writeFileSync as write} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {collatinusEngine} from './collatinus-gloss-catalogue.mjs';

const source=f=>read(f+'.mjs','utf8');
function index(name){
 const data=JSON.parse(read('build/reference/'+name+'.json'));
 return typeof data==='string'?JSON.parse(gunzipSync(Buffer.from(data,'base64'))):data;
}
const stats={},rows=[],scoped=[],pending=[],native=new Map(),government=[];
const descriptive=new Set('853 1722 2400 2797 26591 50478 50704 6029 7206 63648 63661 13723 64374 13858 14601 14602 69223 18598 75408 22605'.split(' '));
const alternative={
 la:new Set('293 1393 2876 3248 3380 5933 7693 7724 9739 11835 12956 17279 19144 20382 20407 20801 23997 25173 25565 27459 28566 29204 30746 30926 32754 33039 33385 33424 33941 33942 39191 39248 39251 40626 52226 54384'.split(' ')),
 grc:new Set('195 290 828 1478 4206 4550 6698 7170 7695 7715 7753 8197 9044 9499 10047 24696 24909 79888'.split(' ')),
 rev:new Set(['13420','20814','21821']), corpus:new Set(['46'])
};
// A cross-reference or a note about a different derivative is not a
// qualification of the first sense. Keep source punctuation in the audit.
const reviews={
 481:'Cierre aislado después de nadar. Sin aclaración.',
 1241:'Ciudad de Umbría califica a Ameria. La fruta corresponde al sustantivo.',
 2371:'Esposa de Titono identifica a la diosa, no al amanecer.',
 4542:'El fragmento corresponde a la tercera acepción.',
 5296:'Cierre aislado tras dos sinónimos. Sin aclaración.',
 11675:'La divinidad y el arco iris son acepciones distintas.',
 12772:'La localización corresponde al lago en la expresión lacus Lucrinus.',
 13865:'La explicación corresponde a modulatus.',
 14099:'La explicación corresponde al participio munitus.',
 14230:'Pueblo de Arabia se refiere al plural sustantivado.',
 15874:'La explicación identifica la forma y el uso de la pátera.',
 16209:'La descripción corresponde al participio perditus.',
 20834:'Cierre aislado tras la enumeración. Sin aclaración.',
 20835:'El circo corresponde a la segunda acepción y los asientos al plural.',
 23632:'El cuerpo de veteranos corresponde al plural.',
 81858:'La remisión conserva la restricción al plural de Nabataeus.'
};
const exceptions={
 'la:11675':['Iris; arco iris','divinidad en la primera acepción'],
 'course:μετέχω':['participar en','+ gen.'],
 'course:μετά':['con; después de','+ gen. en el primer sentido; + ac. en el segundo'],
 'course:ἤ':['o; que','comparación en el segundo sentido'],
 'grc:33992':['si, en caso de que','+ subj.; = εἰ ἄν'],
 'grc:40139':['hilar (el destino) para alguien','+ dat.; las Parcas'],
 'grc:46796':['casarse','+ ac.; dicho del hombre'],
 'grc:69044':['delante, ante','adv. y prep. de lugar; + gen.'],
 'grc:11444':['habría…','partícula modal; + ind. pasado, irreal'],
 'grc:32333':['a causa de, por','+ gen.; suele ir pospuesta'],
 'grc:34019':['saltar fuera de, lanzarse fuera','+ gen.'],
 'grc:35120':['cerca, junto a','adv. y prep.; + gen.'],
 'grc:38631':['más allá (de)','adv. y prep.; + gen.'],
 'grc:42318':['hasta que','+ subj. u opt.'],
 'grc:49961':['tener parte igual','πρός + ac.'],
 'grc:52897':['de sentido no explicado','+ gen.'],
 'grc:57391':['encontrar, dar con','+ dat. o ac.'],
 'grc:59847':['¡por…!','partícula de juramento; + ac.; afirm. con ναί, neg. con οὐ'],
 'grc:64718':['sí, por','partícula de juramento afirmativo; + ac.'],
 'grc:68366':['compadecerse de, tener piedad de','+ ac. y gen. de causa'],
 'grc:92592':['sometido a, dependiente de','+ dat. o gen.'],
 'grc:93923':['ocuparse con mucho empeño','περί + ac.'],
 'grc:93973':['desbordante de alegría','ἐπί + dat.'],
 'grc:94174':['suspicaz, desconfiado','εἰς + ac.'],
 'grc:97121':['hay que detenerse','+ ἔν τινι'],
 'grc:97472':['irritarse, enojarse','+ dat. contra alguien o + gen. por algo'],
 'grc-teacher:391':['entre, con; después de','+ gen. en el primer sentido; + ac. en el segundo'],
 'grc:62001':['participar en','+ gen.'],
 'la:179':['estar tendido al lado de, acodado junto a','+ dat.'],
 'la:1666':['ávido de, deseoso, codicioso','+ gen.'],
 'la:7156':['mientras que, hasta que','+ ind.'],
 'la:8629':['confiado, animoso','+ gen.'],
 'la:11295':['del valor de, tan grande como, a manera de','+ gen.'],
 'la:15531':['con permiso de','+ gen.'],
 'la:15881':['que soporta, que sufre','+ gen.'],
 'la:16842':['estar descontento, lamentarse de','ac. de la persona, gen. de la cosa; + inf.'],
 'la:18637':['hasta donde, hasta el punto de que','+ subj.'],
 'la:21971':['hasta','+ gen. o + abl.'],
 'la:22551':['del otro lado de','+ ac.'],
 'la:23155':['cuando, desde que','+ ind.'],
 'la:23159':['cuando, desde que','+ ind.'],
 'la:16412':['acabar, concluir, terminar','un discurso'],
 'la:68740':['acabar, concluir, terminar','un discurso'],
 'grc:14726':['protector','+ gen. de aquello contra lo que protege'],
 'grc:14727':['remedio, antídoto','+ gen. de aquello contra lo que se aplica'],
 'grc:17605':['haber subido, llegar hasta','+ ἐς'],
 'grc:18966':['obrar en contra de, oponerse a','+ dat.'],
 'grc:28294':['sucesor, que sucede a','+ dat. o gen.']
};
const register=/^(?:(?:poét|jón|dór|fem|át|astrol|ép|eol|gram|lacon|adj|métr|mús|cret|beoc|pl|ret|cóm|dud|fig|chipr|maced|épic|arit|dim|tarent|astr|med|astron|lóg|mat|enclít|dial|pas|f|lac|sic|retór|interj|Hom|lacón|filos|arc|pitag|mar|cir|vulg|lat|ant)\.(?:$|[, ]| y )|sentido dudoso$|en pl\.$)/u;
const label=/^(?:epíteto|sobrenombre|apodo|nombre|personaje|ciudad|pueblo|región|isla|río|monte|provincia|puerto|lugar|planta|árbol|pez|ave|animal|constelación|fiesta|mes|dios|diosa|héroe|rey|reina|hijo|hija|madre|padre|esposa|poeta|filósofo|orador|historiador|emperador|general|variante|abreviatura|lectura|con -|personificado|personificada|fig\.|poét\.|jón\.|dór\.|át\.|lit\.|gram\.|\+)(?: |$)/u;
function add(ns,id,head,brief='',full=brief){
 id=String(id);brief=brief||'';full=full||brief;
 const key=ns+':'+id,c=stats[ns]??={entries:0,notes:0,internal:0,check:0};c.entries++;
 const parens=[...full.matchAll(/\(([^()]+)\)/gu)];
 let meaning=brief,notes=[];
 // Only detach a parenthesis belonging to this sense, never a later sense.
 const end=/^([^()]+?)\s+((?:\([^()]+\)\s*)+)$/u.exec(brief);
 const name=/^\p{Lu}/u.test(brief);
 const eligible=t=>register.test(t)||ns==='course'||t.includes('+')||label.test(t)||/^(?:cargo|unidad de medida|nominativo copiado del griego|copulativo|especie de |divinidad|con un verbo pasivo)/u.test(t)||ns==='corpus'||ns==='rev'||(name&&!/^(?:=|o |[A-ZÁÉÍÓÚ][\p{L}]+$)/u.test(t));
 if(end){
   const parts=[...end[2].matchAll(/\(([^()]+)\)/gu)].map(m=>m[1]);
   if(parts.every(eligible)){meaning=end[1];notes=parts;}
 }
 const app=/^(\p{Lu}[^,;]*?),\s+([\p{Ll}«].*)$/u.exec(meaning);
 if(app&&alternative[ns]&&!alternative[ns].has(id)&&!app[1].includes('(') &&
    !app[2].startsWith('o ')&&!app[2].includes('(')){
   meaning=app[1];notes.unshift(app[2]);
 }
 const descriptor=/^([^,;()]+), ((?:habitantes? de (?:la )?\p{Lu}|pueblo |miembro de un pueblo |ciudad de |río de ).*)$/u.exec(meaning);
 if(descriptor&&key!=='grc:64343'&&!descriptor[2].includes('(')){
   meaning=descriptor[1];notes.unshift(descriptor[2]);
 }else if(ns==='rev'&&descriptive.has(id)){
   const comma=brief.indexOf(', ');
   if(comma<1)throw Error(key);
   meaning=brief.slice(0,comma);notes=[brief.slice(comma+2)];
 }
 const first=full.replace(/^(?:prep\.?\s*)?\+\s*(?:Abl|Ac|Gen|Dat)\.?\s*:\s*/iu,'').replace(/^= [^:;]+:\s*/u,'');
 if(brief&&first.startsWith(brief)&&!brief.includes('(')){
   const tail=first.slice(brief.length).match(/^\s*,?\s*\(([^()]+)\)(?=\s*(?:$|[.;,]))/u);
   if(tail&&eligible(tail[1]))notes.push(tail[1]);
 }
 // Double appositions: distinguish alternative names from epithets and patronymics.
 if(ns==='grc'&&'17 467 1861 1968 2122 2206 2263 2893 3061 3543 3937 3988 4320 4425 4494 5896 5962 6058 6381 8907'.split(' ').includes(id)){
   const [,base,alias,rest]=/^([^,(]+?)(?: \(([^)]+)\))?, (.+)$/u.exec(brief);
   meaning=base;notes=[alias,rest].filter(Boolean);
 }
 if(key==='grc:41805'){meaning='Equedemia';notes=['= Academia, por Équemo, rey de Arcadia'];}
 if(key==='la:1241'){meaning='de Ameria';notes=['ciudad de Umbría'];}
 if(key==='la:15874'){meaning='pátera';notes=[brief.split('(')[1]];}
 if(ns.endsWith('-teacher'))meaning=meaning.replace(/’$/u,'');
 // A case requirement can precede the gloss, follow it, or accompany a preposition.
 const prefix=meaning.match(/^(?:prep\.\s*)?(\+\s*(?:gen|dat|ac|abl|inf|subj|ind)\.)\s*:\s*(.+)$/iu);
 if(prefix){meaning=prefix[2];notes.unshift(prefix[1]);}
 const governed=meaning.match(/^(.+?)(?:,?\s+)(\+\s*(?:[\p{Script=Greek}]+\s+\+\s*)?(?:gen|dat|ac|abl|inf|subj|ind|doble ac)\b[^():;]*)$/iu);
 if(governed){meaning=governed[1];notes.unshift(governed[2].replace(/\b(gen|dat|ac|abl|inf)$/iu,'$1.'));}
 const latinPrefix=ns==='la'&&full.match(/^(?:prep\.?\s*)?\+\s*(Abl|Ac|Gen|Dat)\.?\s*:\s*/iu);
 if(latinPrefix&&full.slice(latinPrefix[0].length).startsWith(brief))notes.unshift('+ '+latinPrefix[1].toLowerCase()+'.');
 // Retain the position of an internal complement when the sense changes.
 if(ns==='grc'&&meaning.includes('+')){
   meaning=meaning.replace(/\s*\(([^()]*\+[^()]*)\)/gu,(segment,reg,offset,original)=>{
     const later=original.slice(offset+segment.length).startsWith(',');
     notes.push((later?'primera acepción: ':'')+reg);
     return '';
   }).trim();
 }
 if(ns==='grc'){
   // An initial dialect or stylistic label governs the whole short sense.
   const before=/^\(([^()]+)\)\s+(.+)$/u.exec(meaning);
   if(before&&register.test(before[1])){meaning=before[2];notes.push(before[1]);}
   const after=/^(.+?)\s+\(([^()]+)\)$/u.exec(meaning);
   if(after&&register.test(after[2])){meaning=after[1];notes.push(after[2]);}
 }
 const override=exceptions[key];
 if(override)[meaning,...notes]=override;
 if((ns.endsWith('-teacher')||ns==='course')&&head.normalize('NFC')==='μετέχω'){meaning='participar en';notes=['+ gen.'];}
 if(ns==='la'&&notes.length)native.set(id,{brief,meaning,notes});
 if(ns==='rev'&&!notes.length){
   const prior=native.get(id);
   if(prior&&(prior.brief===brief||['25155','35756','19824'].includes(id))){
     notes=prior.notes;
     if(prior.brief===brief)meaning=prior.meaning;
   }
 }
 if(notes.length&&meaning.trim()){
   rows.push([key,brief,meaning.trim(),[...new Set(notes)].join('; ')]);c.notes++;
 }
 if(meaning.includes('+'))throw Error('Régimen sin separar: '+key+' '+meaning);
 // Preserve government in the complete source, including secondary meanings.
 // Split only at top-level semicolons. Offsets are UTF-16 indices in full.
 if(full.includes('+')){
   const segments=[];
   let depth=0,start=0;
   for(let i=0;i<=full.length;i++){
     if(full[i]==='(')depth++;
     if(full[i]===')')depth=Math.max(0,depth-1);
     if(i!==full.length&&(full[i]!==';'||depth))continue;
     const sense=full.slice(start,i);
     if(sense.includes('+')){
       const markers=[...sense.matchAll(/\+\s*(?:[\p{L}\p{M}]+\.?|\d+)/gu)].map(m=>[start+m.index,m[0]]);
       segments.push({start,end:i,sense,markers});
     }
     start=i+1;
   }
   government.push([key,head,segments]);
 }
 const other=parens.filter(m=>!notes.includes(m[1])).map(m=>[m.index,m[1]]);
 if(other.length){scoped.push([key,head,other]);c.internal++;}
 if((ns==='la'&&reviews[id])||(name&&/, [\p{Ll}«]/u.test(brief)&&!notes.length&&!alternative[ns]?.has(id))||
    /[()]/u.test(full.replace(/\([^()]*\)/gu,''))){
   if(ns!=='la'||!reviews[id])throw Error('Revisar '+key+' '+full);
   pending.push([key,head,brief,full,reviews[id]]);c.check++;
 }
}
for(const [,key,text] of source('recovery').matchAll(/\['(\d+:[^']+)','([^']+)'\]/gu))add('correction',key,key,text);
const api=await collatinusEngine('vendor/collatinus',{adapter:'collatinus-gloss.js'});
const latin=await api.call('glossCatalogue'),greek=index('grc-lector').dict;
for(const r of latin)add('la',r.sourceId,r.head,r.short,r.resolved.text);
for(const [id,[head,brief,full]] of Object.entries(greek))add('grc',id,head,brief,full);
for(const [,id,head,meaning] of source('revised-latin').matchAll(/^(\d+)\|([^|\n]+)\|(.+)$/gmu))add('rev',id,head,meaning);
for(const [,head,meaning] of source('school-course').matchAll(/^\s*\['([^']+)','([^']+)',\['/gmu))add('course',head,head,meaning);
for(const line of source('corpus-lexicon').split('\n')){
 const [id,,lemma,meaning,,second]=line.split('|');
 if(/^\d+$/.test(id))add('corpus',id,lemma,meaning);
 else if(second){add('split',id,id,lemma);add('split',meaning,meaning,second);}
}
for(const lang of ['la','grc']){
 for(const [head,[text]] of Object.entries(index(lang+'-apoyo').gloss))add(lang+'-support',head,head,text);
 for(const [i,{entry,meaning}] of index('teacher-general').languages[lang].entries())add(lang+'-teacher',i,entry,meaning);
}
for(const [,form,lemma,text] of source('recovery').matchAll(/\['([^']+)','([^']+)','([^']+)'\]/gu))add('extra',form,lemma,text);
for(const [,id,head,text] of source('vocabulary').matchAll(/(?:addLatinForms\(|\['(?:la|grc)',)'(\d+)','([^']+)','([^']+)'/gu))add('forms',id,head,text);
function save(file,text){
 if(process.argv.includes('--check')){if(read(file,'utf8')!==text)throw Error('Desactualizado: '+file);}
 else write(file,text);
}
if(new Set(rows.map(r=>r[0])).size!==rows.length)throw Error('Identidad repetida');
save('school-note-data.mjs','// Generated by scripts/audit-school-notes.mjs. Source identity, original, translation, note.\nexport default new Map([\n'+rows.map(([key,...r])=>JSON.stringify([key,r])).join(',\n')+'\n]);\n');
for(const [file,list] of [['scoped',scoped],['review',pending],['regimen',government]])save('docs/glosas-'+file+'.jsonl',list.map(r=>JSON.stringify(r)).join('\n')+'\n');
save('docs/glosas-censo.json',JSON.stringify(stats,null,2)+'\n');
console.table(stats);

// Exercise the same resolution path as the vocabulary worker. A revised
// translation can supersede an inherited one while retaining the same ID.
if(process.argv.includes('--check')){
 const {resolveVocabulary}=await import('../vocabulary.mjs');
 const {default:catalog}=await import('../school-note-data.mjs');
 const source=new Map(latin.map(r=>[r.sourceId,r]));
 let checked=0;
 for(const [key,record] of catalog){
   const [language,id]=key.split(':');
   if(language!=='la'&&language!=='grc')continue;
   const gloss=language==='la'?source.get(id):undefined;
   const lemma=gloss?.head??greek[id][0];
   const candidate={lemma,gloss,sourceId:id,exact:true,source:gloss?'Collatinus':'Eulexis'};
   const [hit]=resolveVocabulary({language,input:lemma,candidates:[candidate]},{'grc-lector':{dict:greek}});
   const expected=hit?.credit==='Lexicon · revisión léxica'?catalog.get('rev:'+id):record;
   if(!expected||hit?.meaning!==expected[1]||hit?.note!==expected[2])throw Error('Divergencia en '+key);
   checked++;
 }
 console.log('Fichas contrastadas con el motor',checked);
}
