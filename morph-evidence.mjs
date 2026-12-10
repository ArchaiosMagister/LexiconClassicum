// Compare lexical evidence without declaring engine agreement a dictionary certification.
export function latinIdentity(value){
  const raw=String(value??'').trim().split(/[,;(]/u)[0];
  const m=raw.match(/^(\d+)\s+(.*)$/u)||raw.match(/^(.*?)#(\d+)$/u);
  const number=raw.match(/^(\d+)\s+/u)?.[1]??raw.match(/#(\d+)$/u)?.[1]??null;
  const lemma=raw.replace(/^\d+\s+/u,'').replace(/#\d+$/u,'').normalize('NFD').replace(/[\u0304\u0306]/gu,'').normalize('NFC').toLowerCase().replaceAll('æ','ae').replaceAll('œ','oe').replaceAll('j','i').replaceAll('v','u');
  return {raw,lemma,number};
}
export function greekIdentity(value){
  return String(value??'').trim().normalize('NFD').toLowerCase().replace(/[\u0304\u0306]/gu,'').replace(/\u0300/gu,'\u0301').replaceAll('ϐ','β').replaceAll('ϲ','σ').replaceAll('ς','σ').normalize('NFC');
}
const genderMap={'m':'masculine','f':'feminine','n':'neuter'};
const esGender={'masculino':'masculine','femenino':'feminine','neutro':'neuter'};
const tenseEs={future:'futuro',aorist:'aoristo',perfect:'perfecto',imperfect:'imperfecto',pluperfect:'pluscuamperfecto'};
function hasToken(text,word){return new RegExp('(?:^|[^\\p{L}])'+word+'(?:$|[^\\p{L}])','u').test(String(text??''));}
function nominalTrait(reading,expected){
  if(reading.mood||!reading.grammaticalCases?.includes('genitive'))return false;
  if(!expected.genderNumber?.length)return true;
  return expected.genderNumber.some(code=>{
    const [g,n]=code.split('.');
    return reading.grammaticalNumber===(n==='sg'?'singular':'plural')&&reading.genders?.includes(genderMap[g]);
  });
}
function verbTrait(reading,expected){
  if(reading.mood!=='indicative'||reading.person!=='first'||reading.grammaticalNumber!=='singular'||reading.tense!==expected.tense)return false;
  if(expected.voice==='passive'&&expected.tense==='perfect')return reading.voices?.some(v=>['passive','medio-passive','middle'].includes(v));
  if(expected.voice)return reading.voices?.includes(expected.voice);
  return true;
}
export function compareMorpheusGreek(expected,analyses,toGreek){
  const same=analyses.filter(a=>!a.truncatedFields?.includes('lemma')&&greekIdentity(toGreek(String(a.lemma).replace(/#\d+$/u,'')))===greekIdentity(expected.head));
  const full=same.filter(a=>expected.kind==='genitive'?nominalTrait(a,expected):verbTrait(a,expected));
  return classify(same.length,full.length,analyses.length);
}
export function compareEulexis(expected,analyses){
  const same=analyses.filter(a=>!a.preverbes?.length&&greekIdentity(a.base)===greekIdentity(expected.head));
  let full=0,exact=0;
  for(const a of same)for(const r of a.formes??[]){
    if(greekIdentity(r.forme)!==greekIdentity(expected.value))continue;
    exact++;
    const morph=r.morpho??'';
    if(expected.kind==='genitive'){
      if(!hasToken(morph,'genitivo')||hasToken(morph,'participio'))continue;
      if(expected.genderNumber?.length&&!expected.genderNumber.some(code=>{
        const [g,n]=code.split('.');
        const es=Object.keys(esGender).find(k=>esGender[k]===genderMap[g]);
        return hasToken(morph,es)&&hasToken(morph,n==='sg'?'singular':'plural');
      }))continue;
      full++;
    }else{
      if(!hasToken(morph,tenseEs[expected.tense])||!hasToken(morph,'indicativo')||!/1ª pers\. singular/u.test(morph))continue;
      if(expected.voice==='passive'&&expected.tense==='perfect'){
        if(!/pasivo|medio/u.test(morph))continue;
      }else if(expected.voice&&!hasToken(morph,{active:'activo',middle:'medio',passive:'pasivo'}[expected.voice]))continue;
      full++;
    }
  }
  return {...classify(same.length,full,analyses.length),exact};
}
function classify(same,full,total){return {status:full?'traits-match':same?'lemma-only':total?'other-lemma':'not-found',same,full,total};}
export function latinParts(candidate){
  const parts=[];
  for(const value of candidate.forms?.perfect??(candidate.perfect?[candidate.perfect]:[])){
    if(/ sum$/u.test(value))parts.push({kind:'deponent-perfect',value:value.slice(0,-4),source:value});
    else parts.push({kind:'perfect',value,source:value});
  }
  for(const value of candidate.forms?.supine??(candidate.supine?[candidate.supine]:[]))parts.push({kind:'supine',value,source:value});
  return parts;
}
function latinExpectedMorpheus(kind,a){
  if(kind==='supine')return a.mood==='supine';
  if(kind==='perfect')return a.tense==='perfect'&&a.mood==='indicative'&&a.person==='first'&&a.grammaticalNumber==='singular'&&a.voices?.includes('active');
  return kind==='deponent-perfect'&&a.tense==='perfect'&&a.mood==='participle'&&a.grammaticalCases?.includes('nominative')&&a.grammaticalNumber==='singular'&&a.genders?.includes('masculine');
}
export function compareMorpheusLatin(lemma,kind,analyses){
  const target=latinIdentity(lemma).lemma,same=analyses.filter(a=>!a.truncatedFields?.includes('lemma')&&latinIdentity(a.lemma).lemma===target);
  return classify(same.length,same.filter(a=>latinExpectedMorpheus(kind,a)).length,analyses.length);
}
export function compareCollatinus(lemma,kind,analyses){
  const target=latinIdentity(lemma).lemma,same=analyses.filter(a=>latinIdentity(a.lemma).lemma===target);
  const full=same.filter(a=>(a.morphos??[]).some(m=>{
    if(kind==='supine')return hasToken(m,'supino');
    if(kind==='perfect')return hasToken(m,'perfecto')&&hasToken(m,'indicativo')&&hasToken(m,'activo')&&hasToken(m,'singular')&&/(?:^|[^0-9])1(?:[ªº.]|\b)/u.test(m);
    return kind==='deponent-perfect'&&hasToken(m,'participio')&&hasToken(m,'perfecto')&&hasToken(m,'nominativo')&&hasToken(m,'masculino')&&hasToken(m,'singular');
  }));
  return classify(same.length,full.length,analyses.length);
}
export function agreement(a,b){
  if(a.status==='traits-match'&&b.status==='traits-match')return 'both-traits';
  if(a.status==='traits-match'||b.status==='traits-match')return 'one-traits';
  if(a.same||b.same)return 'lemma-only';
  return 'no-agreement';
}
