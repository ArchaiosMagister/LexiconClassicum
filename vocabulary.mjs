import {spanishSenses} from './spanish-senses.mjs';
import {corpusEntry,splitEditorial} from './corpus-lexicon.mjs';
import {revisedLatin,schoolGlossParts} from './revised-latin.mjs';
import {parseMorphology} from './lexicon-contract.mjs';
import {paradigmFile} from './reference-assets.mjs';
import {romanValue,supplemental,schoolGloss} from './recovery.mjs';
import {fold} from './core.mjs';
import {foldGreekSearch} from './greek-query.mjs';
const get=(table,key)=>table&&Object.hasOwn(table,key)?table[key]:undefined;
const greekKey=value=>value.normalize('NFD').replace(/\u0300/gu,'\u0301').normalize('NFC').replaceAll('ϐ','β');
const latinKey=value=>value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replaceAll('æ','ae').replaceAll('œ','oe').replaceAll('j','i');
const key=(language,text)=>language==='la'?fold(text):greekKey(text);
const unique=values=>[...new Set(values.filter(Boolean))];

export function usableGloss(text){
  return typeof text==='string'&&/\p{L}/u.test(text)&&
    !/^(?:adj|adv|pron|conj|prep|part|ind[eé]cl|[mfn]|(?:\+\s*)?(?:ind|gen|abl|acc|dat|inf|ac|subj))\.?$/iu.test(text.trim())&&
    !/^(?:v[ée]ase|cf\.|=)\s*$/iu.test(text.trim());
}
export function collatinusMeaning(gloss,{editorial=true}={}){
  if(!gloss)return '';
  const {language,languageCode,text}=gloss.resolved??{};
  if(language!=='es'&&languageCode!=='ia')return '';
  // Some abbreviations (e.g. +Gen) are rejected as standalone glosses.
  // The identity-bound catalogue supplies the translation in those cases.
  if(editorial&&schoolGlossParts(gloss.short,'la:'+gloss.sourceId).note)return gloss.short;
  const direct=short(gloss.short);
  if(editorial&&['481','5296','20834'].includes(String(gloss.sourceId))&&direct.endsWith(')')&&!direct.includes('('))
    return direct.slice(0,-1).replace(/[, .]+$/u,'');
  // Spanish loans and names can equal the headword (arena, poeta, Sicilia).
  // For initials, retain the expanded explanation instead of the letter alone.
  if(direct&&direct.length>1&&!/^(?:cf\.|v\.|véase|part\. de)\s/iu.test(direct))return direct;
  if(!text)return '';
  const cleaned=text.replace(/^\s*(?:I\.\s*)?1[.)]\s*/u,'')
    .replace(/^(?:\+\s*\p{L}+|adj|adv|pron|conj|prep)\.?\s*:\s*/iu,'')
    .replace(/\s+(?:II\.|\d+[.)])\s+/gu,', ').trim();
  return short(cleaned).length>1?short(cleaned):'';
}
function short(text){
  if(!usableGloss(text))return '';
  return text.replace(/\s*\([^)]*$/u,'').replace(/[,;:]\s*$/u,'').trim();
}
function add(map,k,v){
  if(!map.has(k))map.set(k,[]);
  map.get(k).push(v);
}
export function indexVocabulary(name,data){
  if(name.endsWith('-logeion')){
    const language=name.split('-')[0],index=new Map();
    for(const line of data.split(/\r?\n/u)){
      const [head,text]=line.split('\t');
      if(!head||!usableGloss(text))continue;
      add(index,key(language,head.replace(/\d+$/u,'')),{head,text:text.trim()});
    }
    return index;
  }
  if(name==='teacher-general'){
    const maps={la:new Map(),grc:new Map()};
    for(const [language,rows] of Object.entries(data.languages)){
      for(const [ordinal,row] of rows.entries()){
        const lemma=row.entry.split(/[,()]|\s+\+/u)[0].trim();
        if(/^[\p{L}\p{M}]+$/u.test(lemma))add(maps[language],key(language,lemma),{...row,ordinal});
      }
    }
    return maps;
  }
  if(name==='collatinus-school-glosses'){
    const map=new Map();
    for(const [identity,id,brief,,text] of data.rows){
      const [,model,head]=JSON.parse(identity);
      const meaning=collatinusMeaning({sourceId:id,short:brief,head,resolved:{language:'es',text}});
      add(map,fold(head),{head,model,id,meaning});
    }
    return map;
  }
  if(name==='grc-lector'){
    data.folded=new Map();
    for(const h of Object.keys(data.byHead))add(data.folded,foldGreekSearch(h),h);
  }
  if(name==='grc-apoyo'||name==='grc-gorman'||name==='grc-glaux'){
    const folded=new Map();
    for(const [form,v] of Object.entries(data.forms)){
      const k=foldGreekSearch(form);
      if(!folded.has(k))folded.set(k,v);
      else if(folded.get(k)?.[0]!==v[0])folded.set(k,null);
    }
    data.relaxed=folded;
  }
  return data;
}

const sources={
  apoyo:'Universal Dependencies',glaux:'GLAUx',gorman:'Gorman',unimorph:'UniMorph',morpheus:'Morpheus · forma generada'
};
export function recoverForm(language,input,indices){
  const k=language==='la'?latinKey(input):greekKey(input).toLowerCase();
  const keys=language==='la'?unique([k,fold(k),k.replaceAll('u','v')]):[k];
  const found=[];
  for(const [suffix,source] of Object.entries(sources)){
    const index=indices[language+'-'+suffix];
    if(!index)continue;
    let hit=keys.map(f=>get(index.forms,f)).find(Boolean);
    if(!hit&&language==='grc'&&k.length>=4&&!/\p{M}/u.test(k.normalize('NFD')))
      hit=index.relaxed?.get(foldGreekSearch(k));
    if(!hit)continue;
    const [lemma,pos]=suffix==='morpheus'?[get(index.heads,hit),'v']:hit;
    if(lemma&&!found.some(r=>r.lemma===lemma))found.push({lemma,pos,source});
  }
  return found;
}

export function reverseLatin(input,table){
  const form=fold(input);
  if(!table||!/^[a-z]+$/u.test(form))return [];
  const bucket=get(table.buckets,form.slice(0,3));
  if(!bucket)return [];
  const needle='\n'+form+'\t',offset=bucket.indexOf(needle);
  if(offset<0)return [];
  const start=offset+needle.length,results=new Map();
  for(const item of new Set(bucket.slice(start,bucket.indexOf('\n',start)).split(','))){
    const [id,tag]=item.split(':');
    if(!results.has(id)){
      const [lemma,pos,model,rawGrammar,citation,original,flag]=table.heads[id];
      const revised=schoolGloss(id,lemma)||flag&&revisedLatin(id,lemma),meaning=revised||schoolMeaning(original),provisional=flag&&!revised;
      results.set(id,{lexicalId:id,lemma,pos,meaning,provisional:!!meaning&&provisional,generated:true,
        source:'Collatinus · paradigma de respaldo',credit:revised?'Lexicon · revisión léxica':meaning&&provisional?'Glosa sin revisar (ia)':'',
        info:{model,rawGrammar,citation},readings:[]});
    }
    results.get(id).readings.push(parseMorphology(table.tags[tag]));
  }
  return [...results.values()];
}

function readerRows(reader,lemma,id,relaxed=false){
  if(!reader||!lemma)return [];
  const h=greekKey(lemma);
  if(id!=null){
    const row=get(reader.dict,id);
    return row&&greekKey(row[0])===h?[[String(id),row]]:[];
  }
  const heads=get(reader.byHead,h)?[h]:relaxed?reader.folded.get(foldGreekSearch(h))??[]:[];
  return heads.flatMap(head=>(get(reader.byHead,head)??[]).map(i=>[String(i),reader.dict[i]]));
}

// Reviewed classical forms. Keep breathings and capitals on personal names.
// Never infer a name from a bare ending or displace a native reading.
const classical=new Map();
function addForm(language,form,lemma,meaning,pos,...readings){
 const k=language==='la'?form:greekKey(form);
 classical.set(language+':'+k,{lemma,meaning,pos,source:'Lexicon · suplemento clásico',readings});
}
for(const [lemma,meaning] of [['Ἀλκμαιωνίδης','alcmeónida'],['Εὐρυπωντίδης','euripóntida']]){
 const stem=lemma.slice(0,-2);
 for(const [suffix,cas,num] of [['ης','nominativo','singular'],['ου','genitivo','singular'],['ῃ','dativo','singular'],['ην','acusativo','singular'],['αι','nominativo','plural'],['ας','acusativo','plural']]){
  addForm('grc',stem+suffix,lemma,meaning,'n',cas+' masculino '+num);
 }
}
for(const [word,lemma,meaning,cas] of [
 ['Εὐρυπῶν','Εὐρυπῶν','Euriponte','nominativo'],
 ['Σολεύς','Σολεύς','natural de Solos','nominativo'],
 ['Φιλήβῳ','Φίληβος','Filebo','dativo'],
 ['Θέωλον','Θέωλος','Teoro (pronunciación de Alcibíades)','acusativo']
])addForm('grc',word,lemma,meaning,'n',cas+' masculino singular');
addForm('grc','Ῥόδιος','Ῥόδιος','rodio, de Rodas','a','nominativo masculino singular');
addForm('grc','συνδιαθεῖναι','συνδιατίθημι','disponer conjuntamente','v','infinitivo de aoristo activo');
addForm('grc','ἐπετρόπευον','ἐπιτροπεύω','ejercer la tutela','v','imperfecto de indicativo activo, 1ª pers. singular','imperfecto de indicativo activo, 3ª pers. plural');
addForm('grc','ἠμπίσχοντο','ἀμπίσχω','vestir, envolver','v','imperfecto de indicativo medio pasivo, 3ª pers. plural');
addForm('grc','συνεγκλειομένων','συνεγκλείω','encerrar juntos','v','participio de presente medio pasivo, genitivo masculino femenino neutro plural');
addForm('grc','κοινογαμίων','κοινογαμία','comunidad de esposas','n','genitivo femenino plural');
for(const [word,cas] of [['Giton','nominativo'],['Gitona','acusativo'],['Gitonis','genitivo'],['Gitoni','dativo'],['Gitone','ablativo']]){
 addForm('la',word,'Giton','Gitón','n',cas+' masculino singular');
}

export function resolveVocabulary({language,input,candidates=[]},indices){
  const split=language==='grc'&&splitEditorial(input);
  if(split)return split.map(row=>({...row}));
  const latin=language==='la',main=indices[language+'-apoyo'],teacher=indices['teacher-general']?.[language];
  const reader=indices['grc-lector'],rows=[];
  function append(lemma,source,{candidate,index,pos,generated=false,relaxed=false}={}){
    if(!lemma)return;
    const k=key(language,lemma),id=candidate?.sourceId;
    const teaching=teacher?.get(k)??[];
    const school=teaching.length===1?teaching[0]:null;
    const support=get(main?.gloss,lemma)?.[0];
    const native=candidate?.gloss;
    const gloss=schoolMeaning(collatinusMeaning(native));
    const base={index,lemma,source,pos:pos||candidate?.posRaw,generated};
    function record(extra={}){
      let {meaning,credit}=extra;
      meaning=schoolMeaning(meaning);
      if(!meaning&&short(support)){meaning=short(support);credit='Repertorio de apoyo';}
      if(!meaning&&short(school?.meaning)){meaning=short(school.meaning);credit='Vocabulario docente · por lema';extra.teacherOrdinal=school.ordinal;}
      if(index==null&&!meaning&&!pos&&!extra.lexicalId)return;
      rows.push({...base,school:school?.entry,...extra,meaning:meaning||'',credit});
    }
    if(latin){
      if(candidate){
        const provisional=Boolean(gloss)&&native?.resolved?.languageCode==='ia';
        const revised=schoolGloss(id,lemma)||provisional&&revisedLatin(id,lemma);
        if(revised)return record({meaning:revised,credit:'Lexicon · revisión léxica'});
        const number=!id&&romanValue(input);
        if(number)return record({meaning:'Número romano · '+number,credit:'Numeración romana'});
        return record({meaning:gloss,provisional,credit:provisional?'Glosa sin revisar (ia)':'Collatinus'});
      }
      const matches=indices['collatinus-school-glosses']?.get(k)??[];
      if(matches.length){
        for(const row of matches)record({lemma:row.head,lexicalId:row.id,meaning:row.meaning,credit:'Collatinus · por lema'});
      }else record();
    }else{
      const matches=readerRows(reader,lemma,id,relaxed);
      if(!matches.length)return record({forms:get(indices['grc-citations'],id)});
      for(const [lexicalId,[head,brief,full,,ending,category]] of matches){
        const genitive=get(main?.gens,lexicalId)??get(main?.byLemma,head)??get(main?.uniGen,head)??ending;
        record({lemma:head,lexicalId,meaning:schoolGlossParts(brief,'grc:'+lexicalId).note?brief:short(brief)||short(full),detail:full,credit:'Lector Griego',
          genitive,pos:category||pos,forms:get(indices['grc-citations'],lexicalId)});
      }
    }
  }
  candidates.forEach((candidate,index)=>{
    if(candidate.lemma)append(candidate.lemma,candidate.source,{candidate,index});
    else for(const hit of candidate.dictionaryMatches??[])append(hit.head,'Compuesto · '+hit.source,{index});
  });
  if(latin&&!candidates.length){
    rows.push(...reverseLatin(input,indices[paradigmFile(input)]));
  }
  if(!rows.some(r=>r.meaning&&candidates[r.index]?.exact!==false)){
    for(const hit of recoverForm(language,input,indices)){
      if(!rows.some(r=>r.meaning&&key(language,r.lemma)===key(language,hit.lemma)))
        append(hit.lemma,hit.source,{pos:hit.pos,generated:hit.source===sources.morpheus});
    }
    if(!rows.some(r=>r.meaning))rows.push(...supplemental(language,input));
    if(!rows.some(r=>r.meaning))append(input,'Consulta por lema',{relaxed:true});
  }
  if(!rows.some(r=>r.meaning)){
    const form=schoolPerfects.get(language+':'+(latin?fold(input):foldGreekSearch(input)));
    if(form){
      const [schoolId,lemma,meaning,person,number]=form;
      rows.unshift({schoolId,lemma,meaning,pos:'v',source:'Lexicon · perfecto escolar',
        readings:[parseMorphology('perfecto de indicativo activo, '+person+'ª pers. '+number)]});
    }
  }
  if(latin&&!rows.some(r=>r.meaning)){
    const fallback=latinSchoolForms.get(fold(input));
    if(fallback)rows.unshift({...fallback,readings:fallback.readings.map(raw=>parseMorphology(raw))});
  }
  if(!rows.some(r=>r.readings?.length||candidates[r.index]?.readings?.length)){
    const entry=classical.get(language+':'+(latin?input:greekKey(input)));
    if(entry){
      const same=rows.find(r=>r.lemma===entry.lemma&&r.index==null);
      const detail={...entry,readings:entry.readings.map(s=>parseMorphology(s))};
      if(same)Object.assign(same,detail);
      else rows.unshift(detail);
    }
  }
  const supplement=corpusEntry(language,input);
  if(supplement&&(supplement.alternative||!rows.some(r=>r.meaning)||supplement.source==='Numeración griega')){
    const same=rows.find(r=>key(language,r.lemma)===key(language,supplement.lemma)&&!r.meaning);
    if(same)Object.assign(same,{meaning:supplement.meaning,credit:supplement.source,schoolId:supplement.schoolId});
    else if(!rows.some(r=>r.lemma===supplement.lemma&&r.meaning)){
      if(supplement.alternative&&/^[a-z]/u.test(input))rows.push({...supplement});
      else rows.unshift({...supplement});
    }
  }
  if(latin&&!candidates.length&&!rows.some(r=>r.meaning)){
    // Test the whole form first. A suffix alone never establishes a lemma.
    const match=/^([a-z]{4,}?)(que|ve|ne)$/iu.exec(input);
    if(match){
      const [,base,ending]=match,clitic=ending.toLowerCase();
      const senses={que:'y',ve:'o',ne:'partícula interrogativa'};
      const extra=corpusEntry('la',base);
      const hits=reverseLatin(base,indices[paradigmFile(base)]).filter(r=>r.meaning);
      if(!hits.length&&extra&&!extra.alternative&&extra.source==='Léxico de los textos'&&!extra.lemma.includes('+'))hits.push(extra);
      for(const hit of hits)rows.push({...hit,source:hit.source+' · posible enclítica -'+clitic,
        meaning:hit.meaning+' (con -'+clitic+', '+senses[clitic]+')',
        readings:hit.readings?.map(r=>({...r,enclitic:clitic}))});
    }
  }
  if(!rows.some(r=>r.meaning)){
    const index=indices[language+'-logeion'];
    for(const lemma of unique([input,...rows.map(r=>r.lemma)])){
      for(const {head,text} of index?.get(key(language,lemma))??[]){
        rows.push({lemma:head,source:'Logeion · Perseus',meaning:text,meaningLanguage:'en'});
      }
    }
  }
  if(!latin){
    const detail=attested.get(greekKey(input));
    if(detail)for(const row of rows){
      if(greekKey(row.lemma)===detail[0]&&!row.readings?.length&&!candidates[row.index]?.readings?.length){
        row.readings=detail.slice(1).map(raw=>parseMorphology(raw));
        row.pos||='v';
      }
    }
  }
  // Keep distinct lexical identities, but don't repeat an empty backup when
  // a second source has supplied a definition for the same recovered lemma.
  return rows.filter(r=>r.index!=null||r.lexicalId||r.meaning||
    !rows.some(s=>s.meaning&&key(language,s.lemma)===key(language,r.lemma)))
    .sort((a,b)=>Number(!!b.meaning)-Number(!!a.meaning))
    .map(row=>{
      if(!row.meaning||row.meaningLanguage==='en')return row;
      const id=row.lexicalId??candidates[row.index]?.sourceId;
      const curated=row.schoolId==null&&row.teacherOrdinal==null&&spanishSenses(language,id,row.lemma);
      if(curated)return {...row,meaning:curated.meaning,senses:curated.senses,
        detail:row.detail||row.meaning,credit:'Lexicon · acepciones en español',provisional:false};
      const ref=row.schoolId!=null?'corpus:'+row.schoolId:
        row.teacherOrdinal!=null?language+'-teacher:'+row.teacherOrdinal:
        row.credit==='Lexicon · revisión léxica'?'rev:'+id:
        row.credit==='Repertorio de apoyo'?language+'-support:'+row.lemma:language+':'+id;
      const parts=schoolGlossParts(row.meaning,ref);
      return parts.note?{...row,...parts}:row;
    });
}

const schoolPerfects=new Map();
for(const [language,schoolId,lemma,meaning,stem] of [
 ['la','501','explico','desplegar, desarrollar, explicar','explicav'],
 ['grc','502','φυλάσσω','vigilar, guardar, proteger','πεφυλαχ'],
 ['grc','503','παιδεύω','educar, instruir','πεπαιδευκ']
]){
  const endings=language==='la'?['i','isti','it','imus','istis','erunt']:['α','ας','ε','αμεν','ατε','ασι'];
  endings.forEach((ending,i)=>{
    const row=[schoolId,lemma,meaning,1+i%3,i<3?'singular':'plural'];
    const k=language+':'+(language==='la'?fold(stem+ending):foldGreekSearch(stem+ending));
    schoolPerfects.set(k,row);
    if(language==='grc'&&i%3===2)schoolPerfects.set(k+'ν',row);
  });
}

export const schoolMeaning=value=>/^(?:tr|intr)\.?$/iu.test(value?.trim())?'':value;

const imperfect=['imperfecto de indicativo activo, 1ª pers. singular','imperfecto de indicativo activo, 3ª pers. plural'];
const attested=new Map([
 ['ἐλελύκεσαν',['λύω','pluscuamperfecto de indicativo activo, 3ª pers. plural']],
 ['κατασχεθείς',['κατέχω','participio de aoristo pasivo, nominativo masculino singular']],
 ['ἀπώξυνε',['ἀποξύνω','aoristo de indicativo activo, 3ª pers. singular','imperfecto de indicativo activo, 3ª pers. singular']],
 ['ἐκπεφεύγοι',['ἐκφεύγω','perfecto de optativo activo, 3ª pers. singular']],
 ['ἐβίβρωσκον',['βιβρώσκω',...imperfect]],
 ['διῃτώμην',['διαιτάω','imperfecto de indicativo medio-pasivo, 1ª pers. singular']],
 ['ἐκάθευδον',['καθεύδω',...imperfect]],
 ['ἠντεβόλει',['ἀντιβολέω','imperfecto de indicativo activo, 3ª pers. singular']],
 ['ἤμπισχεν',['ἀμπίσχω','imperfecto de indicativo activo, 3ª pers. singular']]
]);

// Unmarked vowel length leaves several finite forms ambiguous.
const latinSchoolForms=new Map();
function addLatinForms(schoolId,lemma,meaning,forms){
  for(const [word,readings] of Object.entries(forms)){
    latinSchoolForms.set(fold(word),{schoolId,lemma,meaning,pos:'v',readings,
      source:'Lexicon · formas verbales latinas'});
  }
}
const third=(tense,plural=false)=>tense+', 3ª pers. '+(plural?'plural':'singular');
const infinitive='infinitivo de presente activo';
const imperfectIndicative='imperfecto de indicativo activo';
const perfectPlural=third('perfecto de indicativo activo',true);
addLatinForms('900001','contemno','despreciar, desdeñar',{
  contemnebat:[third(imperfectIndicative)],
  contemnit:[third('presente de indicativo activo')],
  contemnuntur:[third('presente de indicativo pasivo',true)],
  contempsit:[third('perfecto de indicativo activo')],
  contemnant:[third('presente de subjuntivo activo',true)],
  contemnens:['nominativo','vocativo','acusativo neutro'].map(c=>'participio de presente activo, '+c+' singular'),
  contemnere:[infinitive,'presente de indicativo pasivo, 2ª pers. singular',
    'futuro de indicativo pasivo, 2ª pers. singular','presente de imperativo pasivo, 2ª pers. singular'],
  contempserunt:[perfectPlural],
  contempsissent:[third('pluscuamperfecto de subjuntivo activo',true)],
  contemnerent:[third('imperfecto de subjuntivo activo',true)],
  contempserint:[third('futuro perfecto de indicativo activo',true),third('perfecto de subjuntivo activo',true)]
});
addLatinForms('900002','effugio','escapar, evitar, huir de',{
  effugere:[infinitive,perfectPlural],
  effugerit:[third('futuro perfecto de indicativo activo'),third('perfecto de subjuntivo activo')],
  effugiebat:[third(imperfectIndicative)],
  effugit:[third('presente de indicativo activo'),third('perfecto de indicativo activo')],
  effugerent:[third('imperfecto de subjuntivo activo',true)],
  effugiebant:[third(imperfectIndicative,true)]
});

// Construct once in the vocabulary worker. Keep all homographs for comparison.
export function compareIndex(language,index){
 const collator=new Intl.Collator(language==='la'?'la':'el',{sensitivity:'variant'});
 const compare=collator.compare;
 const keys=[...index.keys()].sort(compare);
 const label=k=>index.get(k)[0].head.replace(/\d+$/u,'');
 return head=>{
  const k=key(language,head);
  let lo=0,hi=keys.length;
  while(lo<hi){
   const mid=(lo+hi)>>1;
   if(compare(keys[mid],k)<0)lo=mid+1;
   else hi=mid;
  }
  const next=lo+Number(keys[lo]===k);
  return {definitions:index.get(k)??[],before:keys.slice(Math.max(0,lo-3),lo).map(label),
   after:keys.slice(next,next+3).map(label)};
 };
}
