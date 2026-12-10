import {makeEnunciation,leadingGrammar,normalizedHead,meaningCandidates} from './reading-tools.mjs';
import {normalizeLatinEvidence} from './lexicon-normalizers.mjs';
import {latinFamilyCandidates} from './latin-family-candidates.mjs';
import {parseBaillyArticle} from './bailly-editorial.mjs';
import {nominalCandidates,abbreviatedFutureCandidates,recoverNominalEvidence} from './bailly-candidates.mjs';
export function entryEvidence(language,row,{meanings=false}={}){
  if(language==='la'){
    const input={rawHead:row.latin_raw,head:normalizedHead(row),...leadingGrammar(row)};
    const legacy=makeEnunciation(row,{format:'teacher'});
    const evidence=normalizeLatinEvidence(input),families=latinFamilyCandidates(input);
    return {language,authority:'Gaffiot 2016',sourceHead:row.latin_raw,original:legacy.original,teacher:legacy.teacher,
      teacherStatus:legacy.teacher?'existing-format':'unresolved',grammar:evidence.grammar,genders:evidence.genders,conjugation:evidence.conjugation,
      candidates:[...evidence.teacherCandidates.map(c=>({...c,status:'candidate-needs-check'})),...families.filter(c=>c.teacher).map(c=>({...c.teacher,status:c.status,rule:c.rule}))],
      meanings:meanings?meaningCandidates(row):[]};
  }
  if(language==='grc'){
    const parsed=parseBaillyArticle(row),recovered=recoverNominalEvidence(row,parsed);
    return {language,authority:'Bailly 2020 4.8',sourceHead:row.head,original:{text:parsed.head.base,italic:false},teacher:null,teacherStatus:'source-evidence-only',
      homograph:parsed.head.number,nominal:[...parsed.nominal,...recovered.recovered],directGenitives:recovered.direct,forms:parsed.forms,
      candidates:[...nominalCandidates(row,parsed),...abbreviatedFutureCandidates(row,parsed)],meanings:[],meaningsStatus:'not-extracted'};
  }
  throw TypeError('Unknown language');
}
