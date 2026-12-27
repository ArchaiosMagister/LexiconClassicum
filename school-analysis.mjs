import {readingVarieties} from './lexicon-greek-tags.mjs';
import {fold} from './core.mjs';
import {foldGreekSearch} from './greek-query.mjs';

const labels={
  nominative:'nominativo',genitive:'genitivo',dative:'dativo',accusative:'acusativo',ablative:'ablativo',vocative:'vocativo',locative:'locativo',
  masculine:'masculino',feminine:'femenino',neuter:'neutro',singular:'singular',plural:'plural',dual:'dual',
  positive:'positivo',comparative:'comparativo',superlative:'superlativo',
  indicative:'indicativo',subjunctive:'subjuntivo',optative:'optativo',imperative:'imperativo',
  infinitive:'infinitivo',participle:'participio',gerund:'gerundio',gerundive:'gerundivo',supine:'supino',
  active:'activa',passive:'pasiva',middle:'media','medio-passive':'medio-pasiva',deponent:'deponente',
  present:'presente',future:'futuro',imperfect:'imperfecto',perfect:'perfecto',pluperfect:'pluscuamperfecto',
  'future-perfect':'futuro perfecto',aorist:'aoristo',
  conjunction:'conjunción',adverb:'adverbio',preposition:'preposición',particle:'partícula',interjection:'interjección',numeral:'numeral'
};
export const names={n:'sustantivo',a:'adjetivo',p:'pronombre',v:'verbo',d:'adverbio',c:'conjunción',r:'preposición',i:'interjección',g:'partícula',m:'numeral'};
const genders={m:'masculino',f:'femenino',n:'neutro'};
const pronouns={
  personal:'ego tu nos uos ἐγώ σύ ἡμεῖς ὑμεῖς',
  reflexivo:'se sui ἐμαυτοῦ σεαυτοῦ ἑαυτοῦ',
  relativo:'qui ὅς ὅστις',
  interrogativo:'quis uter τίς',
  indefinido:'aliquis quidam quisque nemo nullus τις',
  demostrativo:'hic iste ille οὗτος ὅδε ἐκεῖνος',
  anafórico:'is αὐτός',enfático:'ipse',identificativo:'idem',
  posesivo:'meus tuus suus noster uester ἐμός σός ἡμέτερος ὑμέτερος'
};
const greekEntries={
  'ἄλγος':'ἄλγος, ἄλγους',
  'νεανίης':'νεανίας, νεανίου','τιμάω':'τιμάω, τιμήσω, ἐτίμησα, τετίμηκα, τετίμημαι, ἐτιμήθην',
  'ὁ':'ὁ, ἡ, τό','ὅς':'ὅς, ἥ, ὅ','ὅδε':'ὅδε, ἥδε, τόδε','οὗτος':'οὗτος, αὕτη, τοῦτο',
  'ἐκεῖνος':'ἐκεῖνος, ἐκείνη, ἐκεῖνο','αὐτός':'αὐτός, αὐτή, αὐτό','τίς':'τίς, τί','τις':'τις, τι',
  'ὅστις':'ὅστις, ἥτις, ὅ τι','ἀγαθός':'ἀγαθός, ἀγαθή, ἀγαθόν','καλός':'καλός, καλή, καλόν',
  'μέγας':'μέγας, μεγάλη, μέγα','πᾶς':'πᾶς, πᾶσα, πᾶν','πολύς':'πολύς, πολλή, πολύ',
  'ἀνήρ':'ἀνήρ, ἀνδρός','γυνή':'γυνή, γυναικός','παῖς':'παῖς, παιδός','πόλις':'πόλις, πόλεως',
  'ἄνθρωπος':'ἄνθρωπος, ἀνθρώπου','Ζεύς':'Ζεύς, Διός','εἰμί':'εἰμί, ἔσομαι'
};
const unique=items=>[...new Set(items.filter(Boolean))];
export function greekEntry(row,kind){
  const h=row.lemma.normalize('NFC'),forms=row.forms??{};
  if(Object.hasOwn(greekEntries,h))return greekEntries[h];
  if(['verbo','participio','infinitivo'].includes(kind)){
    const parts=[h,...[1,2,3,4,5].map(i=>(forms[i]??forms[i+'m'])?.join(' / ')||'—')];
    while(parts.at(-1)==='—')parts.pop();
    return parts.join(', ');
  }
  const clean=values=>unique((values??[]).filter(s=>foldGreekSearch(s)[0]===foldGreekSearch(h)[0]));
  if(kind==='sustantivo'){
    const genitive=row.genitive?.split(':')[0];
    const gen=genitive&&!/^[–-]/u.test(genitive)?genitive:clean(forms.g).join(' / ')||genitive;
    if(gen)return h+', '+gen;
  }
  if(kind==='adjetivo'||kind==='pronombre'){
    const nom=unique([h,...clean(forms.f),...clean(forms.n)]);
    if(nom.length>1)return nom.join(', ');
  }
  return row.school?.replace(/\s*\([^()]*\.\)$/u,'')??h;
}
function declension(language,entry,info){
  if(language==='la'){
    const hint=(info?.rawGrammar??'').split(',')[0].trim();
    if(info?.citation?.category==='third'||/is$/u.test(hint))return '3.ª';
    if(/(?:ae|arum)$/u.test(hint))return '1.ª';
    if(/ei$/u.test(hint)&&/es$/u.test(info?.citation?.entry?.split(',')[0]??''))return '5.ª';
    if(/(?:i|orum)$/u.test(hint))return '2.ª';
    if(/(?:us|uum)$/u.test(hint))return '4.ª';
  }else{
    const gen=foldGreekSearch(entry.split(',')[1]??'').split(/[ (]/u)[0];
    const head=foldGreekSearch(entry.split(',')[0]);
    if(/(?:ασ|ησ)$/u.test(gen)&&/[αη]$/u.test(head))return '1.ª';
    if(/ου$/u.test(gen))return /[αη]σ$/u.test(head)?'1.ª':'2.ª';
    if(/(?:οσ|εωσ|ωσ|υσ)$/u.test(gen))return '3.ª';
  }
  return '';
}
// Prefer the engine's model and the actual genitive to the syllable count.
// The school convention flags false parisyllables explicitly.
export function nounStem(language,entry,info,decl=declension(language,entry,info)){
  const [nom,gen='']=entry.split(/,\s*/u);
  if(language==='la'&&decl==='3.ª'){
    const head=fold(nom),model=info?.model;
    if(head==='canis')return 'tema mixto (flexión consonántica, gen. pl. canum)';
    if(head==='iuuenis')return 'tema mixto (flexión consonántica, gen. pl. iuvenum)';
    if(['miles','corpus','pater','mater','frater','senex','homo','rex'].includes(model))return 'tema en consonante';
    if(['animal','mare','turris','nauis','securis'].includes(model))return 'tema en -i';
    const stem=fold(gen).split(' ')[0].replace(/is$/u,'');
    if(model==='ciuis'){
      if(!/(?:is|es)$/u.test(head)&&/[^aeiou]{2}$/u.test(stem))return 'tema mixto en -i';
      return 'tema en -i';
    }
    if(model==='apis')return 'tema en -i (gen. pl. variable)';
  }
  if(language==='grc'&&decl==='1.ª'){
    const h=foldGreekSearch(nom),g=foldGreekSearch(gen).split(/[ (]/u)[0];
    if(/ησ?$/u.test(h)&&/(?:ησ|ου)$/u.test(g))return 'tema en eta (η)';
    if(/α$/u.test(h)&&/ησ$/u.test(g))return 'tema mixto (α / η)';
    if(/α$/u.test(h)&&/ασ$/u.test(g)||/ασ$/u.test(h)&&/ου$/u.test(g))return 'tema en alfa (α)';
  }
  return '';
}
function genderOptions(row,reading,info){
  if(reading.genders.length)return reading.genders.map(g=>labels[g]);
  const codes=info?.rawGrammar?.split(',').slice(1).join(',').trim().match(/^([mfn])\.?(?:\s+(?:y|o)\s+([mfn])\.)?/iu);
  if(codes)return unique(codes.slice(1).map(g=>genders[g?.toLowerCase()]));
  return [genders[row.genitive?.split(':')[1]]||''];
}
function adjectiveType(language,entry,info){
  const words=entry.split(/,\s*/u);
  if(language==='la'){
    if(/(?:us|er|ur), .*a, .*um$/iu.test(entry)||/^(doctus|miser|pulcher)$/u.test(info?.model))return '1.ª clase';
    if(words.length>1)return '2.ª clase';
  }else if(words.length>1){
    const endings=unique(words).length;
    return endings+' terminaciones';
  }
  return '';
}
function category(row,c,r,pronoun){
  const special=r.moods.find(m=>['infinitive','participle','gerund','gerundive','supine'].includes(m));
  if(special)return labels[special];
  if(r.moods.length)return 'verbo';
  if(row.lemma==='ὁ'&&c.sourceId==='65371')return 'artículo';
  if(row.lemma==='ἄλγος'&&r.grammaticalCases.length)return 'sustantivo';
  if(row.lemma==='νεανίης'&&c.sourceId==='64244')return 'sustantivo';
  if(row.lemma==='ἀλλά'&&c.sourceId==='14734')return 'conjunción';
  if(pronoun&&r.grammaticalCases.length)return 'pronombre';
  const explicit=r.partsOfSpeech?.find(p=>labels[p]);
  if(explicit)return labels[explicit];
  if(row.forms?.m&&!row.forms?.n&&!row.forms?.f&&row.pos==='a')return 'sustantivo';
  return names[row.pos]??names[c.categoriesRaw?.[0]]??(r.grammaticalCases.length?'forma nominal':'invariable');
}
const translate=values=>unique(values.map(v=>labels[v]??v)).join(' / ');
export function schoolLines(language,row,candidate,info){
  const h=language==='la'?fold(row.lemma):row.lemma.normalize('NFC');
  const pronoun=Object.keys(pronouns).find(k=>pronouns[k].split(' ').includes(h));
  const lines=new Map();
  for(const r of candidate?.readings??[]){
    const kind=category(row,candidate,r,pronoun);
    let entry=language==='la'?info?.citation?.entry||row.school||row.lemma:greekEntry(row,kind);
    if(language==='la'&&kind==='sustantivo')entry=entry.replace(/\s*\([mfn]\.(?: (?:y|o) [mfn]\.)?\)$/iu,'');
    const nominal=['sustantivo','adjetivo','pronombre','artículo','forma nominal'].includes(kind);
    const noun=kind==='sustantivo';
    const prefix=[kind];
    if(kind==='adjetivo')prefix.push(translate(r.degrees)||'positivo');
    if(kind==='pronombre')prefix.push(pronoun||'tipo sin determinar');
    prefix.push(entry);
    const suffix=[];
    if(kind==='verbo')suffix.push(r.persons.map(n=>n+'.ª persona').join(' / '),translate(r.numbers));
    if(!nominal)suffix.push(translate(r.tenses),kind==='verbo'?translate(r.moods):'',translate(r.voices));
    const groups=genderOptions(row,r,info);
    const cases=r.grammaticalCases.length?r.grammaticalCases:[''];
    for(const gramCase of cases)for(const gender of noun?groups:[groups.join(' / ')]){
      const fields=[...prefix,...suffix];
      if(nominal||r.grammaticalCases.length)fields.push(labels[gramCase]??gramCase,gender,translate(r.numbers));
      const decl=noun?declension(language,entry,info):'';
      const stem=decl?nounStem(language,entry,info,decl):'';
      if(decl)fields.push(decl+' declinación',stem);
      if(kind==='adjetivo')fields.push(adjectiveType(language,entry,info));
      if(r.enclitic)fields.push('enclítica '+r.enclitic);
      if(kind==='invariable'&&r.raw)fields.push(r.raw);
      const varieties=language==='grc'?readingVarieties(r):[];
      const text=fields.filter(Boolean).join(', ')+(varieties.length?' · '+varieties.join(', '):'');
      const line=lines.get(text)??{text,kind,entry,declension:decl,stem,varieties,exact:false};
      line.exact ||= r.exact!==false;
      lines.set(text,line);
    }
  }
  return [...lines.values()].sort((a,b)=>Number(b.exact)-Number(a.exact)||Number(!!a.varieties.length)-Number(!!b.varieties.length));
}
